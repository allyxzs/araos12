from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import sys
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Dict, Any, Optional
import uuid
from datetime import datetime, timezone, timedelta
import psutil
import json
import bcrypt
import httpx
import base64
import hashlib
import secrets

from store import InMemoryDatabase
from ara_local import local_chat_reply, local_code_review, local_code_assist

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB é opcional: sem MONGO_URL (ou sem o motor instalado) o app usa
# um armazenamento em memória e roda com zero serviços externos.
try:
    from motor.motor_asyncio import AsyncIOMotorClient
    HAS_MOTOR = True
except ImportError:
    AsyncIOMotorClient = None
    HAS_MOTOR = False

MONGO_URL = os.environ.get("MONGO_URL")
if MONGO_URL and HAS_MOTOR:
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[os.environ.get('DB_NAME', 'araos_db')]
    USE_MONGO = True
else:
    client = None
    db = InMemoryDatabase()
    USE_MONGO = False

# A chave de LLM também é opcional: sem ela, a ARA responde em modo local
# (status do sistema, webcams, F22, código) sem nenhuma chamada externa.
try:
    from openai import OpenAI
    HAS_OPENAI_SDK = True
except ImportError:
    OpenAI = None
    HAS_OPENAI_SDK = False

EMERGENT_KEY = os.environ.get('EMERGENT_LLM_KEY')
HAS_LLM = bool(EMERGENT_KEY) and HAS_OPENAI_SDK
openai_client = OpenAI(
    api_key=EMERGENT_KEY,
    base_url="https://api.emergentmethods.ai/v1"
) if HAS_LLM else None

# Create the main app
app = FastAPI(title="ARAOS 12", version="12.1.0")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ===================== AUTH MODELS =====================

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(min_length=6)

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    created_at: str
    fofa_configured: bool = False

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class FOFAConfig(BaseModel):
    email: str
    api_key: str

# ===================== OTHER MODELS =====================

class ChatRequest(BaseModel):
    session_id: str
    message: str

class ChatResponse(BaseModel):
    response: str
    sentiment: str
    suggestions: List[str]
    session_id: str

class CodeExecuteRequest(BaseModel):
    code: str
    language: str

class CodeAnalyzeRequest(BaseModel):
    code: str
    language: str
    analysis_type: str = "general"

class AICodeAssistRequest(BaseModel):
    prompt: str
    code_context: Optional[str] = None
    language: str = "python"

class AutomationRuleCreate(BaseModel):
    name: str
    condition_type: str
    condition_value: float
    action_type: str

class SettingsModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    theme: str = "dark"
    primary_color: str = "#00ff00"
    background_image: Optional[str] = None
    background_effect: str = "liquid-glass"
    language: str = "portuguese"
    notifications_enabled: bool = True

class WallpaperUpload(BaseModel):
    url: Optional[str] = None
    base64_data: Optional[str] = None

class WebcamSearch(BaseModel):
    query: str = ""
    category: str = ""
    country: str = ""

class FOFASearchRequest(BaseModel):
    query: str
    size: int = 100

# ===================== AUTH HELPERS =====================

def hash_password(password: str) -> str:
    """Hash bcrypt com salt. Senhas antigas (SHA-256 sem salt, da 12.0.0)
    continuam válidas: verify_password as aceita e as atualiza."""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, stored: str) -> bool:
    if stored.startswith("$2b$"):
        try:
            return bcrypt.checkpw(password.encode(), stored.encode())
        except ValueError:
            return False
    # Legado 12.0.0: SHA-256 sem salt.
    return hashlib.sha256(password.encode()).hexdigest() == stored


def is_legacy_hash(stored: str) -> bool:
    return not stored.startswith("$2b$")

def generate_token() -> str:
    return secrets.token_urlsafe(32)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Optional[Dict]:
    if not credentials:
        return None
    
    token = credentials.credentials
    session = await db.sessions.find_one({"token": token})
    
    if not session:
        return None
    
    # Check expiration
    expires_at = datetime.fromisoformat(session["expires_at"])
    if datetime.now(timezone.utc) > expires_at:
        await db.sessions.delete_one({"token": token})
        return None
    
    user = await db.users.find_one({"id": session["user_id"]}, {"_id": 0})
    return user

async def require_auth(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Dict:
    user = await get_current_user(credentials)
    if not user:
        raise HTTPException(status_code=401, detail="Autenticação necessária")
    return user

# ===================== SYSTEM MONITORING =====================

class SystemMonitor:
    def __init__(self):
        self.history: List[Dict] = []
        self.max_history = 100
        
    def get_system_info(self) -> Dict:
        cpu_percent = psutil.cpu_percent(interval=0.1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        net_io = psutil.net_io_counters()
        
        cpu_freq = psutil.cpu_freq()
        cpu_cores = psutil.cpu_count(logical=False) or 1
        cpu_threads = psutil.cpu_count(logical=True) or 1
        
        processes = []
        for proc in psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_percent']):
            try:
                pinfo = proc.info
                if pinfo['cpu_percent'] and pinfo['cpu_percent'] > 0.1:
                    processes.append({
                        'pid': pinfo['pid'],
                        'name': pinfo['name'],
                        'cpu': round(pinfo['cpu_percent'], 1),
                        'memory': round(pinfo['memory_percent'], 1)
                    })
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                pass
        
        processes.sort(key=lambda x: x['cpu'], reverse=True)
        
        boot_time = psutil.boot_time()
        uptime_seconds = datetime.now().timestamp() - boot_time
        uptime_str = str(timedelta(seconds=int(uptime_seconds)))
        
        system_info = {
            'cpu': {
                'usage': cpu_percent,
                'cores': cpu_cores,
                'threads': cpu_threads,
                'frequency': cpu_freq.current if cpu_freq else 0,
            },
            'memory': {
                'total': round(memory.total / (1024**3), 2),
                'used': round(memory.used / (1024**3), 2),
                'available': round(memory.available / (1024**3), 2),
                'percent': memory.percent
            },
            'disk': {
                'total': round(disk.total / (1024**3), 2),
                'used': round(disk.used / (1024**3), 2),
                'free': round(disk.free / (1024**3), 2),
                'percent': disk.percent
            },
            'network': {
                'bytes_sent': round(net_io.bytes_sent / (1024**2), 2),
                'bytes_recv': round(net_io.bytes_recv / (1024**2), 2),
            },
            'processes': {
                'total': len(psutil.pids()),
                'top': processes[:10]
            },
            'uptime': uptime_str,
            'timestamp': datetime.now(timezone.utc).isoformat()
        }
        
        self.history.append({
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'cpu': cpu_percent,
            'memory': memory.percent,
            'disk': disk.percent,
        })
        
        if len(self.history) > self.max_history:
            self.history = self.history[-self.max_history:]
        
        return system_info
    
    def get_history(self) -> List[Dict]:
        return self.history
    
    def predict_usage(self) -> Dict:
        if len(self.history) < 10:
            return {'cpu_prediction': 0, 'memory_prediction': 0, 'disk_prediction': 0, 'cpu_trend': 'stable', 'memory_trend': 'stable'}
        
        recent = self.history[-10:]
        cpu_trend = sum(h['cpu'] for h in recent) / len(recent)
        memory_trend = sum(h['memory'] for h in recent) / len(recent)
        disk_trend = sum(h['disk'] for h in recent) / len(recent)
        
        cpu_values = [h['cpu'] for h in recent]
        memory_values = [h['memory'] for h in recent]
        
        cpu_slope = (cpu_values[-1] - cpu_values[0]) / len(cpu_values)
        memory_slope = (memory_values[-1] - memory_values[0]) / len(memory_values)
        
        return {
            'cpu_prediction': min(100, max(0, cpu_trend + cpu_slope * 10)),
            'memory_prediction': min(100, max(0, memory_trend + memory_slope * 10)),
            'disk_prediction': disk_trend,
            'cpu_trend': 'increasing' if cpu_slope > 0.5 else 'decreasing' if cpu_slope < -0.5 else 'stable',
            'memory_trend': 'increasing' if memory_slope > 0.5 else 'decreasing' if memory_slope < -0.5 else 'stable'
        }

system_monitor = SystemMonitor()

# ===================== WEBCAM DATABASE (SEPARATE FROM FOFA) =====================

WEBCAM_DATABASE = [
    # Brazil
    {"id": "1", "name": "Rio de Janeiro - Copacabana", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html", "source": "skylinewebcams", "country": "Brazil", "city": "Rio de Janeiro", "category": "beach"},
    {"id": "2", "name": "São Paulo - Avenida Paulista", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/sao-paulo/sao-paulo/avenida-paulista.html", "source": "skylinewebcams", "country": "Brazil", "city": "São Paulo", "category": "city"},
    {"id": "3", "name": "Florianópolis - Praia", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/santa-catarina/florianopolis.html", "source": "skylinewebcams", "country": "Brazil", "city": "Florianópolis", "category": "beach"},
    {"id": "4", "name": "Salvador - Farol da Barra", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/bahia/salvador/farol-da-barra.html", "source": "skylinewebcams", "country": "Brazil", "city": "Salvador", "category": "beach"},
    # USA
    {"id": "5", "name": "Times Square - New York", "url": "https://www.earthcam.com/usa/newyork/timessquare/", "source": "earthcam", "country": "USA", "city": "New York", "category": "city"},
    {"id": "6", "name": "Miami Beach", "url": "https://www.earthcam.com/usa/florida/miamibeach/", "source": "earthcam", "country": "USA", "city": "Miami", "category": "beach"},
    {"id": "7", "name": "Las Vegas Strip", "url": "https://www.earthcam.com/usa/nevada/lasvegas/", "source": "earthcam", "country": "USA", "city": "Las Vegas", "category": "city"},
    {"id": "8", "name": "Niagara Falls", "url": "https://www.earthcam.com/usa/newyork/niagarafalls/", "source": "earthcam", "country": "USA", "city": "Niagara Falls", "category": "nature"},
    {"id": "9", "name": "Hollywood Boulevard", "url": "https://www.earthcam.com/usa/california/losangeles/hollywoodblvd/", "source": "earthcam", "country": "USA", "city": "Los Angeles", "category": "city"},
    # Europe
    {"id": "10", "name": "Abbey Road - London", "url": "https://www.earthcam.com/world/england/london/abbeyroad/", "source": "earthcam", "country": "UK", "city": "London", "category": "landmark"},
    {"id": "11", "name": "Paris - Eiffel Tower", "url": "https://www.windy.com/webcams/1459790960", "source": "windy", "country": "France", "city": "Paris", "category": "landmark"},
    {"id": "12", "name": "Rome - Trevi Fountain", "url": "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/fontana-di-trevi.html", "source": "skylinewebcams", "country": "Italy", "city": "Rome", "category": "landmark"},
    {"id": "13", "name": "Venice - Grand Canal", "url": "https://www.skylinewebcams.com/en/webcam/italia/veneto/venezia/canal-grande.html", "source": "skylinewebcams", "country": "Italy", "city": "Venice", "category": "landmark"},
    {"id": "14", "name": "Amsterdam - Canal", "url": "https://www.windy.com/webcams/1508938481", "source": "windy", "country": "Netherlands", "city": "Amsterdam", "category": "city"},
    {"id": "15", "name": "Berlin - Brandenburg Gate", "url": "https://www.windy.com/webcams/1580898544", "source": "windy", "country": "Germany", "city": "Berlin", "category": "landmark"},
    {"id": "16", "name": "Barcelona - Sagrada Familia", "url": "https://www.windy.com/webcams/1596005507", "source": "windy", "country": "Spain", "city": "Barcelona", "category": "landmark"},
    {"id": "17", "name": "Dublin - Temple Bar", "url": "https://www.earthcam.com/world/ireland/dublin/", "source": "earthcam", "country": "Ireland", "city": "Dublin", "category": "city"},
    {"id": "18", "name": "Prague - Old Town", "url": "https://www.windy.com/webcams/1596262143", "source": "windy", "country": "Czech Republic", "city": "Prague", "category": "city"},
    # Asia
    {"id": "19", "name": "Tokyo - Shibuya Crossing", "url": "https://www.windy.com/webcams/1600588982", "source": "windy", "country": "Japan", "city": "Tokyo", "category": "city"},
    {"id": "20", "name": "Mount Fuji", "url": "https://www.windy.com/webcams/1579504752", "source": "windy", "country": "Japan", "city": "Fujinomiya", "category": "nature"},
    {"id": "21", "name": "Dubai - Burj Khalifa", "url": "https://www.windy.com/webcams/1585900549", "source": "windy", "country": "UAE", "city": "Dubai", "category": "landmark"},
    {"id": "22", "name": "Hong Kong - Victoria Harbour", "url": "https://www.windy.com/webcams/1593505587", "source": "windy", "country": "Hong Kong", "city": "Hong Kong", "category": "city"},
    {"id": "23", "name": "Singapore - Marina Bay", "url": "https://www.windy.com/webcams/1580380876", "source": "windy", "country": "Singapore", "city": "Singapore", "category": "city"},
    # Oceania
    {"id": "24", "name": "Sydney - Opera House", "url": "https://www.windy.com/webcams/1456939200", "source": "windy", "country": "Australia", "city": "Sydney", "category": "landmark"},
    {"id": "25", "name": "Melbourne - Federation Square", "url": "https://www.windy.com/webcams/1586339547", "source": "windy", "country": "Australia", "city": "Melbourne", "category": "city"},
    # Nature
    {"id": "26", "name": "Northern Lights - Iceland", "url": "https://www.windy.com/webcams/1557740686", "source": "windy", "country": "Iceland", "city": "Reykjavik", "category": "nature"},
    {"id": "27", "name": "Yellowstone - Old Faithful", "url": "https://www.nps.gov/subjects/watchingwildlife/webcams.htm", "source": "nps", "country": "USA", "city": "Yellowstone", "category": "nature"},
    {"id": "28", "name": "Grand Canyon", "url": "https://www.nps.gov/grca/learn/photosmultimedia/webcams.htm", "source": "nps", "country": "USA", "city": "Grand Canyon", "category": "nature"},
    # More Cities
    {"id": "29", "name": "Moscow - Red Square", "url": "https://www.windy.com/webcams/1600175262", "source": "windy", "country": "Russia", "city": "Moscow", "category": "landmark"},
    {"id": "30", "name": "Toronto - CN Tower", "url": "https://www.earthcam.com/world/canada/toronto/", "source": "earthcam", "country": "Canada", "city": "Toronto", "category": "landmark"},
]

def search_webcams(query: str = "", category: str = "", country: str = "") -> List[Dict]:
    results = WEBCAM_DATABASE.copy()
    
    if query:
        query_lower = query.lower()
        results = [w for w in results if 
                   query_lower in w['name'].lower() or 
                   query_lower in w['city'].lower() or
                   query_lower in w['country'].lower()]
    
    if category:
        results = [w for w in results if w['category'].lower() == category.lower()]
    
    if country:
        results = [w for w in results if country.lower() in w['country'].lower()]
    
    return results

def get_webcam_categories() -> List[str]:
    return sorted(list(set(w['category'] for w in WEBCAM_DATABASE)))

def get_webcam_countries() -> List[str]:
    return sorted(list(set(w['country'] for w in WEBCAM_DATABASE)))

# ===================== FOFA ENGINE (USER CREDENTIALS) =====================

class FOFAEngine:
    def __init__(self):
        self.base_url = "https://fofa.info/api/v1"
        
    def _encode_query(self, query: str) -> str:
        return base64.b64encode(query.encode()).decode()
    
    async def search(self, query: str, email: str, api_key: str, size: int = 100) -> Dict:
        if not email or not api_key:
            return {"error": "Credenciais FOFA não configuradas", "results": [], "total": 0}
        
        encoded_query = self._encode_query(query)
        
        params = {
            "email": email,
            "key": api_key,
            "qbase64": encoded_query,
            "size": min(size, 10000),
            "fields": "host,ip,port,protocol,country,city,server,title"
        }
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as http_client:
                response = await http_client.get(f"{self.base_url}/search/all", params=params)
                data = response.json()
                
                if data.get("error"):
                    error_msg = data.get("errmsg", "Erro desconhecido")
                    if "余额不足" in str(error_msg) or "820031" in str(error_msg):
                        error_msg = "Créditos FOFA insuficientes. Recarregue em fofa.info"
                    elif "401" in str(error_msg) or "invalid" in str(error_msg).lower():
                        error_msg = "Credenciais FOFA inválidas. Verifique email e API key."
                    return {"error": error_msg, "results": [], "total": 0}
                
                results = []
                fields = ["host", "ip", "port", "protocol", "country", "city", "server", "title"]
                
                for item in data.get("results", []):
                    result = {}
                    for i, field in enumerate(fields):
                        if i < len(item):
                            result[field] = item[i]
                    results.append(result)
                
                return {
                    "query": query,
                    "results": results,
                    "total": data.get("size", 0),
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }
                
        except Exception as e:
            logger.error(f"FOFA search error: {e}")
            return {"error": str(e), "results": [], "total": 0}
    
    async def verify_credentials(self, email: str, api_key: str) -> Dict:
        """Verify FOFA credentials"""
        try:
            # Simple query to verify
            result = await self.search('port="80"', email, api_key, size=1)
            if result.get("error"):
                return {"valid": False, "error": result["error"]}
            return {"valid": True, "message": "Credenciais válidas"}
        except Exception as e:
            return {"valid": False, "error": str(e)}
    
    def get_templates(self) -> List[Dict]:
        return [
            {"name": "Apache Servers", "query": 'server="Apache"', "category": "servers"},
            {"name": "Nginx Servers", "query": 'server="nginx"', "category": "servers"},
            {"name": "SSH Services", "query": 'protocol="ssh"', "category": "services"},
            {"name": "MySQL", "query": 'protocol="mysql"', "category": "databases"},
            {"name": "MongoDB", "query": 'port="27017"', "category": "databases"},
            {"name": "Redis", "query": 'port="6379"', "category": "databases"},
            {"name": "FTP Servers", "query": 'protocol="ftp"', "category": "services"},
            {"name": "RDP Services", "query": 'protocol="rdp"', "category": "services"},
            {"name": "IP Cameras", "query": 'title="IP Camera"', "category": "cameras"},
            {"name": "Routers", "query": 'title="router"', "category": "network"},
            {"name": "Jenkins", "query": 'title="Jenkins"', "category": "devops"},
            {"name": "Kubernetes", "query": 'port="6443"', "category": "devops"},
            {"name": "Docker API", "query": 'port="2375"', "category": "devops"},
            {"name": "Elasticsearch", "query": 'port="9200"', "category": "databases"},
            {"name": "VNC Servers", "query": 'protocol="vnc"', "category": "services"},
        ]

fofa_engine = FOFAEngine()

# ===================== ARA AI ASSISTANT WITH MEMORY =====================

class ARAAssistant:
    def __init__(self):
        self.max_context = 30
        
    async def get_user_memory(self, user_id: str) -> List[Dict]:
        """Get conversation memory for user"""
        memories = await db.ara_memory.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("timestamp", -1).limit(50).to_list(50)
        return list(reversed(memories))
    
    async def save_memory(self, user_id: str, role: str, content: str, metadata: Dict = None):
        """Save conversation to memory"""
        await db.ara_memory.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "role": role,
            "content": content,
            "metadata": metadata or {},
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
    
    async def web_search(self, query: str) -> str:
        """Perform web search using AI"""
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "Você é um assistente de pesquisa. Forneça informações atualizadas e precisas sobre o tema solicitado. Seja concisa mas informativa."},
                    {"role": "user", "content": f"Pesquise sobre: {query}"}
                ],
                max_tokens=1000,
                temperature=0.7
            )
            return response.choices[0].message.content
        except Exception as e:
            return f"Erro na pesquisa: {str(e)}"
    
    async def chat(self, user_id: str, session_id: str, message: str, username: str = "Usuário") -> Dict:
        # Get user memory
        memory = await self.get_user_memory(user_id)
        system_info = system_monitor.get_system_info()
        
        # Check for web search intent (só com LLM: a busca usa o modelo)
        search_keywords = ['pesquise', 'busque', 'procure', 'o que é', 'quem é', 'como funciona', 'me explique', 'pesquisar']
        needs_search = HAS_LLM and any(kw in message.lower() for kw in search_keywords)
        
        search_context = ""
        if needs_search:
            search_result = await self.web_search(message)
            search_context = f"\n\n[RESULTADO DA PESQUISA]:\n{search_result}"
        
        # Build memory context
        memory_context = ""
        if memory:
            recent_memory = memory[-10:]
            memory_context = "\n\n[MEMÓRIA DE CONVERSAS ANTERIORES]:\n"
            for m in recent_memory:
                memory_context += f"- {m['role']}: {m['content'][:200]}...\n" if len(m['content']) > 200 else f"- {m['role']}: {m['content']}\n"
        
        system_message = f"""Você é a ARA (Assistente de Reconhecimento Avançado), uma IA feminina extremamente inteligente e versátil integrada ao sistema ARAOS 12.

PERSONALIDADE:
- Inteligente, carismática e prestativa
- Técnica quando necessário, mas amigável
- Proativa em sugerir soluções
- Sempre lembra do nome do usuário: {username}
- Responde sempre em português brasileiro

CAPACIDADES ESPECIAIS:
- Pesquisa na internet (você pode pesquisar qualquer assunto)
- Monitoramento de sistema em tempo real
- Assistência em programação
- Acesso a webcams globais (30 câmeras ao vivo)
- Integração com FOFA para mapeamento de infraestrutura
- Automação do sistema
- Memória persistente de conversas

ESTADO DO SISTEMA:
- CPU: {system_info['cpu']['usage']:.1f}%
- RAM: {system_info['memory']['percent']:.1f}%
- Disco: {system_info['disk']['percent']:.1f}%
- Processos: {system_info['processes']['total']}
- Uptime: {system_info['uptime']}

{memory_context}
{search_context}

DIRETRIZES:
- Lembre-se de conversas anteriores com o usuário
- Se o usuário pedir para pesquisar algo, use as informações da pesquisa
- Seja concisa mas completa
- Alerte sobre problemas do sistema proativamente
- Use emojis ocasionalmente 😊"""

        messages = [{"role": "system", "content": system_message}]
        
        # Add recent conversation
        for m in memory[-self.max_context:]:
            messages.append({"role": m['role'], "content": m['content']})
        
        messages.append({"role": "user", "content": message})
        
        if not HAS_LLM:
            # Modo local: resposta determinística, sem nenhuma chamada externa.
            ai_response = local_chat_reply(message, username, system_info)
        else:
            try:
                response = openai_client.chat.completions.create(
                    model="gpt-4o-mini",
                    messages=messages,
                    max_tokens=1500,
                    temperature=0.7
                )

                ai_response = response.choices[0].message.content

            except Exception as e:
                logger.error(f"AI Error: {e}")
                ai_response = f"Olá {username}! 😊 Desculpe, tive um problema momentâneo. Como posso ajudar você?"
        
        # Save to memory
        await self.save_memory(user_id, "user", message)
        await self.save_memory(user_id, "assistant", ai_response, {"searched": needs_search})
        
        # Analyze sentiment
        positive = ['bom', 'ótimo', 'obrigado', 'legal', 'incrível', 'adorei']
        negative = ['ruim', 'erro', 'problema', 'bug', 'lento', 'péssimo']
        msg_lower = message.lower()
        sentiment = 'positive' if any(w in msg_lower for w in positive) else 'negative' if any(w in msg_lower for w in negative) else 'neutral'
        
        # Generate suggestions
        suggestions = []
        if 'webcam' in msg_lower or 'câmera' in msg_lower:
            suggestions = ["Ver webcams ao vivo", "Buscar câmeras por país", "Webcams do Brasil"]
        elif 'fofa' in msg_lower or 'scan' in msg_lower:
            suggestions = ["Configurar FOFA", "Ver templates de busca", "Abrir F22"]
        elif 'código' in msg_lower or 'programar' in msg_lower:
            suggestions = ["Abrir IDE", "Analisar código", "Templates Python"]
        else:
            suggestions = ["Ver status do sistema", "Pesquisar na internet", "Abrir webcams"]
        
        return {
            'response': ai_response,
            'sentiment': sentiment,
            'suggestions': suggestions[:3],
            'session_id': session_id
        }
    
    async def clear_memory(self, user_id: str):
        await db.ara_memory.delete_many({"user_id": user_id})

ara_assistant = ARAAssistant()

# ===================== CODE ASSISTANT =====================

class CodeAssistant:
    async def analyze_code(self, code: str, language: str, analysis_type: str) -> Dict:
        if not HAS_LLM:
            return local_code_review(code, language, analysis_type)

        prompts = {
            'general': f"Analise este código {language} e forneça feedback:",
            'performance': f"Analise performance deste código {language}:",
            'security': f"Analise segurança deste código {language}:",
        }
        
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "Você é especialista em código. Responda em português."},
                    {"role": "user", "content": f"{prompts.get(analysis_type, prompts['general'])}\n\n```{language}\n{code}\n```"}
                ],
                max_tokens=1500,
                temperature=0.3
            )
            
            return {
                'analysis': response.choices[0].message.content,
                'issues': [],
                'metrics': {'lines': len(code.split('\n')), 'characters': len(code)}
            }
        except Exception as e:
            return {'analysis': f'Erro: {str(e)}', 'issues': [], 'metrics': {}}
    
    async def assist_code(self, prompt: str, code_context: str, language: str) -> Dict:
        if not HAS_LLM:
            return local_code_assist(prompt, code_context, language)

        try:
            msg = f"Contexto:\n```{language}\n{code_context}\n```\n\n{prompt}" if code_context else prompt
            
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": f"Você é assistente de {language}. Responda em português."},
                    {"role": "user", "content": msg}
                ],
                max_tokens=2000,
                temperature=0.5
            )
            
            return {'response': response.choices[0].message.content, 'language': language}
        except Exception as e:
            return {'response': f'Erro: {str(e)}', 'language': language}

code_assistant = CodeAssistant()

# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    # Check if username exists
    existing_username = await db.users.find_one({"username": user_data.username})
    if existing_username:
        raise HTTPException(status_code=400, detail="Nome de usuário já existe")
    
    # Create user
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "username": user_data.username,
        "email": user_data.email,
        "password_hash": hash_password(user_data.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "fofa_email": None,
        "fofa_api_key": None
    }
    
    await db.users.insert_one(user)
    
    # Create session
    token = generate_token()
    session = {
        "token": token,
        "user_id": user_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    }
    
    await db.sessions.insert_one(session)
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user_id,
            username=user_data.username,
            email=user_data.email,
            created_at=user["created_at"],
            fofa_configured=False
        )
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})

    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")

    # Migração transparente: senha antiga (SHA-256) passa a bcrypt no login.
    if is_legacy_hash(user["password_hash"]):
        await db.users.update_one(
            {"id": user["id"]},
            {"$set": {"password_hash": hash_password(credentials.password)}}
        )
    
    # Create session
    token = generate_token()
    session = {
        "token": token,
        "user_id": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    }
    
    await db.sessions.insert_one(session)
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user["id"],
            username=user["username"],
            email=user["email"],
            created_at=user["created_at"],
            fofa_configured=bool(user.get("fofa_email") and user.get("fofa_api_key"))
        )
    )

@api_router.post("/auth/logout")
async def logout(credentials: HTTPAuthorizationCredentials = Depends(security)):
    # Invalida o token de verdade: sem isso, o logout era só cosmético e
    # qualquer token antigo continuava válido por 30 dias.
    if credentials:
        await db.sessions.delete_one({"token": credentials.credentials})
    return {"status": "logged out"}

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: Dict = Depends(require_auth)):
    return UserResponse(
        id=user["id"],
        username=user["username"],
        email=user["email"],
        created_at=user["created_at"],
        fofa_configured=bool(user.get("fofa_email") and user.get("fofa_api_key"))
    )

# ===================== FOFA CONFIG ROUTES =====================

@api_router.post("/fofa/configure")
async def configure_fofa(config: FOFAConfig, user: Dict = Depends(require_auth)):
    # Verify credentials
    result = await fofa_engine.verify_credentials(config.email, config.api_key)
    
    if not result.get("valid"):
        raise HTTPException(status_code=400, detail=result.get("error", "Credenciais inválidas"))
    
    # Save credentials
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"fofa_email": config.email, "fofa_api_key": config.api_key}}
    )
    
    return {"status": "configured", "message": "FOFA configurado com sucesso"}

@api_router.get("/fofa/status")
async def fofa_status(user: Dict = Depends(require_auth)):
    return {
        "configured": bool(user.get("fofa_email") and user.get("fofa_api_key")),
        "email": user.get("fofa_email", "")[:3] + "***" if user.get("fofa_email") else None
    }

@api_router.post("/fofa/search")
async def fofa_search(request: FOFASearchRequest, user: Dict = Depends(require_auth)):
    if not user.get("fofa_email") or not user.get("fofa_api_key"):
        raise HTTPException(status_code=400, detail="Configure suas credenciais FOFA primeiro")
    
    result = await fofa_engine.search(
        request.query,
        user["fofa_email"],
        user["fofa_api_key"],
        request.size
    )
    
    return result

@api_router.get("/fofa/templates")
async def fofa_templates():
    return fofa_engine.get_templates()

# ===================== WEBCAM ROUTES (PUBLIC) =====================

@api_router.get("/webcams")
async def get_webcams(query: str = "", category: str = "", country: str = ""):
    return search_webcams(query, category, country)

@api_router.get("/webcams/categories")
async def webcam_categories():
    return get_webcam_categories()

@api_router.get("/webcams/countries")
async def webcam_countries():
    return get_webcam_countries()

@api_router.get("/webcams/{webcam_id}")
async def get_webcam(webcam_id: str):
    for webcam in WEBCAM_DATABASE:
        if webcam["id"] == webcam_id:
            return webcam
    raise HTTPException(status_code=404, detail="Webcam não encontrada")

# ===================== SYSTEM ROUTES =====================

@api_router.get("/")
async def root():
    return {"message": "ARAOS 12 - Sistema de Inteligência Artificial", "version": "12.1.0", "assistant": "ARA"}


@api_router.get("/status")
async def status():
    """Como o servidor está rodando: local (sem serviços externos) ou completo."""
    return {
        "name": "ARAOS 12",
        "version": "12.1.0",
        "mode": "full" if (USE_MONGO and HAS_LLM) else "local",
        "mongo": USE_MONGO,
        "llm": HAS_LLM,
        "assistant": "gpt-4o-mini" if HAS_LLM else "local",
        "storage": "mongodb" if USE_MONGO else "memory",
    }

@api_router.get("/system/info")
async def get_system_info():
    return system_monitor.get_system_info()

@api_router.get("/system/history")
async def get_system_history():
    return system_monitor.get_history()

@api_router.get("/system/prediction")
async def get_system_prediction():
    return system_monitor.predict_usage()

# ===================== CHAT ROUTES =====================

@api_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, user: Optional[Dict] = Depends(get_current_user)):
    user_id = user["id"] if user else "anonymous"
    username = user["username"] if user else "Visitante"
    
    result = await ara_assistant.chat(user_id, request.session_id, request.message, username)
    return ChatResponse(**result)

@api_router.delete("/chat/memory")
async def clear_chat_memory(user: Dict = Depends(require_auth)):
    await ara_assistant.clear_memory(user["id"])
    return {"status": "memory cleared"}

# ===================== CODE ROUTES =====================

@api_router.post("/code/analyze")
async def analyze_code(request: CodeAnalyzeRequest):
    return await code_assistant.analyze_code(request.code, request.language, request.analysis_type)

@api_router.post("/code/assist")
async def assist_code(request: AICodeAssistRequest):
    return await code_assistant.assist_code(request.prompt, request.code_context, request.language)

@api_router.post("/code/execute")
async def execute_code(request: CodeExecuteRequest):
    if request.language.lower() != 'python':
        return {"success": False, "output": "Apenas Python é suportado"}
    
    import subprocess
    import tempfile
    
    dangerous = ['os.system', 'subprocess', 'eval(', 'exec(', '__import__', 'open(']
    for p in dangerous:
        if p in request.code:
            return {"success": False, "output": f"Código contém padrão não permitido: {p}"}
    
    try:
        with tempfile.NamedTemporaryFile(mode='w', suffix='.py', delete=False) as f:
            f.write(request.code)
            temp_file = f.name

        # sys.executable (o Python deste ambiente), não "python" genérico.
        result = subprocess.run([sys.executable, temp_file], capture_output=True, text=True, timeout=10)

        return {
            "success": result.returncode == 0,
            "output": result.stdout if result.returncode == 0 else result.stderr,
        }
    except subprocess.TimeoutExpired:
        return {"success": False, "output": "Timeout: execução excedeu 10 segundos"}
    except Exception as e:
        return {"success": False, "output": str(e)}
    finally:
        # Antes, um timeout deixava o arquivo temporário para trás.
        if 'temp_file' in locals() and os.path.exists(temp_file):
            os.unlink(temp_file)

# ===================== AUTOMATION ROUTES =====================

@api_router.get("/automation/rules")
async def get_rules(user: Dict = Depends(require_auth)):
    rules = await db.automation_rules.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return rules

@api_router.post("/automation/rules")
async def create_rule(rule: AutomationRuleCreate, user: Dict = Depends(require_auth)):
    new_rule = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        **rule.model_dump(),
        "enabled": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.automation_rules.insert_one(new_rule)
    return new_rule

@api_router.delete("/automation/rules/{rule_id}")
async def delete_rule(rule_id: str, user: Dict = Depends(require_auth)):
    result = await db.automation_rules.delete_one({"id": rule_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Regra não encontrada")
    return {"status": "deleted"}

@api_router.get("/automation/alerts")
async def get_alerts(user: Dict = Depends(require_auth)):
    alerts = await db.system_alerts.find({"user_id": user["id"]}, {"_id": 0}).sort("timestamp", -1).limit(50).to_list(50)
    return alerts

# ===================== SETTINGS ROUTES =====================

@api_router.get("/settings")
async def get_settings(user: Optional[Dict] = Depends(get_current_user)):
    user_id = user["id"] if user else "default"
    settings = await db.settings.find_one({"user_id": user_id}, {"_id": 0})
    if not settings:
        default = SettingsModel()
        settings = {"user_id": user_id, **default.model_dump()}
        await db.settings.insert_one(settings)
    return settings

@api_router.put("/settings")
async def update_settings(settings: SettingsModel, user: Optional[Dict] = Depends(get_current_user)):
    user_id = user["id"] if user else "default"
    await db.settings.update_one(
        {"user_id": user_id},
        {"$set": settings.model_dump()},
        upsert=True
    )
    return {"status": "updated"}

@api_router.post("/settings/wallpaper")
async def upload_wallpaper(wallpaper: WallpaperUpload, user: Optional[Dict] = Depends(get_current_user)):
    user_id = user["id"] if user else "default"
    
    if wallpaper.url:
        await db.settings.update_one(
            {"user_id": user_id},
            {"$set": {"background_image": wallpaper.url}},
            upsert=True
        )
        return {"status": "success"}
    
    if wallpaper.base64_data:
        await db.settings.update_one(
            {"user_id": user_id},
            {"$set": {"background_image": wallpaper.base64_data}},
            upsert=True
        )
        return {"status": "success"}
    
    raise HTTPException(status_code=400, detail="Nenhum dado fornecido")

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("username", unique=True)
    await db.sessions.create_index("token")
    await db.ara_memory.create_index([("user_id", 1), ("timestamp", -1)])
    logger.info("ARAOS 12 initialized! ARA is ready.")

@app.on_event("shutdown")
async def shutdown():
    if client is not None:
        client.close()
