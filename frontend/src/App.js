import React, { useState, useEffect, useCallback, useRef } from "react";
import "@/App.css";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import Editor from '@monaco-editor/react';
import toast, { Toaster } from 'react-hot-toast';
import { 
  Monitor, Cpu, HardDrive, Activity, MessageSquare, Code, Settings, 
  Zap, Send, Trash2, Play, Bug, Sparkles, Brain, Bot, Terminal,
  TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle, Info,
  Moon, Sun, Palette, Bell, ChevronRight, RefreshCw, Plus, X, Clock
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// ===================== STORE =====================
const useStore = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [systemInfo, setSystemInfo] = useState(null);
  const [systemHistory, setSystemHistory] = useState([]);
  const [predictions, setPredictions] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  const [settings, setSettings] = useState({
    theme: 'dark',
    primary_color: '#6a5af9',
    notifications_enabled: true
  });
  const [automationRules, setAutomationRules] = useState([]);
  const [alerts, setAlerts] = useState([]);
  
  return {
    activeTab, setActiveTab,
    systemInfo, setSystemInfo,
    systemHistory, setSystemHistory,
    predictions, setPredictions,
    chatMessages, setChatMessages,
    chatLoading, setChatLoading,
    sessionId,
    settings, setSettings,
    automationRules, setAutomationRules,
    alerts, setAlerts
  };
};

// ===================== COMPONENTS =====================

// Animated Number Component
const AnimatedNumber = ({ value, suffix = '', prefix = '', decimals = 1 }) => {
  const [displayValue, setDisplayValue] = useState(0);
  
  useEffect(() => {
    const duration = 500;
    const startValue = displayValue;
    const endValue = parseFloat(value) || 0;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (endValue - startValue) * eased;
      setDisplayValue(current);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    
    requestAnimationFrame(animate);
  }, [value]);
  
  return (
    <span className="font-bold">
      {prefix}{displayValue.toFixed(decimals)}{suffix}
    </span>
  );
};

// Status Badge
const StatusBadge = ({ status, children }) => {
  const colors = {
    success: 'bg-green-500/20 text-green-400 border-green-500/30',
    warning: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    critical: 'bg-red-500/20 text-red-400 border-red-500/30',
    info: 'bg-blue-500/20 text-blue-400 border-blue-500/30'
  };
  
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium border ${colors[status] || colors.info}`}>
      {children}
    </span>
  );
};

// Progress Ring
const ProgressRing = ({ value, size = 120, strokeWidth = 10, color = '#6a5af9' }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;
  
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="text-gray-700"
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className="transition-all duration-500 ease-out"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke={color}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center flex-col">
        <span className="text-2xl font-bold text-white">{value?.toFixed(1)}%</span>
      </div>
    </div>
  );
};

// Metric Card
const MetricCard = ({ title, value, icon: Icon, suffix = '%', color, trend, details }) => {
  const getTrendIcon = () => {
    if (trend === 'increasing') return <TrendingUp className="w-4 h-4 text-red-400" />;
    if (trend === 'decreasing') return <TrendingDown className="w-4 h-4 text-green-400" />;
    return <Minus className="w-4 h-4 text-gray-400" />;
  };
  
  const getStatusColor = (val) => {
    if (val > 90) return 'text-red-400';
    if (val > 70) return 'text-yellow-400';
    return 'text-green-400';
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6 rounded-2xl relative overflow-hidden group"
      data-testid={`metric-card-${title.toLowerCase()}`}
    >
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl" style={{ backgroundColor: `${color}20` }}>
            <Icon className="w-6 h-6" style={{ color }} />
          </div>
          <span className="text-gray-400 font-medium">{title}</span>
        </div>
        {trend && getTrendIcon()}
      </div>
      
      <div className={`text-4xl font-bold ${getStatusColor(value)} mb-2`}>
        <AnimatedNumber value={value} suffix={suffix} />
      </div>
      
      {details && (
        <p className="text-sm text-gray-500">{details}</p>
      )}
      
      <div className="mt-4 h-2 bg-gray-700 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(value, 100)}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
    </motion.div>
  );
};

// Navigation
const Navigation = ({ activeTab, setActiveTab }) => {
  const tabs = [
    { id: 'dashboard', icon: Monitor, label: 'Dashboard' },
    { id: 'chat', icon: MessageSquare, label: 'IA Chat' },
    { id: 'ide', icon: Code, label: 'IDE' },
    { id: 'automation', icon: Zap, label: 'Automação' },
    { id: 'settings', icon: Settings, label: 'Configurações' }
  ];
  
  return (
    <nav className="glass-card rounded-2xl p-2 mb-6" data-testid="navigation">
      <div className="flex gap-2 overflow-x-auto">
        {tabs.map((tab) => (
          <motion.button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-3 px-6 py-4 rounded-xl font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-500/30'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            data-testid={`nav-${tab.id}`}
          >
            <tab.icon className="w-5 h-5" />
            <span>{tab.label}</span>
          </motion.button>
        ))}
      </div>
    </nav>
  );
};

// Dashboard Component
const Dashboard = ({ systemInfo, systemHistory, predictions }) => {
  const formatHistory = () => {
    if (!systemHistory?.length) return [];
    return systemHistory.slice(-20).map((h, i) => ({
      time: i,
      cpu: h.cpu,
      memory: h.memory,
      disk: h.disk
    }));
  };
  
  const COLORS = ['#6a5af9', '#d66efd', '#4cc9f0', '#00ff88'];
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
      data-testid="dashboard"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400 bg-clip-text text-transparent">
            ARAOS 2.0 ULTRA
          </h1>
          <p className="text-gray-400 mt-1">Sistema Operacional com Inteligência Artificial</p>
        </div>
        <div className="flex items-center gap-4">
          <StatusBadge status="success">
            <Activity className="w-3 h-3 inline mr-1" />
            Online
          </StatusBadge>
          <span className="text-sm text-gray-400">
            <Clock className="w-4 h-4 inline mr-1" />
            Uptime: {systemInfo?.uptime || 'N/A'}
          </span>
        </div>
      </div>
      
      {/* Main Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="CPU"
          value={systemInfo?.cpu?.usage || 0}
          icon={Cpu}
          color="#6a5af9"
          trend={predictions?.cpu_trend}
          details={`${systemInfo?.cpu?.cores || 0} cores, ${systemInfo?.cpu?.threads || 0} threads`}
        />
        <MetricCard
          title="Memória"
          value={systemInfo?.memory?.percent || 0}
          icon={Activity}
          color="#d66efd"
          trend={predictions?.memory_trend}
          details={`${systemInfo?.memory?.used?.toFixed(1) || 0}GB / ${systemInfo?.memory?.total?.toFixed(1) || 0}GB`}
        />
        <MetricCard
          title="Disco"
          value={systemInfo?.disk?.percent || 0}
          icon={HardDrive}
          color="#4cc9f0"
          details={`${systemInfo?.disk?.used?.toFixed(1) || 0}GB / ${systemInfo?.disk?.total?.toFixed(1) || 0}GB`}
        />
        <MetricCard
          title="Processos"
          value={systemInfo?.processes?.total || 0}
          icon={Terminal}
          suffix=""
          color="#00ff88"
          details="Processos ativos"
        />
      </div>
      
      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real-time Chart */}
        <div className="lg:col-span-2 glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-purple-400" />
            Monitoramento em Tempo Real
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={formatHistory()}>
                <defs>
                  <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6a5af9" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6a5af9" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="memGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d66efd" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#d66efd" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="time" stroke="#666" />
                <YAxis stroke="#666" domain={[0, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1a1a2e', border: '1px solid #333', borderRadius: '8px' }}
                  labelStyle={{ color: '#888' }}
                />
                <Area type="monotone" dataKey="cpu" stroke="#6a5af9" fill="url(#cpuGradient)" name="CPU" />
                <Area type="monotone" dataKey="memory" stroke="#d66efd" fill="url(#memGradient)" name="Memória" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        {/* Predictions */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Brain className="w-5 h-5 text-cyan-400" />
            Previsões de IA
          </h3>
          <div className="space-y-6">
            <div className="flex items-center justify-center">
              <ProgressRing 
                value={predictions?.cpu_prediction || 0} 
                color="#6a5af9"
              />
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-white/5 rounded-lg">
                <span className="text-gray-400">CPU Prevista</span>
                <span className="text-white font-semibold">{predictions?.cpu_prediction?.toFixed(1) || 0}%</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-white/5 rounded-lg">
                <span className="text-gray-400">Memória Prevista</span>
                <span className="text-white font-semibold">{predictions?.memory_prediction?.toFixed(1) || 0}%</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-white/5 rounded-lg">
                <span className="text-gray-400">Tendência CPU</span>
                <StatusBadge status={predictions?.cpu_trend === 'increasing' ? 'warning' : 'success'}>
                  {predictions?.cpu_trend || 'stable'}
                </StatusBadge>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Top Processes */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Terminal className="w-5 h-5 text-green-400" />
          Top Processos
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-gray-400 text-sm">
                <th className="text-left py-3 px-4">PID</th>
                <th className="text-left py-3 px-4">Nome</th>
                <th className="text-right py-3 px-4">CPU %</th>
                <th className="text-right py-3 px-4">Memória %</th>
              </tr>
            </thead>
            <tbody>
              {systemInfo?.processes?.top?.slice(0, 5).map((proc, i) => (
                <motion.tr 
                  key={proc.pid}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="border-t border-white/5 hover:bg-white/5 transition-colors"
                >
                  <td className="py-3 px-4 font-mono text-gray-400">{proc.pid}</td>
                  <td className="py-3 px-4 text-white">{proc.name}</td>
                  <td className="py-3 px-4 text-right">
                    <span className={proc.cpu > 50 ? 'text-red-400' : proc.cpu > 20 ? 'text-yellow-400' : 'text-green-400'}>
                      {proc.cpu}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className={proc.memory > 50 ? 'text-red-400' : proc.memory > 20 ? 'text-yellow-400' : 'text-green-400'}>
                      {proc.memory}%
                    </span>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
};

// AI Chat Component
const AIChat = ({ messages, setMessages, loading, setLoading, sessionId }) => {
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const messagesEndRef = useRef(null);
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  
  useEffect(() => {
    scrollToBottom();
  }, [messages]);
  
  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    
    const userMessage = { role: 'user', content: input, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    
    try {
      const response = await axios.post(`${API}/chat`, {
        session_id: sessionId,
        message: input
      });
      
      const botMessage = {
        role: 'assistant',
        content: response.data.response,
        timestamp: new Date().toISOString(),
        sentiment: response.data.sentiment
      };
      
      setMessages(prev => [...prev, botMessage]);
      setSuggestions(response.data.suggestions || []);
      
    } catch (error) {
      console.error('Chat error:', error);
      toast.error('Erro ao enviar mensagem');
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Desculpe, ocorreu um erro. Por favor, tente novamente.',
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setLoading(false);
    }
  };
  
  const clearHistory = async () => {
    try {
      await axios.delete(`${API}/chat/history/${sessionId}`);
      setMessages([]);
      setSuggestions([]);
      toast.success('Histórico limpo');
    } catch (error) {
      toast.error('Erro ao limpar histórico');
    }
  };
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="h-[calc(100vh-200px)] flex flex-col"
      data-testid="chat-container"
    >
      {/* Header */}
      <div className="glass-card rounded-2xl p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">ARAOS AI Assistant</h2>
            <p className="text-sm text-gray-400">Assistente inteligente com GPT-4o</p>
          </div>
        </div>
        <button
          onClick={clearHistory}
          className="p-2 rounded-lg hover:bg-white/10 transition-colors text-gray-400 hover:text-red-400"
          data-testid="clear-chat"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
      
      {/* Messages */}
      <div className="flex-1 glass-card rounded-2xl p-4 overflow-y-auto mb-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="p-6 rounded-full bg-gradient-to-r from-purple-600/20 to-pink-600/20 mb-4">
              <Sparkles className="w-12 h-12 text-purple-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Olá! Sou o ARAOS</h3>
            <p className="text-gray-400 max-w-md">
              Seu assistente de sistema com IA. Posso ajudar com monitoramento, 
              programação, automação e muito mais!
            </p>
          </div>
        )}
        
        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[80%] p-4 rounded-2xl ${
              msg.role === 'user'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                : 'glass-card text-gray-200'
            }`}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2">
                  <Bot className="w-4 h-4 text-purple-400" />
                  <span className="text-sm font-medium text-purple-400">ARAOS</span>
                  {msg.sentiment && (
                    <StatusBadge status={msg.sentiment === 'positive' ? 'success' : msg.sentiment === 'negative' ? 'warning' : 'info'}>
                      {msg.sentiment}
                    </StatusBadge>
                  )}
                </div>
              )}
              <p className="whitespace-pre-wrap">{msg.content}</p>
              <span className="text-xs opacity-50 mt-2 block">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </motion.div>
        ))}
        
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="glass-card p-4 rounded-2xl">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
              </div>
            </div>
          </motion.div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="flex gap-2 mb-4 flex-wrap">
          {suggestions.map((sug, i) => (
            <button
              key={i}
              onClick={() => setInput(sug)}
              className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-300 text-sm transition-colors"
            >
              {sug}
            </button>
          ))}
        </div>
      )}
      
      {/* Input */}
      <div className="glass-card rounded-2xl p-4 flex gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Digite sua mensagem..."
          className="flex-1 bg-white/5 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-purple-500 transition-all"
          data-testid="chat-input"
        />
        <motion.button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          className="p-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white disabled:opacity-50 transition-opacity"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          data-testid="send-message"
        >
          <Send className="w-5 h-5" />
        </motion.button>
      </div>
    </motion.div>
  );
};

// IDE Component
const IDEComponent = () => {
  const [code, setCode] = useState(`# ARAOS 2.0 ULTRA - IDE Inteligente
# Escreva seu código Python aqui

def fibonacci(n):
    """Calcula a sequência de Fibonacci"""
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

# Exemplo
for i in range(10):
    print(f"Fibonacci({i}) = {fibonacci(i)}")
`);
  const [language, setLanguage] = useState('python');
  const [output, setOutput] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [loading, setLoading] = useState(false);
  
  const executeCode = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/code/execute`, {
        code,
        language
      });
      setOutput(response.data.output || 'Execução concluída sem saída');
      if (response.data.success) {
        toast.success('Código executado com sucesso!');
      } else {
        toast.error('Erro na execução');
      }
    } catch (error) {
      setOutput(`Erro: ${error.message}`);
      toast.error('Erro ao executar código');
    } finally {
      setLoading(false);
    }
  };
  
  const analyzeCode = async (type = 'general') => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/code/analyze`, {
        code,
        language,
        analysis_type: type
      });
      setAnalysis(response.data);
      toast.success('Análise concluída!');
    } catch (error) {
      toast.error('Erro na análise');
    } finally {
      setLoading(false);
    }
  };
  
  const askAI = async () => {
    if (!aiPrompt.trim()) return;
    setLoading(true);
    try {
      const response = await axios.post(`${API}/code/assist`, {
        prompt: aiPrompt,
        code_context: code,
        language
      });
      setAiResponse(response.data.response);
      toast.success('Resposta da IA recebida!');
    } catch (error) {
      toast.error('Erro ao consultar IA');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[calc(100vh-200px)]"
      data-testid="ide-container"
    >
      {/* Editor Panel */}
      <div className="glass-card rounded-2xl p-4 flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-white/10 rounded-lg px-3 py-2 text-white outline-none"
            data-testid="language-select"
          >
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
            <option value="html">HTML</option>
            <option value="css">CSS</option>
          </select>
          
          <button
            onClick={executeCode}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-500 text-white transition-colors disabled:opacity-50"
            data-testid="run-code"
          >
            <Play className="w-4 h-4" />
            Executar
          </button>
          
          <button
            onClick={() => analyzeCode('general')}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition-colors disabled:opacity-50"
            data-testid="analyze-code"
          >
            <Bug className="w-4 h-4" />
            Analisar
          </button>
          
          <button
            onClick={() => analyzeCode('security')}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-yellow-600 hover:bg-yellow-500 text-white transition-colors disabled:opacity-50"
          >
            <AlertTriangle className="w-4 h-4" />
            Segurança
          </button>
        </div>
        
        {/* Monaco Editor */}
        <div className="flex-1 rounded-xl overflow-hidden border border-white/10">
          <Editor
            height="100%"
            language={language}
            value={code}
            onChange={(value) => setCode(value || '')}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true,
              padding: { top: 16, bottom: 16 }
            }}
          />
        </div>
        
        {/* Output */}
        <div className="mt-4 p-4 bg-black/50 rounded-xl font-mono text-sm max-h-40 overflow-y-auto">
          <div className="flex items-center gap-2 mb-2 text-gray-400">
            <Terminal className="w-4 h-4" />
            Output
          </div>
          <pre className="text-green-400 whitespace-pre-wrap">{output || '> Aguardando execução...'}</pre>
        </div>
      </div>
      
      {/* AI Assistant Panel */}
      <div className="glass-card rounded-2xl p-4 flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <h3 className="text-lg font-semibold text-white">Assistente de Código IA</h3>
        </div>
        
        {/* AI Prompt */}
        <div className="mb-4">
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Pergunte algo sobre o código ou peça ajuda..."
            className="w-full bg-white/5 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-purple-500 resize-none h-24"
            data-testid="ai-prompt"
          />
          <button
            onClick={askAI}
            disabled={loading || !aiPrompt.trim()}
            className="mt-2 flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white transition-opacity disabled:opacity-50"
            data-testid="ask-ai"
          >
            <Sparkles className="w-4 h-4" />
            Perguntar à IA
          </button>
        </div>
        
        {/* AI Response */}
        {aiResponse && (
          <div className="mb-4 p-4 bg-purple-500/10 rounded-xl border border-purple-500/30">
            <h4 className="text-purple-400 font-medium mb-2 flex items-center gap-2">
              <Bot className="w-4 h-4" />
              Resposta da IA
            </h4>
            <p className="text-gray-300 whitespace-pre-wrap text-sm">{aiResponse}</p>
          </div>
        )}
        
        {/* Analysis Results */}
        {analysis && (
          <div className="flex-1 overflow-y-auto">
            <h4 className="text-white font-medium mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-400" />
              Análise do Código
            </h4>
            
            {/* Metrics */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="p-3 bg-white/5 rounded-lg text-center">
                <div className="text-2xl font-bold text-purple-400">{analysis.metrics?.lines || 0}</div>
                <div className="text-xs text-gray-400">Linhas</div>
              </div>
              <div className="p-3 bg-white/5 rounded-lg text-center">
                <div className="text-2xl font-bold text-pink-400">{analysis.metrics?.characters || 0}</div>
                <div className="text-xs text-gray-400">Caracteres</div>
              </div>
              <div className="p-3 bg-white/5 rounded-lg text-center">
                <div className="text-sm font-bold text-cyan-400 capitalize">{analysis.metrics?.complexity || 'N/A'}</div>
                <div className="text-xs text-gray-400">Complexidade</div>
              </div>
            </div>
            
            {/* Analysis Text */}
            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-gray-300 text-sm whitespace-pre-wrap">{analysis.analysis}</p>
            </div>
            
            {/* Issues */}
            {analysis.issues?.length > 0 && (
              <div className="mt-4 space-y-2">
                <h5 className="text-gray-400 text-sm font-medium">Problemas Encontrados</h5>
                {analysis.issues.map((issue, i) => (
                  <div key={i} className={`p-3 rounded-lg flex items-center gap-3 ${
                    issue.type === 'error' ? 'bg-red-500/10 border border-red-500/30' :
                    issue.type === 'warning' ? 'bg-yellow-500/10 border border-yellow-500/30' :
                    'bg-blue-500/10 border border-blue-500/30'
                  }`}>
                    {issue.type === 'error' ? <AlertTriangle className="w-4 h-4 text-red-400" /> :
                     issue.type === 'warning' ? <AlertTriangle className="w-4 h-4 text-yellow-400" /> :
                     <Info className="w-4 h-4 text-blue-400" />}
                    <span className="text-sm text-gray-300">
                      Linha {issue.line}: {issue.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Automation Component
const AutomationComponent = ({ rules, setRules, alerts, setAlerts }) => {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    condition_type: 'cpu_usage',
    condition_value: 80,
    action_type: 'notify'
  });
  
  const loadRules = async () => {
    try {
      const response = await axios.get(`${API}/automation/rules`);
      setRules(response.data);
    } catch (error) {
      console.error('Error loading rules:', error);
    }
  };
  
  const loadAlerts = async () => {
    try {
      const response = await axios.get(`${API}/automation/alerts`);
      setAlerts(response.data);
    } catch (error) {
      console.error('Error loading alerts:', error);
    }
  };
  
  useEffect(() => {
    loadRules();
    loadAlerts();
  }, []);
  
  const createRule = async () => {
    try {
      await axios.post(`${API}/automation/rules`, formData);
      toast.success('Regra criada com sucesso!');
      loadRules();
      setShowForm(false);
      setFormData({ name: '', condition_type: 'cpu_usage', condition_value: 80, action_type: 'notify' });
    } catch (error) {
      toast.error('Erro ao criar regra');
    }
  };
  
  const deleteRule = async (ruleId) => {
    try {
      await axios.delete(`${API}/automation/rules/${ruleId}`);
      toast.success('Regra excluída');
      loadRules();
    } catch (error) {
      toast.error('Erro ao excluir regra');
    }
  };
  
  const resolveAlert = async (alertId) => {
    try {
      await axios.put(`${API}/automation/alerts/${alertId}/resolve`);
      toast.success('Alerta resolvido');
      loadAlerts();
    } catch (error) {
      toast.error('Erro ao resolver alerta');
    }
  };
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
      data-testid="automation-container"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Zap className="w-7 h-7 text-yellow-400" />
            Centro de Automação
          </h1>
          <p className="text-gray-400 mt-1">Configure regras inteligentes para automatizar ações do sistema</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white"
          data-testid="add-rule"
        >
          {showForm ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          {showForm ? 'Cancelar' : 'Nova Regra'}
        </button>
      </div>
      
      {/* New Rule Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="glass-card rounded-2xl p-6"
          >
            <h3 className="text-lg font-semibold text-white mb-4">Criar Nova Regra</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 text-sm mb-2">Nome da Regra</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="Ex: Alerta de CPU Alta"
                  className="w-full bg-white/5 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-purple-500"
                  data-testid="rule-name"
                />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-2">Condição</label>
                <select
                  value={formData.condition_type}
                  onChange={(e) => setFormData({...formData, condition_type: e.target.value})}
                  className="w-full bg-white/10 rounded-lg px-4 py-3 text-white outline-none"
                  data-testid="condition-type"
                >
                  <option value="cpu_usage">CPU acima de</option>
                  <option value="memory_usage">Memória acima de</option>
                  <option value="disk_usage">Disco acima de</option>
                  <option value="process_count">Processos acima de</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-2">Valor (%)</label>
                <input
                  type="number"
                  value={formData.condition_value}
                  onChange={(e) => setFormData({...formData, condition_value: parseFloat(e.target.value)})}
                  min="0"
                  max="100"
                  className="w-full bg-white/5 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-purple-500"
                  data-testid="condition-value"
                />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-2">Ação</label>
                <select
                  value={formData.action_type}
                  onChange={(e) => setFormData({...formData, action_type: e.target.value})}
                  className="w-full bg-white/10 rounded-lg px-4 py-3 text-white outline-none"
                  data-testid="action-type"
                >
                  <option value="notify">Enviar Notificação</option>
                  <option value="clean_temp">Limpar Arquivos Temporários</option>
                  <option value="kill_process">Encerrar Processo</option>
                </select>
              </div>
            </div>
            <button
              onClick={createRule}
              disabled={!formData.name}
              className="mt-4 px-6 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white transition-colors disabled:opacity-50"
              data-testid="save-rule"
            >
              Criar Regra
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rules List */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Zap className="w-5 h-5 text-yellow-400" />
            Regras Ativas ({rules.length})
          </h3>
          
          {rules.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Zap className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Nenhuma regra configurada</p>
              <p className="text-sm">Crie sua primeira regra de automação</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rules.map((rule, i) => (
                <motion.div
                  key={rule.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="p-4 bg-white/5 rounded-xl flex items-center justify-between group hover:bg-white/10 transition-colors"
                >
                  <div className="flex-1">
                    <h4 className="text-white font-medium">{rule.name}</h4>
                    <p className="text-sm text-gray-400">
                      {rule.condition_type.replace('_', ' ')} &gt; {rule.condition_value}% → {rule.action_type}
                    </p>
                    {rule.triggered_count > 0 && (
                      <p className="text-xs text-purple-400 mt-1">
                        Ativada {rule.triggered_count}x
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400 transition-all"
                    data-testid={`delete-rule-${rule.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </motion.div>
              ))}
            </div>
          )}
        </div>
        
        {/* Alerts List */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Bell className="w-5 h-5 text-red-400" />
            Alertas Recentes ({alerts.filter(a => !a.resolved).length})
          </h3>
          
          {alerts.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-50 text-green-400" />
              <p>Nenhum alerta</p>
              <p className="text-sm">Sistema funcionando normalmente</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {alerts.map((alert, i) => (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className={`p-4 rounded-xl border ${
                    alert.resolved 
                      ? 'bg-gray-500/10 border-gray-500/30 opacity-50' 
                      : alert.type === 'critical' 
                        ? 'bg-red-500/10 border-red-500/30' 
                        : 'bg-yellow-500/10 border-yellow-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      {alert.type === 'critical' ? (
                        <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5" />
                      ) : (
                        <Info className="w-5 h-5 text-yellow-400 mt-0.5" />
                      )}
                      <div>
                        <h4 className="text-white font-medium">{alert.title}</h4>
                        <p className="text-sm text-gray-400">{alert.message}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(alert.timestamp).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {!alert.resolved && (
                      <button
                        onClick={() => resolveAlert(alert.id)}
                        className="p-2 rounded-lg hover:bg-green-500/20 text-green-400 transition-colors"
                        data-testid={`resolve-alert-${alert.id}`}
                      >
                        <CheckCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// Settings Component
const SettingsComponent = ({ settings, setSettings }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  
  const saveSettings = async () => {
    try {
      await axios.put(`${API}/settings`, localSettings);
      setSettings(localSettings);
      toast.success('Configurações salvas!');
    } catch (error) {
      toast.error('Erro ao salvar configurações');
    }
  };
  
  const themes = [
    { id: 'dark', name: 'Escuro', icon: Moon },
    { id: 'light', name: 'Claro', icon: Sun }
  ];
  
  const colors = [
    { id: '#6a5af9', name: 'Roxo' },
    { id: '#d66efd', name: 'Rosa' },
    { id: '#4cc9f0', name: 'Ciano' },
    { id: '#00ff88', name: 'Verde' },
    { id: '#ff6b6b', name: 'Vermelho' },
    { id: '#ffd93d', name: 'Amarelo' }
  ];
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
      data-testid="settings-container"
    >
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Settings className="w-7 h-7 text-gray-400" />
          Configurações
        </h1>
        <p className="text-gray-400 mt-1">Personalize sua experiência com ARAOS</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appearance */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Palette className="w-5 h-5 text-purple-400" />
            Aparência
          </h3>
          
          <div className="space-y-6">
            {/* Theme */}
            <div>
              <label className="block text-gray-400 text-sm mb-3">Tema</label>
              <div className="flex gap-3">
                {themes.map((theme) => (
                  <button
                    key={theme.id}
                    onClick={() => setLocalSettings({...localSettings, theme: theme.id})}
                    className={`flex items-center gap-2 px-4 py-3 rounded-xl transition-all ${
                      localSettings.theme === theme.id
                        ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                        : 'bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    <theme.icon className="w-5 h-5" />
                    {theme.name}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Primary Color */}
            <div>
              <label className="block text-gray-400 text-sm mb-3">Cor Principal</label>
              <div className="flex gap-3 flex-wrap">
                {colors.map((color) => (
                  <button
                    key={color.id}
                    onClick={() => setLocalSettings({...localSettings, primary_color: color.id})}
                    className={`w-12 h-12 rounded-xl transition-all ${
                      localSettings.primary_color === color.id
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-gray-900 scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: color.id }}
                    title={color.name}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
        
        {/* Notifications */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Bell className="w-5 h-5 text-yellow-400" />
            Notificações
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl">
              <div>
                <p className="text-white font-medium">Notificações do Sistema</p>
                <p className="text-sm text-gray-400">Receber alertas de automação</p>
              </div>
              <button
                onClick={() => setLocalSettings({
                  ...localSettings, 
                  notifications_enabled: !localSettings.notifications_enabled
                })}
                className={`w-14 h-8 rounded-full transition-colors relative ${
                  localSettings.notifications_enabled ? 'bg-green-500' : 'bg-gray-600'
                }`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-transform ${
                  localSettings.notifications_enabled ? 'translate-x-7' : 'translate-x-1'
                }`} />
              </button>
            </div>
          </div>
        </div>
        
        {/* AI Settings */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Brain className="w-5 h-5 text-cyan-400" />
            Configurações de IA
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-gray-400 text-sm mb-2">Modelo de IA</label>
              <select
                value={localSettings.ai_model || 'gpt-4o-mini'}
                onChange={(e) => setLocalSettings({...localSettings, ai_model: e.target.value})}
                className="w-full bg-white/10 rounded-lg px-4 py-3 text-white outline-none"
              >
                <option value="gpt-4o-mini">GPT-4o Mini (Rápido)</option>
                <option value="gpt-4o">GPT-4o (Avançado)</option>
              </select>
            </div>
            
            <div>
              <label className="block text-gray-400 text-sm mb-2">Idioma</label>
              <select
                value={localSettings.language || 'portuguese'}
                onChange={(e) => setLocalSettings({...localSettings, language: e.target.value})}
                className="w-full bg-white/10 rounded-lg px-4 py-3 text-white outline-none"
              >
                <option value="portuguese">Português</option>
                <option value="english">English</option>
                <option value="spanish">Español</option>
              </select>
            </div>
          </div>
        </div>
        
        {/* About */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-400" />
            Sobre
          </h3>
          
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-white/10">
              <span className="text-gray-400">Versão</span>
              <span className="text-white font-medium">2.0.0 ULTRA</span>
            </div>
            <div className="flex justify-between py-2 border-b border-white/10">
              <span className="text-gray-400">Motor de IA</span>
              <span className="text-white font-medium">GPT-4o via Emergent</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Desenvolvido com</span>
              <span className="text-white font-medium">React + FastAPI</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Save Button */}
      <div className="flex justify-center">
        <button
          onClick={saveSettings}
          className="px-8 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-medium hover:shadow-lg hover:shadow-purple-500/30 transition-all"
          data-testid="save-settings"
        >
          Salvar Configurações
        </button>
      </div>
    </motion.div>
  );
};

// ===================== MAIN APP =====================

function App() {
  const store = useStore();
  
  // Fetch system info periodically
  useEffect(() => {
    const fetchSystemInfo = async () => {
      try {
        const [infoRes, historyRes, predRes] = await Promise.all([
          axios.get(`${API}/system/info`),
          axios.get(`${API}/system/history`),
          axios.get(`${API}/system/prediction`)
        ]);
        store.setSystemInfo(infoRes.data);
        store.setSystemHistory(historyRes.data);
        store.setPredictions(predRes.data);
      } catch (error) {
        console.error('Error fetching system info:', error);
      }
    };
    
    fetchSystemInfo();
    const interval = setInterval(fetchSystemInfo, 3000);
    return () => clearInterval(interval);
  }, []);
  
  // Load settings
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await axios.get(`${API}/settings`);
        store.setSettings(response.data);
      } catch (error) {
        console.error('Error loading settings:', error);
      }
    };
    loadSettings();
  }, []);
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 text-white">
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a1a2e',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)'
          }
        }}
      />
      
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-purple-600/10 to-transparent rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-pink-600/10 to-transparent rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>
      
      {/* Main Content */}
      <div className="relative z-10 container mx-auto px-4 py-6 max-w-7xl">
        {/* Navigation */}
        <Navigation activeTab={store.activeTab} setActiveTab={store.setActiveTab} />
        
        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {store.activeTab === 'dashboard' && (
            <Dashboard 
              systemInfo={store.systemInfo}
              systemHistory={store.systemHistory}
              predictions={store.predictions}
            />
          )}
          
          {store.activeTab === 'chat' && (
            <AIChat
              messages={store.chatMessages}
              setMessages={store.setChatMessages}
              loading={store.chatLoading}
              setLoading={store.setChatLoading}
              sessionId={store.sessionId}
            />
          )}
          
          {store.activeTab === 'ide' && (
            <IDEComponent />
          )}
          
          {store.activeTab === 'automation' && (
            <AutomationComponent
              rules={store.automationRules}
              setRules={store.setAutomationRules}
              alerts={store.alerts}
              setAlerts={store.setAlerts}
            />
          )}
          
          {store.activeTab === 'settings' && (
            <SettingsComponent
              settings={store.settings}
              setSettings={store.setSettings}
            />
          )}
        </AnimatePresence>
      </div>
      
      {/* Status Bar */}
      <div className="fixed bottom-0 left-0 right-0 glass-card border-t border-white/10 px-6 py-3 flex items-center justify-between text-sm z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-gray-400">Sistema Online</span>
          </div>
          <span className="text-gray-500">|</span>
          <span className="text-gray-400">
            CPU: <span className="text-purple-400 font-medium">{store.systemInfo?.cpu?.usage?.toFixed(1) || 0}%</span>
          </span>
          <span className="text-gray-400">
            RAM: <span className="text-pink-400 font-medium">{store.systemInfo?.memory?.percent?.toFixed(1) || 0}%</span>
          </span>
        </div>
        <div className="text-gray-500">
          ARAOS 2.0 ULTRA • Powered by AI
        </div>
      </div>
    </div>
  );
}

export default App;
