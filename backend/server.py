from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect, HTTPException, BackgroundTasks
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
import urllib.parse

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
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    role: str
    content: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    sentiment: Optional[str] = None
    tokens_used: Optional[int] = None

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
    language: str = "portuguese"
    ai_model: str = "gpt-4o-mini"
    performance_mode: bool = True
    notifications_enabled: bool = True

# ===================== FOFA MODELS =====================

class FOFASearchRequest(BaseModel):
    query: str
    page: int = 1
    size: int = 100
    fields: str = "host,ip,port,protocol,country,city,server,title,banner"

class FOFAHostRequest(BaseModel):
    host: str

class FOFAScanResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    query: str
    results: List[Dict]
    total: int
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    scan_type: str = "search"

# ===================== SYSTEM MONITORING =====================

class SystemMonitor:
    def __init__(self):
        self.history: List[Dict] = []
        self.max_history = 100
        self.alerts: List[Dict] = []
        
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
            return {'cpu': 0, 'memory': 0, 'disk': 0}
        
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

# ===================== FOFA ENGINE =====================

class FOFAEngine:
    def __init__(self):
        self.base_url = "https://fofa.info/api/v1"
        self.email = FOFA_EMAIL
        self.api_key = FOFA_API_KEY
        self.scan_history: List[Dict] = []
        
    def _encode_query(self, query: str) -> str:
        return base64.b64encode(query.encode()).decode()
    
    async def search(self, query: str, page: int = 1, size: int = 100, fields: str = "host,ip,port,protocol,country,city,server,title,banner") -> Dict:
        """Execute FOFA search query"""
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
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(f"{self.base_url}/search/all", params=params)
                data = response.json()
                
                if data.get("error"):
                    return {"error": data.get("errmsg", "Unknown error"), "results": [], "total": 0}
                
                # Parse results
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
                
                # Store in history
                self.scan_history.append(scan_result)
                if len(self.scan_history) > 100:
                    self.scan_history = self.scan_history[-100:]
                
                # Save to database
                try:
                    await db.fofa_scans.insert_one({
                        "id": str(uuid.uuid4()),
                        **scan_result
                    })
                except Exception as e:
                    logger.error(f"DB Error saving FOFA scan: {e}")
                
                return scan_result
                
        except Exception as e:
            logger.error(f"FOFA search error: {e}")
            return {"error": str(e), "results": [], "total": 0}
    
    async def get_host_info(self, host: str) -> Dict:
        """Get detailed information about a specific host"""
        if not self.email or not self.api_key:
            return {"error": "FOFA credentials not configured"}
        
        params = {
            "email": self.email,
            "key": self.api_key,
            "host": host,
            "detail": "true"
        }
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(f"{self.base_url}/host/{host}", params=params)
                return response.json()
        except Exception as e:
            logger.error(f"FOFA host info error: {e}")
            return {"error": str(e)}
    
    async def get_stats(self, query: str) -> Dict:
        """Get statistics for a query"""
        if not self.email or not self.api_key:
            return {"error": "FOFA credentials not configured"}
        
        encoded_query = self._encode_query(query)
        
        params = {
            "email": self.email,
            "key": self.api_key,
            "qbase64": encoded_query,
            "fields": "country,city,protocol,port,server"
        }
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(f"{self.base_url}/search/stats", params=params)
                return response.json()
        except Exception as e:
            logger.error(f"FOFA stats error: {e}")
            return {"error": str(e)}
    
    def get_query_templates(self) -> List[Dict]:
        """Return common FOFA query templates"""
        return [
            {"name": "Apache Servers", "query": 'server="Apache"', "description": "Find Apache web servers"},
            {"name": "Nginx Servers", "query": 'server="nginx"', "description": "Find Nginx web servers"},
            {"name": "SSH Services", "query": 'protocol="ssh"', "description": "Find SSH services"},
            {"name": "MySQL Databases", "query": 'protocol="mysql"', "description": "Find MySQL databases"},
            {"name": "FTP Servers", "query": 'protocol="ftp"', "description": "Find FTP servers"},
            {"name": "RDP Services", "query": 'protocol="rdp"', "description": "Find Remote Desktop services"},
            {"name": "Webcams", "query": 'title="webcam" || title="camera"', "description": "Find webcams"},
            {"name": "Routers", "query": 'title="router" || body="router"', "description": "Find routers"},
            {"name": "Jenkins", "query": 'title="Dashboard [Jenkins]"', "description": "Find Jenkins servers"},
            {"name": "Elasticsearch", "query": 'protocol="elastic" || port="9200"', "description": "Find Elasticsearch"},
            {"name": "MongoDB", "query": 'protocol="mongodb" || port="27017"', "description": "Find MongoDB databases"},
            {"name": "Redis", "query": 'protocol="redis" || port="6379"', "description": "Find Redis servers"},
            {"name": "Kubernetes", "query": 'port="6443" || port="10250"', "description": "Find Kubernetes clusters"},
            {"name": "Docker API", "query": 'port="2375" || port="2376"', "description": "Find Docker APIs"},
            {"name": "VNC Servers", "query": 'protocol="vnc"', "description": "Find VNC servers"},
            {"name": "Telnet", "query": 'protocol="telnet"', "description": "Find Telnet services"},
            {"name": "SMTP Servers", "query": 'protocol="smtp"', "description": "Find SMTP mail servers"},
            {"name": "DNS Servers", "query": 'protocol="dns"', "description": "Find DNS servers"},
            {"name": "Industrial Control", "query": 'protocol="modbus" || protocol="s7"', "description": "Find ICS/SCADA systems"},
            {"name": "IP Cameras", "query": 'title="IP Camera" || body="ipcam"', "description": "Find IP cameras"},
        ]
    
    def get_scan_history(self) -> List[Dict]:
        return self.scan_history

fofa_engine = FOFAEngine()

# ===================== AI CHATBOT =====================

class AIAssistant:
    def __init__(self):
        self.conversation_cache: Dict[str, List[Dict]] = {}
        self.max_context = 20
        
    async def analyze_sentiment(self, text: str) -> str:
        positive_words = ['bom', 'ótimo', 'excelente', 'obrigado', 'ajuda', 'funciona', 'legal', 'incrível', 'perfeito']
        negative_words = ['ruim', 'erro', 'problema', 'bug', 'lento', 'travou', 'falha', 'não funciona', 'péssimo']
        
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
                suggestions.append("Fechar processos em segundo plano")
                suggestions.append("Verificar processos com alto consumo")
            else:
                suggestions.append("Monitorar uso de CPU em tempo real")
        
        if 'memória' in message_lower or 'ram' in message_lower:
            if system_info.get('memory', {}).get('percent', 0) > 80:
                suggestions.append("Limpar cache do sistema")
                suggestions.append("Fechar aplicativos não utilizados")
            else:
                suggestions.append("Ver uso de memória por processo")
        
        if 'fofa' in message_lower or 'scan' in message_lower or 'busca' in message_lower:
            suggestions.append("Abrir aba F22 para mapeamento")
            suggestions.append("Buscar servidores vulneráveis")
        
        if not suggestions:
            suggestions = [
                "Ver status do sistema",
                "Configurar automação",
                "Abrir F22 para mapeamento"
            ]
        
        return suggestions[:3]
    
    async def chat(self, session_id: str, message: str, system_context: Dict = None) -> Dict:
        if session_id not in self.conversation_cache:
            self.conversation_cache[session_id] = []
        
        history = self.conversation_cache[session_id]
        system_info = system_monitor.get_system_info()
        
        system_message = f"""Você é o ARAOS 12, um sistema operacional de inteligência artificial extremamente avançado.
        
Suas capacidades incluem:
- Monitoramento de sistema em tempo real (CPU: {system_info['cpu']['usage']:.1f}%, Memória: {system_info['memory']['percent']:.1f}%, Disco: {system_info['disk']['percent']:.1f}%)
- Assistência em programação com IDE integrado
- Automação de tarefas e alertas inteligentes
- Sistema F22 de mapeamento de infraestrutura com FOFA
- Análise preditiva de recursos

Diretrizes:
- Responda sempre em português brasileiro
- Seja prestativo, preciso e técnico quando necessário
- Use informações do sistema quando relevante
- Sugira ações proativas quando detectar problemas
- Mantenha respostas concisas mas úteis

Status atual do sistema:
- CPU: {system_info['cpu']['usage']:.1f}% ({system_info['cpu']['cores']} cores, {system_info['cpu']['threads']} threads)
- Memória: {system_info['memory']['used']:.1f}GB / {system_info['memory']['total']:.1f}GB ({system_info['memory']['percent']:.1f}%)
- Disco: {system_info['disk']['used']:.1f}GB / {system_info['disk']['total']:.1f}GB ({system_info['disk']['percent']:.1f}%)
- Processos ativos: {system_info['processes']['total']}
- Uptime: {system_info['uptime']}"""

        messages = [{"role": "system", "content": system_message}]
        
        for msg in history[-self.max_context:]:
            messages.append({"role": msg['role'], "content": msg['content']})
        
        messages.append({"role": "user", "content": message})
        
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                max_tokens=1000,
                temperature=0.7
            )
            
            ai_response = response.choices[0].message.content
            tokens_used = response.usage.total_tokens if response.usage else 0
            
        except Exception as e:
            logger.error(f"AI API Error: {e}")
            ai_response = f"""Olá! Sou o ARAOS 12. 

Aqui está o status atual do seu sistema:
- CPU: {system_info['cpu']['usage']:.1f}%
- Memória: {system_info['memory']['percent']:.1f}%
- Disco: {system_info['disk']['percent']:.1f}%

Como posso ajudar você hoje?"""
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

ai_assistant = AIAssistant()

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
                'fofa_scanner': '''import requests
import base64

def fofa_search(query, email, api_key):
    """Search FOFA for hosts"""
    encoded = base64.b64encode(query.encode()).decode()
    url = f"https://fofa.info/api/v1/search/all"
    params = {
        "email": email,
        "key": api_key,
        "qbase64": encoded,
        "size": 100
    }
    response = requests.get(url, params=params)
    return response.json()

# Example usage
results = fofa_search('server="nginx"', "email@example.com", "your_api_key")
print(f"Found {results.get('size', 0)} results")'''
            },
            'javascript': {
                'hello_world': 'console.log("Hello, World!");',
                'function': '''function functionName(param1, param2) {
    const result = param1 + param2;
    return result;
}''',
                'fetch_api': '''async function fetchData() {
    try {
        const response = await fetch("https://api.example.com/data");
        const data = await response.json();
        console.log(data);
    } catch (error) {
        console.error("Error:", error);
    }
}'''
            }
        }
    
    async def analyze_code(self, code: str, language: str, analysis_type: str) -> Dict:
        prompts = {
            'general': f"Analise este código {language} e forneça feedback geral sobre qualidade, legibilidade e possíveis melhorias:",
            'performance': f"Analise este código {language} focando em performance. Identifique gargalos e sugira otimizações:",
            'security': f"Analise este código {language} focando em segurança. Identifique vulnerabilidades e riscos:",
            'refactor': f"Sugira refatorações para este código {language} para melhorar estrutura e manutenibilidade:"
        }
        
        prompt = prompts.get(analysis_type, prompts['general'])
        
        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "Você é um especialista em análise de código. Responda em português."},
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
        system_prompt = f"""Você é um assistente de programação expert em {language}.
Ajude o usuário com código limpo, eficiente e bem documentado.
Sempre explique o código quando solicitado.
Responda em português."""

        user_message = prompt
        if code_context:
            user_message = f"Contexto do código:\n```{language}\n{code_context}\n```\n\nPergunta: {prompt}"
        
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
            
            return {
                'response': response.choices[0].message.content,
                'language': language
            }
            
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
        self.running = False
    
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
    
    async def check_rules(self, system_info: Dict) -> List[SystemAlert]:
        alerts = []
        
        for rule in self.rules:
            if not rule.enabled:
                continue
            
            triggered = False
            current_value = 0
            
            if rule.condition_type == 'cpu_usage':
                current_value = system_info['cpu']['usage']
                triggered = current_value > rule.condition_value
            elif rule.condition_type == 'memory_usage':
                current_value = system_info['memory']['percent']
                triggered = current_value > rule.condition_value
            elif rule.condition_type == 'disk_usage':
                current_value = system_info['disk']['percent']
                triggered = current_value > rule.condition_value
            elif rule.condition_type == 'process_count':
                current_value = system_info['processes']['total']
                triggered = current_value > rule.condition_value
            
            if triggered:
                alert = SystemAlert(
                    type='warning' if rule.action_type == 'notify' else 'critical',
                    title=f'Regra ativada: {rule.name}',
                    message=f'{rule.condition_type} atingiu {current_value:.1f}% (limite: {rule.condition_value}%)',
                    rule_id=rule.id
                )
                alerts.append(alert)
                
                rule.triggered_count += 1
                rule.last_triggered = datetime.now(timezone.utc)
                
                alert_doc = alert.model_dump()
                alert_doc['timestamp'] = alert_doc['timestamp'].isoformat()
                await db.system_alerts.insert_one(alert_doc)
        
        return alerts

automation_engine = AutomationEngine()

# ===================== ROUTES =====================

@api_router.get("/")
async def root():
    return {"message": "ARAOS 12 - Sistema de Inteligência Artificial", "version": "12.0.0"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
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

# System Monitoring Routes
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
    result = await ai_assistant.chat(
        session_id=request.session_id,
        message=request.message,
        system_context=request.system_context
    )
    return ChatResponse(**result)

@api_router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 50):
    messages = await db.chat_messages.find(
        {'session_id': session_id}, 
        {"_id": 0}
    ).sort('timestamp', -1).limit(limit).to_list(limit)
    return list(reversed(messages))

@api_router.delete("/chat/history/{session_id}")
async def clear_chat_history(session_id: str):
    await db.chat_messages.delete_many({'session_id': session_id})
    if session_id in ai_assistant.conversation_cache:
        del ai_assistant.conversation_cache[session_id]
    return {"status": "cleared"}

# Code Assistant Routes
@api_router.post("/code/analyze")
async def analyze_code(request: CodeAnalyzeRequest):
    return await code_assistant.analyze_code(
        code=request.code,
        language=request.language,
        analysis_type=request.analysis_type
    )

@api_router.post("/code/assist")
async def assist_code(request: AICodeAssistRequest):
    return await code_assistant.assist_code(
        prompt=request.prompt,
        code_context=request.code_context,
        language=request.language
    )

@api_router.get("/code/templates/{language}")
async def get_code_templates(language: str):
    return code_assistant.get_templates(language)

@api_router.post("/code/execute")
async def execute_code(request: CodeExecuteRequest):
    if request.language.lower() != 'python':
        return {"success": False, "output": "Apenas Python é suportado para execução"}
    
    import subprocess
    import tempfile
    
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

# FOFA Routes (F22)
@api_router.post("/f22/search")
async def f22_search(request: FOFASearchRequest):
    """Execute FOFA search"""
    return await fofa_engine.search(
        query=request.query,
        page=request.page,
        size=request.size,
        fields=request.fields
    )

@api_router.get("/f22/host/{host}")
async def f22_host_info(host: str):
    """Get host information"""
    return await fofa_engine.get_host_info(host)

@api_router.post("/f22/stats")
async def f22_stats(request: FOFASearchRequest):
    """Get statistics for a query"""
    return await fofa_engine.get_stats(request.query)

@api_router.get("/f22/templates")
async def f22_templates():
    """Get FOFA query templates"""
    return fofa_engine.get_query_templates()

@api_router.get("/f22/history")
async def f22_history():
    """Get scan history"""
    scans = await db.fofa_scans.find({}, {"_id": 0}).sort('timestamp', -1).limit(50).to_list(50)
    return scans

@api_router.get("/f22/status")
async def f22_status():
    """Get FOFA connection status"""
    return {
        "configured": bool(FOFA_EMAIL and FOFA_API_KEY),
        "email": FOFA_EMAIL[:3] + "***" if FOFA_EMAIL else None
    }

# Automation Routes
@api_router.get("/automation/rules")
async def get_automation_rules():
    rules = await db.automation_rules.find({}, {"_id": 0}).to_list(100)
    return rules

@api_router.post("/automation/rules")
async def create_automation_rule(rule: AutomationRuleCreate):
    new_rule = await automation_engine.add_rule(rule)
    return new_rule

@api_router.delete("/automation/rules/{rule_id}")
async def delete_automation_rule(rule_id: str):
    success = await automation_engine.delete_rule(rule_id)
    if not success:
        raise HTTPException(status_code=404, detail="Rule not found")
    return {"status": "deleted"}

@api_router.get("/automation/alerts")
async def get_alerts(limit: int = 50, unresolved_only: bool = False):
    query = {}
    if unresolved_only:
        query['resolved'] = False
    alerts = await db.system_alerts.find(query, {"_id": 0}).sort('timestamp', -1).limit(limit).to_list(limit)
    return alerts

@api_router.put("/automation/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: str):
    result = await db.system_alerts.update_one(
        {'id': alert_id},
        {'$set': {'resolved': True}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"status": "resolved"}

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
    await db.settings.update_one(
        {},
        {'$set': settings.model_dump()},
        upsert=True
    )
    return {"status": "updated"}

# Include the router
app.include_router(api_router)

# CORS Middleware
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
    logger.info("ARAOS 12 initialized successfully!")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
