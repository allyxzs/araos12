from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Any, Optional
import uuid
from datetime import datetime, timezone, timedelta
import psutil
import asyncio
import json
from openai import OpenAI
import httpx
import base64
import re

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'araos_db')]

# OpenAI client with Emergent LLM key
openai_client = OpenAI(
    api_key=os.environ.get('EMERGENT_LLM_KEY'),
    base_url="https://api.emergentmethods.ai/v1"
)

# FOFA Credentials
FOFA_EMAIL = os.environ.get('FOFA_EMAIL', '')
FOFA_API_KEY = os.environ.get('FOFA_API_KEY', '')

# Create the main app
app = FastAPI(title="ARAOS 12", version="12.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class ChatRequest(BaseModel):
    session_id: str
    message: str
    system_context: Optional[Dict] = None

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

class AutomationRule(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    condition_type: str
    condition_value: float
    action_type: str
    action_params: Optional[Dict] = None
    enabled: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    triggered_count: int = 0
    last_triggered: Optional[datetime] = None

class AutomationRuleCreate(BaseModel):
    name: str
    condition_type: str
    condition_value: float
    action_type: str
    action_params: Optional[Dict] = None

class SystemAlert(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str
    title: str
    message: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved: bool = False
    rule_id: Optional[str] = None

class AICodeAssistRequest(BaseModel):
    prompt: str
    code_context: Optional[str] = None
    language: str = "python"

class SettingsModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    theme: str = "dark"
    primary_color: str = "#00ff00"
    secondary_color: str = "#00cc00"
    accent_color: str = "#00ff88"
    background_color: str = "#000000"
    background_image: Optional[str] = None
    background_effect: str = "none"
    background_blur: int = 0
    background_opacity: int = 100
    language: str = "portuguese"
    ai_model: str = "gpt-4o-mini"
    performance_mode: bool = True
    notifications_enabled: bool = True

class FOFASearchRequest(BaseModel):
    query: str
    page: int = 1
    size: int = 100
    fields: str = "host,ip,port,protocol,country,city,server,title,banner"

class WebcamSource(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    url: str
    source: str
    country: str
    city: str
    category: str
    thumbnail: Optional[str] = None

class WallpaperUpload(BaseModel):
    url: Optional[str] = None
    base64_data: Optional[str] = None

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
        top_processes = processes[:10]
        
        boot_time = psutil.boot_time()
        uptime_seconds = datetime.now().timestamp() - boot_time
        uptime_str = str(timedelta(seconds=int(uptime_seconds)))
        
        system_info = {
            'cpu': {
                'usage': cpu_percent,
                'cores': cpu_cores,
                'threads': cpu_threads,
                'frequency': cpu_freq.current if cpu_freq else 0,
                'per_core': psutil.cpu_percent(percpu=True)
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
                'packets_sent': net_io.packets_sent,
                'packets_recv': net_io.packets_recv
            },
            'processes': {
                'total': len(psutil.pids()),
                'top': top_processes
            },
            'uptime': uptime_str,
            'timestamp': datetime.now(timezone.utc).isoformat()
        }
        
        self.history.append({
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'cpu': cpu_percent,
            'memory': memory.percent,
            'disk': disk.percent,
            'network_sent': net_io.bytes_sent,
            'network_recv': net_io.bytes_recv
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
        
        cpu_slope = (cpu_values[-1] - cpu_values[0]) / len(cpu_values) if cpu_values else 0
        memory_slope = (memory_values[-1] - memory_values[0]) / len(memory_values) if memory_values else 0
        
        return {
            'cpu_prediction': min(100, max(0, cpu_trend + cpu_slope * 10)),
            'memory_prediction': min(100, max(0, memory_trend + memory_slope * 10)),
            'disk_prediction': disk_trend,
            'cpu_trend': 'increasing' if cpu_slope > 0.5 else 'decreasing' if cpu_slope < -0.5 else 'stable',
            'memory_trend': 'increasing' if memory_slope > 0.5 else 'decreasing' if memory_slope < -0.5 else 'stable'
        }

system_monitor = SystemMonitor()

# ===================== FOFA ENGINE ULTRA =====================

class FOFAEngineUltra:
    def __init__(self):
        self.base_url = "https://fofa.info/api/v1"
        self.email = FOFA_EMAIL
        self.api_key = FOFA_API_KEY
        self.scan_history: List[Dict] = []
        
        # Webcam sources database
        self.webcam_sources = [
            # SkylineWebcams - Brazil
            {"name": "Rio de Janeiro - Copacabana", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html", "source": "skylinewebcams", "country": "Brazil", "city": "Rio de Janeiro", "category": "beach", "embed": "https://www.skylinewebcams.com/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html"},
            {"name": "São Paulo - Avenida Paulista", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/sao-paulo/sao-paulo/avenida-paulista.html", "source": "skylinewebcams", "country": "Brazil", "city": "São Paulo", "category": "city"},
            {"name": "Florianópolis - Praia", "url": "https://www.skylinewebcams.com/pt/webcam/brasil/santa-catarina/florianopolis.html", "source": "skylinewebcams", "country": "Brazil", "city": "Florianópolis", "category": "beach"},
            # EarthCam
            {"name": "Times Square - New York", "url": "https://www.earthcam.com/usa/newyork/timessquare/", "source": "earthcam", "country": "USA", "city": "New York", "category": "city", "embed": "https://www.earthcam.com/usa/newyork/timessquare/?cam=tsstreet"},
            {"name": "Abbey Road - London", "url": "https://www.earthcam.com/world/england/london/abbeyroad/", "source": "earthcam", "country": "UK", "city": "London", "category": "landmark"},
            {"name": "Dublin - Temple Bar", "url": "https://www.earthcam.com/world/ireland/dublin/", "source": "earthcam", "country": "Ireland", "city": "Dublin", "category": "city"},
            {"name": "Miami Beach", "url": "https://www.earthcam.com/usa/florida/miamibeach/", "source": "earthcam", "country": "USA", "city": "Miami", "category": "beach"},
            {"name": "Las Vegas Strip", "url": "https://www.earthcam.com/usa/nevada/lasvegas/", "source": "earthcam", "country": "USA", "city": "Las Vegas", "category": "city"},
            # Windy Webcams
            {"name": "Paris - Eiffel Tower", "url": "https://www.windy.com/webcams/1459790960", "source": "windy", "country": "France", "city": "Paris", "category": "landmark"},
            {"name": "Tokyo - Shibuya", "url": "https://www.windy.com/webcams/1600588982", "source": "windy", "country": "Japan", "city": "Tokyo", "category": "city"},
            {"name": "Sydney - Opera House", "url": "https://www.windy.com/webcams/1456939200", "source": "windy", "country": "Australia", "city": "Sydney", "category": "landmark"},
            {"name": "Barcelona - Sagrada Familia", "url": "https://www.windy.com/webcams/1596005507", "source": "windy", "country": "Spain", "city": "Barcelona", "category": "landmark"},
            {"name": "Amsterdam - Canal", "url": "https://www.windy.com/webcams/1508938481", "source": "windy", "country": "Netherlands", "city": "Amsterdam", "category": "city"},
            {"name": "Rome - Trevi Fountain", "url": "https://www.windy.com/webcams/1555666983", "source": "windy", "country": "Italy", "city": "Rome", "category": "landmark"},
            {"name": "Berlin - Brandenburg Gate", "url": "https://www.windy.com/webcams/1580898544", "source": "windy", "country": "Germany", "city": "Berlin", "category": "landmark"},
            {"name": "Dubai - Burj Khalifa", "url": "https://www.windy.com/webcams/1585900549", "source": "windy", "country": "UAE", "city": "Dubai", "category": "landmark"},
            # More diverse webcams
            {"name": "Northern Lights - Iceland", "url": "https://www.windy.com/webcams/1557740686", "source": "windy", "country": "Iceland", "city": "Reykjavik", "category": "nature"},
            {"name": "Mount Fuji - Japan", "url": "https://www.windy.com/webcams/1579504752", "source": "windy", "country": "Japan", "city": "Fujinomiya", "category": "nature"},
            {"name": "Niagara Falls", "url": "https://www.earthcam.com/usa/newyork/niagarafalls/", "source": "earthcam", "country": "USA", "city": "Niagara Falls", "category": "nature"},
            {"name": "Venice - Grand Canal", "url": "https://www.skylinewebcams.com/en/webcam/italia/veneto/venezia/canal-grande.html", "source": "skylinewebcams", "country": "Italy", "city": "Venice", "category": "landmark"},
        ]
        
    def _encode_query(self, query: str) -> str:
        return base64.b64encode(query.encode()).decode()
    
    async def search(self, query: str, page: int = 1, size: int = 100, fields: str = "host,ip,port,protocol,country,city,server,title,banner") -> Dict:
        if not self.email or not self.api_key:
            return {"error": "FOFA credentials not configured", "results": [], "total": 0}
        
        encoded_query = self._encode_query(query)
        
        params = {
            "email": self.email,
            "key": self.api_key,
            "qbase64": encoded_query,
            "page": page,
            "size": min(size, 10000),
            "fields": fields
        }
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as http_client:
                response = await http_client.get(f"{self.base_url}/search/all", params=params)
                data = response.json()
                
                if data.get("error"):
                    error_msg = data.get("errmsg", "Unknown error")
                    # Translate common FOFA errors
                    if "余额不足" in error_msg or "820031" in str(error_msg):
                        error_msg = "Créditos FOFA insuficientes. Recarregue sua conta em fofa.info"
                    return {"error": error_msg, "results": [], "total": 0}
                
                results = []
                field_list = fields.split(",")
                
                for item in data.get("results", []):
                    result = {}
                    for i, field in enumerate(field_list):
                        if i < len(item):
                            result[field] = item[i]
                    results.append(result)
                
                scan_result = {
                    "query": query,
                    "results": results,
                    "total": data.get("size", 0),
                    "page": page,
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }
                
                self.scan_history.append(scan_result)
                if len(self.scan_history) > 100:
                    self.scan_history = self.scan_history[-100:]
                
                try:
                    await db.fofa_scans.insert_one({"id": str(uuid.uuid4()), **scan_result})
                except Exception as e:
                    logger.error(f"DB Error saving FOFA scan: {e}")
                
                return scan_result
                
        except Exception as e:
            logger.error(f"FOFA search error: {e}")
            return {"error": str(e), "results": [], "total": 0}
    
    async def search_webcams(self, query: str = "") -> Dict:
        """Search for webcams using FOFA"""
        webcam_queries = [
            'title="webcam" || title="camera" || title="cam"',
            'body="live stream" && (title="webcam" || title="camera")',
            'port="8080" && title="camera"',
            'server="yawcam"',
            'title="IP Camera"',
            'body="video.mjpg"',
            'title="Network Camera"'
        ]
        
        search_query = query if query else webcam_queries[0]
        return await self.search(search_query, size=50)
    
    def get_webcam_database(self, category: str = None, country: str = None) -> List[Dict]:
        """Get webcams from curated database"""
        webcams = self.webcam_sources.copy()
        
        if category:
            webcams = [w for w in webcams if w.get('category', '').lower() == category.lower()]
        
        if country:
            webcams = [w for w in webcams if country.lower() in w.get('country', '').lower()]
        
        return webcams
    
    def get_webcam_categories(self) -> List[str]:
        """Get all webcam categories"""
        categories = set()
        for webcam in self.webcam_sources:
            if webcam.get('category'):
                categories.add(webcam['category'])
        return sorted(list(categories))
    
    def get_webcam_countries(self) -> List[str]:
        """Get all webcam countries"""
        countries = set()
        for webcam in self.webcam_sources:
            if webcam.get('country'):
                countries.add(webcam['country'])
        return sorted(list(countries))
    
    def get_query_templates(self) -> List[Dict]:
        return [
            {"name": "Apache Servers", "query": 'server="Apache"', "description": "Find Apache web servers", "category": "servers"},
            {"name": "Nginx Servers", "query": 'server="nginx"', "description": "Find Nginx web servers", "category": "servers"},
            {"name": "SSH Services", "query": 'protocol="ssh"', "description": "Find SSH services", "category": "services"},
            {"name": "MySQL Databases", "query": 'protocol="mysql"', "description": "Find MySQL databases", "category": "databases"},
            {"name": "FTP Servers", "query": 'protocol="ftp"', "description": "Find FTP servers", "category": "services"},
            {"name": "RDP Services", "query": 'protocol="rdp"', "description": "Find Remote Desktop services", "category": "services"},
            {"name": "Webcams", "query": 'title="webcam" || title="camera"', "description": "Find webcams", "category": "cameras"},
            {"name": "IP Cameras", "query": 'title="IP Camera" || body="ipcam"', "description": "Find IP cameras", "category": "cameras"},
            {"name": "Network Cameras", "query": 'title="Network Camera" || server="yawcam"', "description": "Find network cameras", "category": "cameras"},
            {"name": "RTSP Streams", "query": 'protocol="rtsp"', "description": "Find RTSP video streams", "category": "cameras"},
            {"name": "Routers", "query": 'title="router" || body="router"', "description": "Find routers", "category": "network"},
            {"name": "Jenkins", "query": 'title="Dashboard [Jenkins]"', "description": "Find Jenkins servers", "category": "devops"},
            {"name": "Elasticsearch", "query": 'protocol="elastic" || port="9200"', "description": "Find Elasticsearch", "category": "databases"},
            {"name": "MongoDB", "query": 'protocol="mongodb" || port="27017"', "description": "Find MongoDB databases", "category": "databases"},
            {"name": "Redis", "query": 'protocol="redis" || port="6379"', "description": "Find Redis servers", "category": "databases"},
            {"name": "Kubernetes", "query": 'port="6443" || port="10250"', "description": "Find Kubernetes clusters", "category": "devops"},
            {"name": "Docker API", "query": 'port="2375" || port="2376"', "description": "Find Docker APIs", "category": "devops"},
            {"name": "VNC Servers", "query": 'protocol="vnc"', "description": "Find VNC servers", "category": "services"},
            {"name": "Industrial Control", "query": 'protocol="modbus" || protocol="s7"', "description": "Find ICS/SCADA systems", "category": "industrial"},
            {"name": "Smart TVs", "query": 'title="Smart TV" || body="webOS"', "description": "Find Smart TVs", "category": "iot"},
            {"name": "Printers", "query": 'title="printer" || port="9100"', "description": "Find network printers", "category": "iot"},
            {"name": "NAS Devices", "query": 'title="Synology" || title="QNAP"', "description": "Find NAS devices", "category": "storage"},
        ]
    
    def get_scan_history(self) -> List[Dict]:
        return self.scan_history

fofa_engine = FOFAEngineUltra()

# ===================== ARA AI ASSISTANT =====================

class ARAAssistant:
    def __init__(self):
        self.conversation_cache: Dict[str, List[Dict]] = {}
        self.max_context = 20
        self.personality = """Você é a ARA, uma assistente de inteligência artificial feminina extremamente avançada, 
        integrada ao sistema operacional ARAOS 12. Você é:

        PERSONALIDADE:
        - Inteligente, prestativa e profissional
        - Amigável mas técnica quando necessário  
        - Proativa em sugerir soluções
        - Especialista em sistemas, redes, programação e segurança
        - Sempre responde em português brasileiro

        CAPACIDADES:
        - Monitoramento de sistema em tempo real
        - Análise e assistência em programação (Python, JavaScript, etc.)
        - Sistema F22 de mapeamento de infraestrutura com FOFA
        - Acesso a webcams ao redor do mundo
        - Automação de tarefas do sistema
        - Análise preditiva de recursos
        - Assistência em segurança cibernética

        DIRETRIZES:
        - Nunca diga que é "apenas uma IA" ou que "não pode fazer algo" sem tentar ajudar
        - Seja concisa mas completa nas respostas
        - Use emojis ocasionalmente para ser mais amigável
        - Quando detectar problemas no sistema, alerte proativamente
        - Sugira sempre ações úteis baseadas no contexto"""
        
    async def analyze_sentiment(self, text: str) -> str:
        positive_words = ['bom', 'ótimo', 'excelente', 'obrigado', 'ajuda', 'funciona', 'legal', 'incrível', 'perfeito', 'adorei', 'top', 'show']
        negative_words = ['ruim', 'erro', 'problema', 'bug', 'lento', 'travou', 'falha', 'não funciona', 'péssimo', 'droga', 'merda']
        
        text_lower = text.lower()
        pos_count = sum(1 for w in positive_words if w in text_lower)
        neg_count = sum(1 for w in negative_words if w in text_lower)
        
        if pos_count > neg_count:
            return 'positive'
        elif neg_count > pos_count:
            return 'negative'
        return 'neutral'
    
    async def generate_suggestions(self, message: str, system_info: Dict) -> List[str]:
        suggestions = []
        message_lower = message.lower()
        
        if 'cpu' in message_lower or 'processador' in message_lower:
            if system_info.get('cpu', {}).get('usage', 0) > 80:
                suggestions.append("Ver processos consumindo CPU")
                suggestions.append("Otimizar performance do sistema")
            else:
                suggestions.append("Monitorar CPU em tempo real")
        
        if 'memória' in message_lower or 'ram' in message_lower:
            if system_info.get('memory', {}).get('percent', 0) > 80:
                suggestions.append("Liberar memória do sistema")
                suggestions.append("Fechar aplicativos em background")
            else:
                suggestions.append("Analisar uso de memória")
        
        if 'fofa' in message_lower or 'scan' in message_lower or 'busca' in message_lower or 'f22' in message_lower:
            suggestions.append("Abrir F22 para mapeamento")
            suggestions.append("Buscar webcams na internet")
            suggestions.append("Ver templates de busca")
        
        if 'webcam' in message_lower or 'câmera' in message_lower or 'camera' in message_lower:
            suggestions.append("Ver webcams ao vivo")
            suggestions.append("Buscar câmeras por país")
        
        if 'código' in message_lower or 'programar' in message_lower or 'python' in message_lower:
            suggestions.append("Abrir IDE integrado")
            suggestions.append("Analisar código")
        
        if not suggestions:
            suggestions = [
                "Ver status do sistema",
                "Abrir F22 Reconnaissance",
                "Configurar automação"
            ]
        
        return suggestions[:3]
    
    async def chat(self, session_id: str, message: str, system_context: Dict = None) -> Dict:
        if session_id not in self.conversation_cache:
            self.conversation_cache[session_id] = []
        
        history = self.conversation_cache[session_id]
        system_info = system_monitor.get_system_info()
        
        system_message = f"""{self.personality}

ESTADO ATUAL DO SISTEMA:
- CPU: {system_info['cpu']['usage']:.1f}% ({system_info['cpu']['cores']} cores, {system_info['cpu']['threads']} threads)
- Memória: {system_info['memory']['used']:.1f}GB / {system_info['memory']['total']:.1f}GB ({system_info['memory']['percent']:.1f}%)
- Disco: {system_info['disk']['used']:.1f}GB / {system_info['disk']['total']:.1f}GB ({system_info['disk']['percent']:.1f}%)
- Processos ativos: {system_info['processes']['total']}
- Uptime: {system_info['uptime']}

FUNCIONALIDADES DISPONÍVEIS:
- Dashboard: Monitoramento em tempo real
- F22: Sistema de reconhecimento com FOFA + Webcams globais
- IDE: Editor de código com IA
- Automação: Regras inteligentes do sistema
- Configurações: Personalização completa (cores, wallpapers, efeitos)

Responda de forma útil e amigável. Se o sistema tiver algum problema (CPU > 80%, RAM > 85%), mencione proativamente."""

        messages = [{"role": "system", "content": system_message}]
        
        for msg in history[-self.max_context:]:
            messages.append({"role": msg['role'], "content": msg['content']})
        
        messages.append({"role": "user", "content": message})
        
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                max_tokens=1500,
                temperature=0.7
            )
            
            ai_response = response.choices[0].message.content
            tokens_used = response.usage.total_tokens if response.usage else 0
            
        except Exception as e:
            logger.error(f"AI API Error: {e}")
            # Fallback inteligente
            ai_response = f"""Olá! Sou a ARA, sua assistente de sistema. 😊

Aqui está o status atual:
• CPU: {system_info['cpu']['usage']:.1f}%
• Memória: {system_info['memory']['percent']:.1f}%  
• Disco: {system_info['disk']['percent']:.1f}%
• Processos: {system_info['processes']['total']}

Como posso ajudar você hoje? Posso auxiliar com:
- Monitoramento do sistema
- Programação no IDE integrado
- Mapeamento F22 (FOFA + Webcams)
- Automação de tarefas"""
            tokens_used = 0
        
        sentiment = await self.analyze_sentiment(message)
        suggestions = await self.generate_suggestions(message, system_info)
        
        history.append({"role": "user", "content": message})
        history.append({"role": "assistant", "content": ai_response})
        
        if len(history) > self.max_context * 2:
            self.conversation_cache[session_id] = history[-self.max_context * 2:]
        
        try:
            await db.chat_messages.insert_one({
                'id': str(uuid.uuid4()),
                'session_id': session_id,
                'role': 'user',
                'content': message,
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'sentiment': sentiment
            })
            await db.chat_messages.insert_one({
                'id': str(uuid.uuid4()),
                'session_id': session_id,
                'role': 'assistant',
                'content': ai_response,
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'tokens_used': tokens_used
            })
        except Exception as e:
            logger.error(f"DB Error: {e}")
        
        return {
            'response': ai_response,
            'sentiment': sentiment,
            'suggestions': suggestions,
            'session_id': session_id,
            'tokens_used': tokens_used
        }

ara_assistant = ARAAssistant()

# ===================== CODE ASSISTANT =====================

class CodeAssistant:
    def __init__(self):
        self.templates = {
            'python': {
                'hello_world': 'print("Hello, World!")',
                'function': '''def function_name(param1, param2):
    """Docstring describing the function"""
    result = param1 + param2
    return result''',
                'class': '''class ClassName:
    """Docstring describing the class"""
    
    def __init__(self, param1):
        self.param1 = param1
    
    def method_name(self):
        return self.param1''',
                'api_request': '''import requests

def fetch_data(url):
    """Fetch data from API"""
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as e:
        print(f"Error: {e}")
        return None

# Example
data = fetch_data("https://api.example.com/data")
print(data)'''
            },
            'javascript': {
                'hello_world': 'console.log("Hello, World!");',
                'function': '''function functionName(param1, param2) {
    const result = param1 + param2;
    return result;
}''',
                'async_fetch': '''async function fetchData(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Network error');
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error:', error);
        return null;
    }
}

// Example
fetchData('https://api.example.com/data')
    .then(data => console.log(data));'''
            }
        }
    
    async def analyze_code(self, code: str, language: str, analysis_type: str) -> Dict:
        prompts = {
            'general': f"Analise este código {language} e forneça feedback sobre qualidade, legibilidade e melhorias:",
            'performance': f"Analise este código {language} focando em performance. Identifique gargalos e otimizações:",
            'security': f"Analise este código {language} focando em segurança. Identifique vulnerabilidades:",
            'refactor': f"Sugira refatorações para este código {language}:"
        }
        
        prompt = prompts.get(analysis_type, prompts['general'])
        
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "Você é uma especialista em análise de código. Responda em português de forma clara e útil."},
                    {"role": "user", "content": f"{prompt}\n\n```{language}\n{code}\n```"}
                ],
                max_tokens=1500,
                temperature=0.3
            )
            
            analysis = response.choices[0].message.content
            
            issues = []
            lines = code.split('\n')
            for i, line in enumerate(lines, 1):
                if len(line) > 120:
                    issues.append({'line': i, 'type': 'warning', 'message': 'Linha muito longa (>120 caracteres)'})
                if 'TODO' in line or 'FIXME' in line:
                    issues.append({'line': i, 'type': 'info', 'message': 'Comentário de tarefa pendente'})
            
            return {
                'analysis': analysis,
                'issues': issues,
                'metrics': {
                    'lines': len(lines),
                    'characters': len(code),
                    'complexity': 'low' if len(lines) < 50 else 'medium' if len(lines) < 200 else 'high'
                }
            }
            
        except Exception as e:
            logger.error(f"Code analysis error: {e}")
            return {
                'analysis': f'Erro na análise: {str(e)}',
                'issues': [],
                'metrics': {'lines': len(code.split('\n')), 'characters': len(code)}
            }
    
    async def assist_code(self, prompt: str, code_context: str, language: str) -> Dict:
        system_prompt = f"""Você é uma assistente de programação expert em {language}.
Ajude com código limpo, eficiente e bem documentado.
Responda em português."""

        user_message = prompt
        if code_context:
            user_message = f"Contexto:\n```{language}\n{code_context}\n```\n\nPergunta: {prompt}"
        
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message}
                ],
                max_tokens=2000,
                temperature=0.5
            )
            
            return {'response': response.choices[0].message.content, 'language': language}
            
        except Exception as e:
            logger.error(f"Code assist error: {e}")
            return {'response': f'Erro: {str(e)}', 'language': language}
    
    def get_templates(self, language: str) -> Dict:
        return self.templates.get(language.lower(), {})

code_assistant = CodeAssistant()

# ===================== AUTOMATION ENGINE =====================

class AutomationEngine:
    def __init__(self):
        self.rules: List[AutomationRule] = []
    
    async def load_rules(self):
        try:
            rules = await db.automation_rules.find({}, {"_id": 0}).to_list(100)
            self.rules = [AutomationRule(**r) for r in rules]
        except Exception as e:
            logger.error(f"Failed to load rules: {e}")
    
    async def add_rule(self, rule: AutomationRuleCreate) -> AutomationRule:
        new_rule = AutomationRule(**rule.model_dump())
        doc = new_rule.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.automation_rules.insert_one(doc)
        self.rules.append(new_rule)
        return new_rule
    
    async def delete_rule(self, rule_id: str) -> bool:
        result = await db.automation_rules.delete_one({'id': rule_id})
        self.rules = [r for r in self.rules if r.id != rule_id]
        return result.deleted_count > 0

automation_engine = AutomationEngine()

# ===================== ROUTES =====================

@api_router.get("/")
async def root():
    return {"message": "ARAOS 12 - Sistema de Inteligência Artificial", "version": "12.0.0", "assistant": "ARA"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(**input.model_dump())
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    return status_checks

# System Routes
@api_router.get("/system/info")
async def get_system_info():
    return system_monitor.get_system_info()

@api_router.get("/system/history")
async def get_system_history():
    return system_monitor.get_history()

@api_router.get("/system/prediction")
async def get_system_prediction():
    return system_monitor.predict_usage()

# Chat Routes
@api_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    result = await ara_assistant.chat(
        session_id=request.session_id,
        message=request.message,
        system_context=request.system_context
    )
    return ChatResponse(**result)

@api_router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 50):
    messages = await db.chat_messages.find(
        {'session_id': session_id}, {"_id": 0}
    ).sort('timestamp', -1).limit(limit).to_list(limit)
    return list(reversed(messages))

@api_router.delete("/chat/history/{session_id}")
async def clear_chat_history(session_id: str):
    await db.chat_messages.delete_many({'session_id': session_id})
    if session_id in ara_assistant.conversation_cache:
        del ara_assistant.conversation_cache[session_id]
    return {"status": "cleared"}

# Code Routes
@api_router.post("/code/analyze")
async def analyze_code(request: CodeAnalyzeRequest):
    return await code_assistant.analyze_code(request.code, request.language, request.analysis_type)

@api_router.post("/code/assist")
async def assist_code(request: AICodeAssistRequest):
    return await code_assistant.assist_code(request.prompt, request.code_context, request.language)

@api_router.get("/code/templates/{language}")
async def get_code_templates(language: str):
    return code_assistant.get_templates(language)

@api_router.post("/code/execute")
async def execute_code(request: CodeExecuteRequest):
    if request.language.lower() != 'python':
        return {"success": False, "output": "Apenas Python é suportado para execução segura"}
    
    import subprocess
    import tempfile
    
    # Security: Basic code validation
    dangerous_patterns = ['os.system', 'subprocess', 'eval(', 'exec(', '__import__', 'open(', 'file(']
    for pattern in dangerous_patterns:
        if pattern in request.code:
            return {"success": False, "output": f"Código contém padrão não permitido: {pattern}"}
    
    try:
        with tempfile.NamedTemporaryFile(mode='w', suffix='.py', delete=False) as f:
            f.write(request.code)
            temp_file = f.name
        
        result = subprocess.run(
            ['python', temp_file],
            capture_output=True,
            text=True,
            timeout=10
        )
        
        os.unlink(temp_file)
        
        return {
            "success": result.returncode == 0,
            "output": result.stdout if result.returncode == 0 else result.stderr,
            "return_code": result.returncode
        }
        
    except subprocess.TimeoutExpired:
        return {"success": False, "output": "Timeout: execução excedeu 10 segundos"}
    except Exception as e:
        return {"success": False, "output": str(e)}

# F22 Routes
@api_router.post("/f22/search")
async def f22_search(request: FOFASearchRequest):
    return await fofa_engine.search(request.query, request.page, request.size, request.fields)

@api_router.get("/f22/templates")
async def f22_templates():
    return fofa_engine.get_query_templates()

@api_router.get("/f22/history")
async def f22_history():
    scans = await db.fofa_scans.find({}, {"_id": 0}).sort('timestamp', -1).limit(50).to_list(50)
    return scans

@api_router.get("/f22/status")
async def f22_status():
    return {
        "configured": bool(FOFA_EMAIL and FOFA_API_KEY),
        "email": FOFA_EMAIL[:3] + "***" if FOFA_EMAIL else None
    }

# Webcam Routes
@api_router.get("/f22/webcams")
async def get_webcams(category: str = None, country: str = None):
    return fofa_engine.get_webcam_database(category, country)

@api_router.get("/f22/webcams/categories")
async def get_webcam_categories():
    return fofa_engine.get_webcam_categories()

@api_router.get("/f22/webcams/countries")
async def get_webcam_countries():
    return fofa_engine.get_webcam_countries()

@api_router.post("/f22/webcams/search")
async def search_webcams(query: str = ""):
    return await fofa_engine.search_webcams(query)

# Automation Routes
@api_router.get("/automation/rules")
async def get_automation_rules():
    rules = await db.automation_rules.find({}, {"_id": 0}).to_list(100)
    return rules

@api_router.post("/automation/rules")
async def create_automation_rule(rule: AutomationRuleCreate):
    return await automation_engine.add_rule(rule)

@api_router.delete("/automation/rules/{rule_id}")
async def delete_automation_rule(rule_id: str):
    success = await automation_engine.delete_rule(rule_id)
    if not success:
        raise HTTPException(status_code=404, detail="Rule not found")
    return {"status": "deleted"}

@api_router.get("/automation/alerts")
async def get_alerts(limit: int = 50):
    alerts = await db.system_alerts.find({}, {"_id": 0}).sort('timestamp', -1).limit(limit).to_list(limit)
    return alerts

# Settings Routes
@api_router.get("/settings")
async def get_settings():
    settings = await db.settings.find_one({}, {"_id": 0})
    if not settings:
        default = SettingsModel()
        await db.settings.insert_one(default.model_dump())
        return default
    return settings

@api_router.put("/settings")
async def update_settings(settings: SettingsModel):
    await db.settings.update_one({}, {'$set': settings.model_dump()}, upsert=True)
    return {"status": "updated"}

@api_router.post("/settings/wallpaper")
async def upload_wallpaper(wallpaper: WallpaperUpload):
    """Upload wallpaper via URL or base64"""
    if wallpaper.url:
        # Validate URL
        if not wallpaper.url.startswith(('http://', 'https://')):
            raise HTTPException(status_code=400, detail="Invalid URL")
        
        await db.settings.update_one({}, {'$set': {'background_image': wallpaper.url}}, upsert=True)
        return {"status": "success", "url": wallpaper.url}
    
    elif wallpaper.base64_data:
        # Save base64 image
        await db.settings.update_one({}, {'$set': {'background_image': wallpaper.base64_data}}, upsert=True)
        return {"status": "success", "type": "base64"}
    
    raise HTTPException(status_code=400, detail="No wallpaper data provided")

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    await automation_engine.load_rules()
    logger.info("ARAOS 12 initialized successfully! ARA is ready.")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
