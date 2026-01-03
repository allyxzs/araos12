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

# Create the main app
app = FastAPI(title="ARAOS 2.0 ULTRA", version="2.0.0")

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
    role: str  # 'user' or 'assistant'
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
    analysis_type: str = "general"  # general, performance, security, refactor

class AutomationRule(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    condition_type: str  # cpu_usage, memory_usage, disk_usage, process_count
    condition_value: float
    action_type: str  # notify, clean_temp, kill_process, restart_service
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
    type: str  # warning, critical, info
    title: str
    message: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved: bool = False
    rule_id: Optional[str] = None

class SystemMetricHistory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    cpu_usage: float
    memory_usage: float
    disk_usage: float
    network_sent: float
    network_recv: float
    process_count: int

class AICodeAssistRequest(BaseModel):
    prompt: str
    code_context: Optional[str] = None
    language: str = "python"

class SettingsModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    theme: str = "dark"
    primary_color: str = "#6a5af9"
    secondary_color: str = "#d66efd"
    accent_color: str = "#4cc9f0"
    language: str = "portuguese"
    ai_model: str = "gpt-4o-mini"
    performance_mode: bool = True
    notifications_enabled: bool = True

# ===================== SYSTEM MONITORING =====================

class SystemMonitor:
    def __init__(self):
        self.history: List[Dict] = []
        self.max_history = 100
        self.alerts: List[Dict] = []
        
    def get_system_info(self) -> Dict:
        """Get comprehensive system information"""
        cpu_percent = psutil.cpu_percent(interval=0.1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        net_io = psutil.net_io_counters()
        
        # CPU details
        cpu_freq = psutil.cpu_freq()
        cpu_cores = psutil.cpu_count(logical=False) or 1
        cpu_threads = psutil.cpu_count(logical=True) or 1
        
        # Process info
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
        
        # Sort by CPU usage
        processes.sort(key=lambda x: x['cpu'], reverse=True)
        top_processes = processes[:10]
        
        # Boot time and uptime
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
        
        # Store in history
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
        """Predict future resource usage based on trends"""
        if len(self.history) < 10:
            return {'cpu': 0, 'memory': 0, 'disk': 0}
        
        recent = self.history[-10:]
        
        # Simple linear prediction
        cpu_trend = sum(h['cpu'] for h in recent) / len(recent)
        memory_trend = sum(h['memory'] for h in recent) / len(recent)
        disk_trend = sum(h['disk'] for h in recent) / len(recent)
        
        # Calculate slope for prediction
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

# ===================== AI CHATBOT =====================

class AIAssistant:
    def __init__(self):
        self.conversation_cache: Dict[str, List[Dict]] = {}
        self.max_context = 20
        
    async def analyze_sentiment(self, text: str) -> str:
        """Analyze sentiment of text"""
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
        """Generate contextual suggestions"""
        suggestions = []
        message_lower = message.lower()
        
        # CPU related
        if 'cpu' in message_lower or 'processador' in message_lower:
            if system_info.get('cpu', {}).get('usage', 0) > 80:
                suggestions.append("Fechar processos em segundo plano")
                suggestions.append("Verificar processos com alto consumo")
            else:
                suggestions.append("Monitorar uso de CPU em tempo real")
        
        # Memory related
        if 'memória' in message_lower or 'ram' in message_lower:
            if system_info.get('memory', {}).get('percent', 0) > 80:
                suggestions.append("Limpar cache do sistema")
                suggestions.append("Fechar aplicativos não utilizados")
            else:
                suggestions.append("Ver uso de memória por processo")
        
        # Disk related
        if 'disco' in message_lower or 'espaço' in message_lower:
            suggestions.append("Analisar arquivos grandes")
            suggestions.append("Limpar arquivos temporários")
        
        # Code related
        if 'código' in message_lower or 'programar' in message_lower or 'python' in message_lower:
            suggestions.append("Abrir IDE integrado")
            suggestions.append("Ver templates de código")
        
        # Default suggestions
        if not suggestions:
            suggestions = [
                "Ver status do sistema",
                "Configurar automação",
                "Abrir assistente de código"
            ]
        
        return suggestions[:3]
    
    async def chat(self, session_id: str, message: str, system_context: Dict = None) -> Dict:
        """Process chat message and generate AI response"""
        # Get or create conversation history
        if session_id not in self.conversation_cache:
            self.conversation_cache[session_id] = []
        
        history = self.conversation_cache[session_id]
        
        # Build system message with context
        system_info = system_monitor.get_system_info()
        system_message = f"""Você é o ARAOS 2.0 ULTRA, um assistente de sistema operacional extremamente avançado e inteligente.
        
Suas capacidades incluem:
- Monitoramento de sistema em tempo real (CPU: {system_info['cpu']['usage']:.1f}%, Memória: {system_info['memory']['percent']:.1f}%, Disco: {system_info['disk']['percent']:.1f}%)
- Assistência em programação com IDE integrado
- Automação de tarefas e alertas inteligentes
- Análise preditiva de recursos
- Comandos por voz e texto

Diretrizes:
- Responda sempre em português brasileiro
- Seja prestativo, preciso e amigável
- Use informações do sistema quando relevante
- Sugira ações proativas quando detectar problemas
- Mantenha respostas concisas mas úteis

Status atual do sistema:
- CPU: {system_info['cpu']['usage']:.1f}% ({system_info['cpu']['cores']} cores, {system_info['cpu']['threads']} threads)
- Memória: {system_info['memory']['used']:.1f}GB / {system_info['memory']['total']:.1f}GB ({system_info['memory']['percent']:.1f}%)
- Disco: {system_info['disk']['used']:.1f}GB / {system_info['disk']['total']:.1f}GB ({system_info['disk']['percent']:.1f}%)
- Processos ativos: {system_info['processes']['total']}
- Uptime: {system_info['uptime']}"""

        # Build messages for API
        messages = [{"role": "system", "content": system_message}]
        
        # Add conversation history
        for msg in history[-self.max_context:]:
            messages.append({"role": msg['role'], "content": msg['content']})
        
        # Add current message
        messages.append({"role": "user", "content": message})
        
        try:
            # Call OpenAI API via Emergent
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
            # Fallback response
            ai_response = f"""Olá! Sou o ARAOS 2.0 ULTRA. 

Aqui está o status atual do seu sistema:
- CPU: {system_info['cpu']['usage']:.1f}%
- Memória: {system_info['memory']['percent']:.1f}%
- Disco: {system_info['disk']['percent']:.1f}%

Como posso ajudar você hoje?"""
            tokens_used = 0
        
        # Analyze sentiment
        sentiment = await self.analyze_sentiment(message)
        
        # Generate suggestions
        suggestions = await self.generate_suggestions(message, system_info)
        
        # Update history
        history.append({"role": "user", "content": message})
        history.append({"role": "assistant", "content": ai_response})
        
        # Trim history if too long
        if len(history) > self.max_context * 2:
            self.conversation_cache[session_id] = history[-self.max_context * 2:]
        
        # Save to database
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
                'api_request': '''import requests

response = requests.get("https://api.example.com/data")
if response.status_code == 200:
    data = response.json()
    print(data)
else:
    print(f"Error: {response.status_code}")''',
                'fastapi_endpoint': '''from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

class ItemCreate(BaseModel):
    name: str
    value: float

@router.post("/items")
async def create_item(item: ItemCreate):
    # Your logic here
    return {"id": 1, **item.model_dump()}'''
            },
            'javascript': {
                'hello_world': 'console.log("Hello, World!");',
                'function': '''function functionName(param1, param2) {
    const result = param1 + param2;
    return result;
}''',
                'class': '''class ClassName {
    constructor(param1) {
        this.param1 = param1;
    }
    
    methodName() {
        return this.param1;
    }
}''',
                'fetch_api': '''async function fetchData() {
    try {
        const response = await fetch("https://api.example.com/data");
        const data = await response.json();
        console.log(data);
    } catch (error) {
        console.error("Error:", error);
    }
}''',
                'react_component': '''import React, { useState, useEffect } from 'react';

const ComponentName = () => {
    const [data, setData] = useState(null);
    
    useEffect(() => {
        // Fetch data or side effects
    }, []);
    
    return (
        <div>
            <h1>Component Title</h1>
        </div>
    );
};

export default ComponentName;'''
            }
        }
    
    async def analyze_code(self, code: str, language: str, analysis_type: str) -> Dict:
        """Analyze code using AI"""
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
            
            # Extract issues (simple heuristic)
            issues = []
            lines = code.split('\n')
            for i, line in enumerate(lines, 1):
                if len(line) > 120:
                    issues.append({'line': i, 'type': 'warning', 'message': 'Linha muito longa (>120 caracteres)'})
                if '  ' in line and language == 'python':
                    pass  # Allow multiple spaces in Python
                if line.strip().startswith('#') and len(line.strip()) < 5:
                    issues.append({'line': i, 'type': 'info', 'message': 'Comentário muito curto'})
            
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
        """AI code assistance"""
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
        """Get code templates for a language"""
        return self.templates.get(language.lower(), {})

code_assistant = CodeAssistant()

# ===================== AUTOMATION ENGINE =====================

class AutomationEngine:
    def __init__(self):
        self.rules: List[AutomationRule] = []
        self.running = False
    
    async def load_rules(self):
        """Load rules from database"""
        try:
            rules = await db.automation_rules.find({}, {"_id": 0}).to_list(100)
            self.rules = [AutomationRule(**r) for r in rules]
        except Exception as e:
            logger.error(f"Failed to load rules: {e}")
    
    async def add_rule(self, rule: AutomationRuleCreate) -> AutomationRule:
        """Add a new automation rule"""
        new_rule = AutomationRule(**rule.model_dump())
        doc = new_rule.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.automation_rules.insert_one(doc)
        self.rules.append(new_rule)
        return new_rule
    
    async def delete_rule(self, rule_id: str) -> bool:
        """Delete an automation rule"""
        result = await db.automation_rules.delete_one({'id': rule_id})
        self.rules = [r for r in self.rules if r.id != rule_id]
        return result.deleted_count > 0
    
    async def check_rules(self, system_info: Dict) -> List[SystemAlert]:
        """Check all rules against current system state"""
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
                
                # Update rule
                rule.triggered_count += 1
                rule.last_triggered = datetime.now(timezone.utc)
                
                # Save alert
                alert_doc = alert.model_dump()
                alert_doc['timestamp'] = alert_doc['timestamp'].isoformat()
                await db.system_alerts.insert_one(alert_doc)
        
        return alerts

automation_engine = AutomationEngine()

# ===================== ROUTES =====================

@api_router.get("/")
async def root():
    return {"message": "ARAOS 2.0 ULTRA - Sistema Operacional com IA", "version": "2.0.0"}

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
    """Get current system information"""
    return system_monitor.get_system_info()

@api_router.get("/system/history")
async def get_system_history():
    """Get system metrics history"""
    return system_monitor.get_history()

@api_router.get("/system/prediction")
async def get_system_prediction():
    """Get predicted resource usage"""
    return system_monitor.predict_usage()

# Chat Routes
@api_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Send a message to AI assistant"""
    result = await ai_assistant.chat(
        session_id=request.session_id,
        message=request.message,
        system_context=request.system_context
    )
    return ChatResponse(**result)

@api_router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 50):
    """Get chat history for a session"""
    messages = await db.chat_messages.find(
        {'session_id': session_id}, 
        {"_id": 0}
    ).sort('timestamp', -1).limit(limit).to_list(limit)
    return list(reversed(messages))

@api_router.delete("/chat/history/{session_id}")
async def clear_chat_history(session_id: str):
    """Clear chat history for a session"""
    await db.chat_messages.delete_many({'session_id': session_id})
    if session_id in ai_assistant.conversation_cache:
        del ai_assistant.conversation_cache[session_id]
    return {"status": "cleared"}

# Code Assistant Routes
@api_router.post("/code/analyze")
async def analyze_code(request: CodeAnalyzeRequest):
    """Analyze code with AI"""
    return await code_assistant.analyze_code(
        code=request.code,
        language=request.language,
        analysis_type=request.analysis_type
    )

@api_router.post("/code/assist")
async def assist_code(request: AICodeAssistRequest):
    """Get AI code assistance"""
    return await code_assistant.assist_code(
        prompt=request.prompt,
        code_context=request.code_context,
        language=request.language
    )

@api_router.get("/code/templates/{language}")
async def get_code_templates(language: str):
    """Get code templates for a language"""
    return code_assistant.get_templates(language)

@api_router.post("/code/execute")
async def execute_code(request: CodeExecuteRequest):
    """Execute code (Python only for safety)"""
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

# Automation Routes
@api_router.get("/automation/rules")
async def get_automation_rules():
    """Get all automation rules"""
    rules = await db.automation_rules.find({}, {"_id": 0}).to_list(100)
    return rules

@api_router.post("/automation/rules")
async def create_automation_rule(rule: AutomationRuleCreate):
    """Create a new automation rule"""
    new_rule = await automation_engine.add_rule(rule)
    return new_rule

@api_router.delete("/automation/rules/{rule_id}")
async def delete_automation_rule(rule_id: str):
    """Delete an automation rule"""
    success = await automation_engine.delete_rule(rule_id)
    if not success:
        raise HTTPException(status_code=404, detail="Rule not found")
    return {"status": "deleted"}

@api_router.get("/automation/alerts")
async def get_alerts(limit: int = 50, unresolved_only: bool = False):
    """Get system alerts"""
    query = {}
    if unresolved_only:
        query['resolved'] = False
    alerts = await db.system_alerts.find(query, {"_id": 0}).sort('timestamp', -1).limit(limit).to_list(limit)
    return alerts

@api_router.put("/automation/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: str):
    """Mark an alert as resolved"""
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
    """Get user settings"""
    settings = await db.settings.find_one({}, {"_id": 0})
    if not settings:
        default = SettingsModel()
        await db.settings.insert_one(default.model_dump())
        return default
    return settings

@api_router.put("/settings")
async def update_settings(settings: SettingsModel):
    """Update user settings"""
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
    """Initialize on startup"""
    await automation_engine.load_rules()
    logger.info("ARAOS 2.0 ULTRA initialized successfully!")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
