import React, { useState, useEffect, useCallback, useRef } from "react";
import "@/App.css";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import Editor from '@monaco-editor/react';
import toast, { Toaster } from 'react-hot-toast';
import { 
  Monitor, Cpu, HardDrive, Activity, MessageSquare, Code, Settings, 
  Zap, Send, Trash2, Play, Bug, Sparkles, Brain, Bot, Terminal,
  TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle, Info,
  Moon, Sun, Palette, Bell, ChevronRight, RefreshCw, Plus, X, Clock,
  Search, Globe, Server, Shield, Download, Eye, Radar, Target, Crosshair,
  Radio, Wifi, Database, Lock, MapPin, FileJson, Copy
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// ===================== RADAR COMPONENT =====================
const MilitaryRadar = ({ targets = [], scanning = false }) => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const angleRef = useRef(0);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 20;
    
    const drawRadar = () => {
      // Clear canvas
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw grid circles
      ctx.strokeStyle = '#003300';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, (radius / 4) * i, 0, Math.PI * 2);
        ctx.stroke();
      }
      
      // Draw cross lines
      ctx.beginPath();
      ctx.moveTo(centerX - radius, centerY);
      ctx.lineTo(centerX + radius, centerY);
      ctx.moveTo(centerX, centerY - radius);
      ctx.lineTo(centerX, centerY + radius);
      ctx.stroke();
      
      // Draw diagonal lines
      ctx.beginPath();
      const diagOffset = radius * Math.cos(Math.PI / 4);
      ctx.moveTo(centerX - diagOffset, centerY - diagOffset);
      ctx.lineTo(centerX + diagOffset, centerY + diagOffset);
      ctx.moveTo(centerX + diagOffset, centerY - diagOffset);
      ctx.lineTo(centerX - diagOffset, centerY + diagOffset);
      ctx.stroke();
      
      // Draw sweep line with glow
      if (scanning) {
        const sweepAngle = angleRef.current;
        
        // Sweep trail (fade effect)
        for (let i = 0; i < 30; i++) {
          const trailAngle = sweepAngle - (i * 0.02);
          const alpha = (30 - i) / 30 * 0.3;
          ctx.beginPath();
          ctx.moveTo(centerX, centerY);
          ctx.lineTo(
            centerX + Math.cos(trailAngle) * radius,
            centerY + Math.sin(trailAngle) * radius
          );
          ctx.strokeStyle = `rgba(0, 255, 0, ${alpha})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        
        // Main sweep line
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(
          centerX + Math.cos(sweepAngle) * radius,
          centerY + Math.sin(sweepAngle) * radius
        );
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 20;
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        angleRef.current += 0.03;
      }
      
      // Draw targets (blips)
      targets.forEach((target, index) => {
        const targetAngle = (index / targets.length) * Math.PI * 2 + angleRef.current * 0.1;
        const targetRadius = (0.3 + Math.random() * 0.6) * radius;
        const x = centerX + Math.cos(targetAngle) * targetRadius;
        const y = centerY + Math.sin(targetAngle) * targetRadius;
        
        // Blip glow
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
        ctx.fill();
        
        // Blip center
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#00ff00';
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      });
      
      // Draw center dot
      ctx.beginPath();
      ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#00ff00';
      ctx.fill();
      
      // Draw outer ring
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      // Draw range markers
      ctx.fillStyle = '#00ff00';
      ctx.font = '10px monospace';
      ctx.fillText('100km', centerX + 5, centerY - radius + 15);
      ctx.fillText('75km', centerX + 5, centerY - radius * 0.75 + 10);
      ctx.fillText('50km', centerX + 5, centerY - radius * 0.5 + 10);
      ctx.fillText('25km', centerX + 5, centerY - radius * 0.25 + 10);
      
      animationRef.current = requestAnimationFrame(drawRadar);
    };
    
    drawRadar();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [targets, scanning]);
  
  return (
    <div className="relative">
      <canvas 
        ref={canvasRef} 
        width={400} 
        height={400}
        className="rounded-full border-2 border-green-500/30"
        style={{ filter: 'drop-shadow(0 0 20px rgba(0, 255, 0, 0.3))' }}
      />
      {scanning && (
        <div className="absolute top-2 left-2 flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-green-500 text-xs font-mono">SCANNING</span>
        </div>
      )}
    </div>
  );
};

// ===================== ANIMATED NUMBER =====================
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

// ===================== STATUS BADGE =====================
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

// ===================== PROGRESS RING =====================
const ProgressRing = ({ value, size = 120, strokeWidth = 10, color = '#00ff00' }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;
  
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="text-gray-900"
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
        <span className="text-2xl font-bold" style={{ color }}>{value?.toFixed(1)}%</span>
      </div>
    </div>
  );
};

// ===================== METRIC CARD =====================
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
      className="card-dark p-6 rounded-2xl relative overflow-hidden group"
      data-testid={`metric-card-${title.toLowerCase()}`}
    >
      <div className="absolute top-0 left-0 right-0 h-1 opacity-0 group-hover:opacity-100 transition-opacity" 
           style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />
      
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl" style={{ backgroundColor: `${color}15` }}>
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
      
      <div className="mt-4 h-2 bg-gray-900 rounded-full overflow-hidden">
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

// ===================== NAVIGATION =====================
const Navigation = ({ activeTab, setActiveTab, primaryColor }) => {
  const tabs = [
    { id: 'dashboard', icon: Monitor, label: 'Dashboard' },
    { id: 'f22', icon: Radar, label: 'F22' },
    { id: 'chat', icon: MessageSquare, label: 'IA Chat' },
    { id: 'ide', icon: Code, label: 'IDE' },
    { id: 'automation', icon: Zap, label: 'Automação' },
    { id: 'settings', icon: Settings, label: 'Config' }
  ];
  
  return (
    <nav className="card-dark rounded-2xl p-2 mb-6" data-testid="navigation">
      <div className="flex gap-2 overflow-x-auto">
        {tabs.map((tab) => (
          <motion.button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-3 px-5 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'text-black shadow-lg'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
            style={activeTab === tab.id ? { 
              backgroundColor: primaryColor,
              boxShadow: `0 0 20px ${primaryColor}50`
            } : {}}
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

// ===================== DASHBOARD =====================
const Dashboard = ({ systemInfo, systemHistory, predictions, primaryColor }) => {
  const formatHistory = () => {
    if (!systemHistory?.length) return [];
    return systemHistory.slice(-20).map((h, i) => ({
      time: i,
      cpu: h.cpu,
      memory: h.memory,
      disk: h.disk
    }));
  };
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
      data-testid="dashboard"
    >
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: primaryColor }}>
            ARAOS 12
          </h1>
          <p className="text-gray-500 mt-1">Sistema de Inteligência Artificial</p>
        </div>
        <div className="flex items-center gap-4">
          <StatusBadge status="success">
            <Activity className="w-3 h-3 inline mr-1" />
            Online
          </StatusBadge>
          <span className="text-sm text-gray-500">
            <Clock className="w-4 h-4 inline mr-1" />
            {systemInfo?.uptime || 'N/A'}
          </span>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="CPU"
          value={systemInfo?.cpu?.usage || 0}
          icon={Cpu}
          color={primaryColor}
          trend={predictions?.cpu_trend}
          details={`${systemInfo?.cpu?.cores || 0} cores, ${systemInfo?.cpu?.threads || 0} threads`}
        />
        <MetricCard
          title="Memória"
          value={systemInfo?.memory?.percent || 0}
          icon={Activity}
          color="#00ff88"
          trend={predictions?.memory_trend}
          details={`${systemInfo?.memory?.used?.toFixed(1) || 0}GB / ${systemInfo?.memory?.total?.toFixed(1) || 0}GB`}
        />
        <MetricCard
          title="Disco"
          value={systemInfo?.disk?.percent || 0}
          icon={HardDrive}
          color="#00ccff"
          details={`${systemInfo?.disk?.used?.toFixed(1) || 0}GB / ${systemInfo?.disk?.total?.toFixed(1) || 0}GB`}
        />
        <MetricCard
          title="Processos"
          value={systemInfo?.processes?.total || 0}
          icon={Terminal}
          suffix=""
          color="#ffcc00"
          details="Processos ativos"
        />
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" style={{ color: primaryColor }} />
            Monitoramento em Tempo Real
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={formatHistory()}>
                <defs>
                  <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryColor} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={primaryColor} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                <XAxis dataKey="time" stroke="#333" />
                <YAxis stroke="#333" domain={[0, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #222', borderRadius: '8px' }}
                />
                <Area type="monotone" dataKey="cpu" stroke={primaryColor} fill="url(#cpuGrad)" name="CPU" />
                <Area type="monotone" dataKey="memory" stroke="#00ff88" fill="transparent" name="Memória" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Brain className="w-5 h-5" style={{ color: primaryColor }} />
            Previsões IA
          </h3>
          <div className="flex justify-center mb-4">
            <ProgressRing value={predictions?.cpu_prediction || 0} color={primaryColor} />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center p-3 bg-black/50 rounded-lg">
              <span className="text-gray-400">CPU Prevista</span>
              <span style={{ color: primaryColor }} className="font-semibold">
                {predictions?.cpu_prediction?.toFixed(1) || 0}%
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-black/50 rounded-lg">
              <span className="text-gray-400">Memória Prevista</span>
              <span className="text-green-400 font-semibold">
                {predictions?.memory_prediction?.toFixed(1) || 0}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ===================== F22 COMPONENT =====================
const F22Component = ({ primaryColor }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedResult, setSelectedResult] = useState(null);
  const [stats, setStats] = useState(null);
  
  useEffect(() => {
    loadTemplates();
    loadHistory();
  }, []);
  
  const loadTemplates = async () => {
    try {
      const response = await axios.get(`${API}/f22/templates`);
      setTemplates(response.data);
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  };
  
  const loadHistory = async () => {
    try {
      const response = await axios.get(`${API}/f22/history`);
      setHistory(response.data);
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };
  
  const executeSearch = async () => {
    if (!query.trim()) {
      toast.error('Digite uma query de busca');
      return;
    }
    
    setLoading(true);
    setResults([]);
    
    try {
      const response = await axios.post(`${API}/f22/search`, {
        query: query,
        size: 100
      });
      
      if (response.data.error) {
        toast.error(response.data.error);
      } else {
        setResults(response.data.results || []);
        setTotal(response.data.total || 0);
        toast.success(`Encontrados ${response.data.total || 0} resultados`);
        loadHistory();
      }
    } catch (error) {
      toast.error('Erro na busca');
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copiado!');
  };
  
  const exportResults = () => {
    const dataStr = JSON.stringify(results, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fofa_scan_${Date.now()}.json`;
    link.click();
    toast.success('Exportado com sucesso!');
  };
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
      data-testid="f22-container"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30">
            <Radar className="w-8 h-8 text-green-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-green-500 font-mono">F22 RECONNAISSANCE</h1>
            <p className="text-gray-500 text-sm">Sistema de Mapeamento de Infraestrutura • FOFA Integration</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-green-500 text-sm font-mono">SYSTEM ACTIVE</span>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Radar Panel */}
        <div className="card-dark rounded-2xl p-6 flex flex-col items-center border border-green-500/20">
          <h3 className="text-green-500 font-mono text-sm mb-4 flex items-center gap-2">
            <Radio className="w-4 h-4" />
            TACTICAL RADAR
          </h3>
          <MilitaryRadar targets={results.slice(0, 20)} scanning={loading} />
          <div className="mt-4 grid grid-cols-2 gap-4 w-full">
            <div className="bg-black/50 rounded-lg p-3 text-center border border-green-500/20">
              <div className="text-2xl font-bold text-green-500 font-mono">{total}</div>
              <div className="text-xs text-gray-500">TARGETS</div>
            </div>
            <div className="bg-black/50 rounded-lg p-3 text-center border border-green-500/20">
              <div className="text-2xl font-bold text-green-500 font-mono">{results.length}</div>
              <div className="text-xs text-gray-500">LOADED</div>
            </div>
          </div>
        </div>
        
        {/* Search Panel */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search Input */}
          <div className="card-dark rounded-2xl p-6 border border-green-500/20">
            <h3 className="text-green-500 font-mono text-sm mb-4 flex items-center gap-2">
              <Target className="w-4 h-4" />
              QUERY TERMINAL
            </h3>
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500/50" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && executeSearch()}
                  placeholder='server="nginx" && country="BR"'
                  className="w-full bg-black border border-green-500/30 rounded-xl pl-12 pr-4 py-3 text-green-400 font-mono placeholder-green-500/30 outline-none focus:border-green-500 transition-colors"
                  data-testid="f22-query-input"
                />
              </div>
              <motion.button
                onClick={executeSearch}
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-green-500 text-black font-bold font-mono flex items-center gap-2 disabled:opacity-50"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                data-testid="f22-search-btn"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    SCANNING
                  </>
                ) : (
                  <>
                    <Crosshair className="w-5 h-5" />
                    EXECUTE
                  </>
                )}
              </motion.button>
            </div>
            
            {/* Quick Templates */}
            <div className="mt-4">
              <span className="text-xs text-gray-500 mb-2 block">TEMPLATES RÁPIDOS:</span>
              <div className="flex flex-wrap gap-2">
                {templates.slice(0, 8).map((tpl, i) => (
                  <button
                    key={i}
                    onClick={() => setQuery(tpl.query)}
                    className="px-3 py-1 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-mono hover:bg-green-500/20 transition-colors"
                    title={tpl.description}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          {/* Results Panel */}
          <div className="card-dark rounded-2xl p-6 border border-green-500/20 max-h-[500px] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-green-500 font-mono text-sm flex items-center gap-2">
                <Database className="w-4 h-4" />
                SCAN RESULTS ({results.length})
              </h3>
              {results.length > 0 && (
                <button
                  onClick={exportResults}
                  className="flex items-center gap-2 px-3 py-1 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-mono hover:bg-green-500/20"
                >
                  <Download className="w-4 h-4" />
                  EXPORT JSON
                </button>
              )}
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
              {results.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Globe className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="font-mono text-sm">AGUARDANDO QUERY...</p>
                  <p className="text-xs mt-1">Execute uma busca para ver resultados</p>
                </div>
              ) : (
                results.map((result, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                    className="p-4 bg-black/50 rounded-xl border border-green-500/10 hover:border-green-500/30 transition-colors group cursor-pointer"
                    onClick={() => setSelectedResult(result)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Server className="w-4 h-4 text-green-500" />
                          <span className="text-green-400 font-mono text-sm">{result.host || result.ip}</span>
                          {result.port && (
                            <span className="px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400 font-mono">
                              :{result.port}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {result.protocol && (
                            <span className="px-2 py-0.5 bg-blue-500/20 rounded text-blue-400">
                              {result.protocol}
                            </span>
                          )}
                          {result.country && (
                            <span className="px-2 py-0.5 bg-purple-500/20 rounded text-purple-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {result.country}
                            </span>
                          )}
                          {result.server && (
                            <span className="px-2 py-0.5 bg-orange-500/20 rounded text-orange-400">
                              {result.server}
                            </span>
                          )}
                        </div>
                        {result.title && (
                          <p className="text-gray-500 text-xs mt-2 truncate">{result.title}</p>
                        )}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard(`${result.ip}:${result.port}`);
                        }}
                        className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-green-500/20 transition-all"
                      >
                        <Copy className="w-4 h-4 text-green-500" />
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* History Panel */}
      <div className="card-dark rounded-2xl p-6 border border-green-500/20">
        <h3 className="text-green-500 font-mono text-sm mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4" />
          SCAN HISTORY
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {history.slice(0, 8).map((scan, i) => (
            <div
              key={i}
              className="p-4 bg-black/50 rounded-xl border border-green-500/10 hover:border-green-500/30 transition-colors cursor-pointer"
              onClick={() => setQuery(scan.query)}
            >
              <p className="text-green-400 font-mono text-xs truncate">{scan.query}</p>
              <div className="flex justify-between items-center mt-2">
                <span className="text-gray-500 text-xs">{scan.total} results</span>
                <span className="text-gray-600 text-xs">
                  {new Date(scan.timestamp).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Result Detail Modal */}
      <AnimatePresence>
        {selectedResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedResult(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card-dark rounded-2xl p-6 max-w-2xl w-full border border-green-500/30 max-h-[80vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-green-500 font-mono text-lg flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  TARGET DETAILS
                </h3>
                <button
                  onClick={() => setSelectedResult(null)}
                  className="p-2 rounded-lg hover:bg-white/10"
                >
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>
              
              <div className="space-y-4">
                {Object.entries(selectedResult).map(([key, value]) => (
                  <div key={key} className="flex justify-between items-start p-3 bg-black/50 rounded-lg">
                    <span className="text-gray-400 font-mono text-sm uppercase">{key}</span>
                    <span className="text-green-400 font-mono text-sm text-right max-w-[60%] break-all">
                      {String(value)}
                    </span>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => copyToClipboard(JSON.stringify(selectedResult, null, 2))}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-500/20 border border-green-500/30 text-green-400 font-mono"
                >
                  <Copy className="w-4 h-4" />
                  COPY JSON
                </button>
                <button
                  onClick={() => window.open(`http://${selectedResult.host || selectedResult.ip}`, '_blank')}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-500 text-black font-mono font-bold"
                >
                  <Globe className="w-4 h-4" />
                  OPEN TARGET
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ===================== AI CHAT =====================
const AIChat = ({ messages, setMessages, loading, setLoading, sessionId, primaryColor }) => {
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
      <div className="card-dark rounded-2xl p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl" style={{ backgroundColor: `${primaryColor}20` }}>
            <Bot className="w-6 h-6" style={{ color: primaryColor }} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">ARAOS 12 AI</h2>
            <p className="text-sm text-gray-500">Assistente inteligente com GPT-4o</p>
          </div>
        </div>
        <button
          onClick={clearHistory}
          className="p-2 rounded-lg hover:bg-white/10 transition-colors text-gray-400 hover:text-red-400"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
      
      <div className="flex-1 card-dark rounded-2xl p-4 overflow-y-auto mb-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="p-6 rounded-full mb-4" style={{ backgroundColor: `${primaryColor}20` }}>
              <Sparkles className="w-12 h-12" style={{ color: primaryColor }} />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Olá! Sou o ARAOS 12</h3>
            <p className="text-gray-500 max-w-md">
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
                ? 'text-black'
                : 'card-dark text-gray-200'
            }`} style={msg.role === 'user' ? { backgroundColor: primaryColor } : {}}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2">
                  <Bot className="w-4 h-4" style={{ color: primaryColor }} />
                  <span className="text-sm font-medium" style={{ color: primaryColor }}>ARAOS</span>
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
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="card-dark p-4 rounded-2xl">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: primaryColor }} />
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: primaryColor, animationDelay: '0.1s' }} />
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: primaryColor, animationDelay: '0.2s' }} />
              </div>
            </div>
          </motion.div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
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
      
      <div className="card-dark rounded-2xl p-4 flex gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Digite sua mensagem..."
          className="flex-1 bg-black/50 rounded-xl px-4 py-3 text-white placeholder-gray-600 outline-none focus:ring-2 transition-all"
          style={{ '--tw-ring-color': primaryColor }}
        />
        <motion.button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          className="p-3 rounded-xl text-black disabled:opacity-50 transition-opacity"
          style={{ backgroundColor: primaryColor }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Send className="w-5 h-5" />
        </motion.button>
      </div>
    </motion.div>
  );
};

// ===================== IDE =====================
const IDEComponent = ({ primaryColor }) => {
  const [code, setCode] = useState(`# ARAOS 12 - IDE Inteligente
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
      const response = await axios.post(`${API}/code/execute`, { code, language });
      setOutput(response.data.output || 'Execução concluída sem saída');
      toast.success(response.data.success ? 'Código executado!' : 'Erro na execução');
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
      const response = await axios.post(`${API}/code/analyze`, { code, language, analysis_type: type });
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
    >
      <div className="card-dark rounded-2xl p-4 flex flex-col">
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none"
          >
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
          </select>
          
          <button
            onClick={executeCode}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-500 text-white transition-colors disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            Executar
          </button>
          
          <button
            onClick={() => analyzeCode('general')}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white transition-colors disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}
          >
            <Bug className="w-4 h-4" />
            Analisar
          </button>
        </div>
        
        <div className="flex-1 rounded-xl overflow-hidden border border-gray-800">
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
        
        <div className="mt-4 p-4 bg-black rounded-xl font-mono text-sm max-h-40 overflow-y-auto border border-gray-800">
          <div className="flex items-center gap-2 mb-2 text-gray-500">
            <Terminal className="w-4 h-4" />
            Output
          </div>
          <pre className="text-green-400 whitespace-pre-wrap">{output || '> Aguardando execução...'}</pre>
        </div>
      </div>
      
      <div className="card-dark rounded-2xl p-4 flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${primaryColor}20` }}>
            <Brain className="w-5 h-5" style={{ color: primaryColor }} />
          </div>
          <h3 className="text-lg font-semibold text-white">Assistente de Código IA</h3>
        </div>
        
        <div className="mb-4">
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Pergunte algo sobre o código..."
            className="w-full bg-black/50 border border-gray-800 rounded-xl px-4 py-3 text-white placeholder-gray-600 outline-none resize-none h-24"
          />
          <button
            onClick={askAI}
            disabled={loading || !aiPrompt.trim()}
            className="mt-2 flex items-center gap-2 px-4 py-2 rounded-lg text-black transition-opacity disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}
          >
            <Sparkles className="w-4 h-4" />
            Perguntar à IA
          </button>
        </div>
        
        {aiResponse && (
          <div className="mb-4 p-4 rounded-xl border" style={{ backgroundColor: `${primaryColor}10`, borderColor: `${primaryColor}30` }}>
            <h4 className="font-medium mb-2 flex items-center gap-2" style={{ color: primaryColor }}>
              <Bot className="w-4 h-4" />
              Resposta da IA
            </h4>
            <p className="text-gray-300 whitespace-pre-wrap text-sm">{aiResponse}</p>
          </div>
        )}
        
        {analysis && (
          <div className="flex-1 overflow-y-auto">
            <h4 className="text-white font-medium mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-400" />
              Análise do Código
            </h4>
            <div className="p-4 bg-black/50 rounded-xl border border-gray-800">
              <p className="text-gray-300 text-sm whitespace-pre-wrap">{analysis.analysis}</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// ===================== AUTOMATION =====================
const AutomationComponent = ({ rules, setRules, alerts, setAlerts, primaryColor }) => {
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
      toast.success('Regra criada!');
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
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Zap className="w-7 h-7" style={{ color: primaryColor }} />
            Centro de Automação
          </h1>
          <p className="text-gray-500 mt-1">Configure regras inteligentes</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-black"
          style={{ backgroundColor: primaryColor }}
        >
          {showForm ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          {showForm ? 'Cancelar' : 'Nova Regra'}
        </button>
      </div>
      
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="card-dark rounded-2xl p-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 text-sm mb-2">Nome</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="Nome da regra"
                  className="w-full bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-2">Condição</label>
                <select
                  value={formData.condition_type}
                  onChange={(e) => setFormData({...formData, condition_type: e.target.value})}
                  className="w-full bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none"
                >
                  <option value="cpu_usage">CPU acima de</option>
                  <option value="memory_usage">Memória acima de</option>
                  <option value="disk_usage">Disco acima de</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-2">Valor (%)</label>
                <input
                  type="number"
                  value={formData.condition_value}
                  onChange={(e) => setFormData({...formData, condition_value: parseFloat(e.target.value)})}
                  className="w-full bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-2">Ação</label>
                <select
                  value={formData.action_type}
                  onChange={(e) => setFormData({...formData, action_type: e.target.value})}
                  className="w-full bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none"
                >
                  <option value="notify">Notificação</option>
                  <option value="clean_temp">Limpar Temp</option>
                </select>
              </div>
            </div>
            <button
              onClick={createRule}
              disabled={!formData.name}
              className="mt-4 px-6 py-3 rounded-xl bg-green-600 text-white disabled:opacity-50"
            >
              Criar Regra
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Regras ({rules.length})</h3>
          {rules.length === 0 ? (
            <div className="text-center py-8 text-gray-500">Nenhuma regra</div>
          ) : (
            <div className="space-y-3">
              {rules.map((rule) => (
                <div key={rule.id} className="p-4 bg-black/50 rounded-xl flex items-center justify-between group">
                  <div>
                    <h4 className="text-white font-medium">{rule.name}</h4>
                    <p className="text-sm text-gray-500">{rule.condition_type} &gt; {rule.condition_value}%</p>
                  </div>
                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Alertas ({alerts.length})</h3>
          {alerts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 text-green-400 opacity-50" />
              <p>Sistema normal</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {alerts.map((alert) => (
                <div key={alert.id} className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                  <h4 className="text-white font-medium">{alert.title}</h4>
                  <p className="text-sm text-gray-400">{alert.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ===================== SETTINGS =====================
const SettingsComponent = ({ settings, setSettings, primaryColor, setPrimaryColor }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  
  const colors = [
    { id: '#00ff00', name: 'Verde Matrix' },
    { id: '#ff0000', name: 'Vermelho' },
    { id: '#00ffff', name: 'Ciano' },
    { id: '#ff00ff', name: 'Magenta' },
    { id: '#ffff00', name: 'Amarelo' },
    { id: '#ff6600', name: 'Laranja' },
    { id: '#6a5af9', name: 'Roxo' },
    { id: '#00ff88', name: 'Verde Menta' },
    { id: '#ff3366', name: 'Rosa' },
    { id: '#3399ff', name: 'Azul' }
  ];
  
  const saveSettings = async () => {
    try {
      await axios.put(`${API}/settings`, localSettings);
      setSettings(localSettings);
      setPrimaryColor(localSettings.primary_color);
      toast.success('Configurações salvas!');
    } catch (error) {
      toast.error('Erro ao salvar');
    }
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Settings className="w-7 h-7 text-gray-400" />
          Configurações
        </h1>
        <p className="text-gray-500 mt-1">Personalize o ARAOS 12</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Palette className="w-5 h-5" style={{ color: primaryColor }} />
            Cor do Tema
          </h3>
          
          <div className="grid grid-cols-5 gap-3">
            {colors.map((color) => (
              <button
                key={color.id}
                onClick={() => setLocalSettings({...localSettings, primary_color: color.id})}
                className={`w-full aspect-square rounded-xl transition-all ${
                  localSettings.primary_color === color.id
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-black scale-110'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: color.id, boxShadow: `0 0 20px ${color.id}50` }}
                title={color.name}
              />
            ))}
          </div>
          
          <div className="mt-6">
            <label className="block text-gray-400 text-sm mb-2">Cor Personalizada</label>
            <div className="flex gap-3">
              <input
                type="color"
                value={localSettings.primary_color}
                onChange={(e) => setLocalSettings({...localSettings, primary_color: e.target.value})}
                className="w-16 h-12 rounded-lg cursor-pointer bg-transparent"
              />
              <input
                type="text"
                value={localSettings.primary_color}
                onChange={(e) => setLocalSettings({...localSettings, primary_color: e.target.value})}
                className="flex-1 bg-black/50 border border-gray-800 rounded-lg px-4 text-white font-mono"
              />
            </div>
          </div>
        </div>
        
        <div className="card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Bell className="w-5 h-5 text-yellow-400" />
            Preferências
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-black/50 rounded-xl">
              <div>
                <p className="text-white font-medium">Notificações</p>
                <p className="text-sm text-gray-500">Alertas do sistema</p>
              </div>
              <button
                onClick={() => setLocalSettings({
                  ...localSettings, 
                  notifications_enabled: !localSettings.notifications_enabled
                })}
                className={`w-14 h-8 rounded-full transition-colors relative ${
                  localSettings.notifications_enabled ? 'bg-green-500' : 'bg-gray-700'
                }`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-transform ${
                  localSettings.notifications_enabled ? 'translate-x-7' : 'translate-x-1'
                }`} />
              </button>
            </div>
            
            <div className="p-4 bg-black/50 rounded-xl">
              <label className="block text-white font-medium mb-2">Idioma</label>
              <select
                value={localSettings.language || 'portuguese'}
                onChange={(e) => setLocalSettings({...localSettings, language: e.target.value})}
                className="w-full bg-black border border-gray-800 rounded-lg px-4 py-3 text-white outline-none"
              >
                <option value="portuguese">Português</option>
                <option value="english">English</option>
              </select>
            </div>
          </div>
        </div>
        
        <div className="card-dark rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-400" />
            Sobre
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400">Versão</span>
              <span className="text-white font-medium">12.0.0</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400">Motor IA</span>
              <span className="text-white font-medium">GPT-4o</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400">F22 Engine</span>
              <span className="text-white font-medium">FOFA API</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Build</span>
              <span className="text-white font-medium">React + FastAPI</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="flex justify-center">
        <button
          onClick={saveSettings}
          className="px-8 py-3 rounded-xl text-black font-medium transition-all hover:shadow-lg"
          style={{ backgroundColor: primaryColor, boxShadow: `0 0 30px ${primaryColor}50` }}
        >
          Salvar Configurações
        </button>
      </div>
    </motion.div>
  );
};

// ===================== MAIN APP =====================
function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [systemInfo, setSystemInfo] = useState(null);
  const [systemHistory, setSystemHistory] = useState([]);
  const [predictions, setPredictions] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  const [settings, setSettings] = useState({
    theme: 'dark',
    primary_color: '#00ff00',
    notifications_enabled: true
  });
  const [primaryColor, setPrimaryColor] = useState('#00ff00');
  const [automationRules, setAutomationRules] = useState([]);
  const [alerts, setAlerts] = useState([]);
  
  useEffect(() => {
    const fetchSystemInfo = async () => {
      try {
        const [infoRes, historyRes, predRes] = await Promise.all([
          axios.get(`${API}/system/info`),
          axios.get(`${API}/system/history`),
          axios.get(`${API}/system/prediction`)
        ]);
        setSystemInfo(infoRes.data);
        setSystemHistory(historyRes.data);
        setPredictions(predRes.data);
      } catch (error) {
        console.error('Error fetching system info:', error);
      }
    };
    
    fetchSystemInfo();
    const interval = setInterval(fetchSystemInfo, 3000);
    return () => clearInterval(interval);
  }, []);
  
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await axios.get(`${API}/settings`);
        setSettings(response.data);
        setPrimaryColor(response.data.primary_color || '#00ff00');
      } catch (error) {
        console.error('Error loading settings:', error);
      }
    };
    loadSettings();
  }, []);
  
  return (
    <div className="min-h-screen bg-black text-white">
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: '#0a0a0a',
            color: '#fff',
            border: '1px solid #222'
          }
        }}
      />
      
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-96 h-96 rounded-full blur-3xl opacity-10" 
             style={{ backgroundColor: primaryColor }} />
        <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full blur-3xl opacity-10" 
             style={{ backgroundColor: primaryColor }} />
      </div>
      
      <div className="relative z-10 container mx-auto px-4 py-6 max-w-7xl">
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} primaryColor={primaryColor} />
        
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <Dashboard 
              systemInfo={systemInfo}
              systemHistory={systemHistory}
              predictions={predictions}
              primaryColor={primaryColor}
            />
          )}
          
          {activeTab === 'f22' && (
            <F22Component primaryColor={primaryColor} />
          )}
          
          {activeTab === 'chat' && (
            <AIChat
              messages={chatMessages}
              setMessages={setChatMessages}
              loading={chatLoading}
              setLoading={setChatLoading}
              sessionId={sessionId}
              primaryColor={primaryColor}
            />
          )}
          
          {activeTab === 'ide' && (
            <IDEComponent primaryColor={primaryColor} />
          )}
          
          {activeTab === 'automation' && (
            <AutomationComponent
              rules={automationRules}
              setRules={setAutomationRules}
              alerts={alerts}
              setAlerts={setAlerts}
              primaryColor={primaryColor}
            />
          )}
          
          {activeTab === 'settings' && (
            <SettingsComponent
              settings={settings}
              setSettings={setSettings}
              primaryColor={primaryColor}
              setPrimaryColor={setPrimaryColor}
            />
          )}
        </AnimatePresence>
      </div>
      
      <div className="fixed bottom-0 left-0 right-0 card-dark border-t border-gray-900 px-6 py-3 flex items-center justify-between text-sm z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
            <span className="text-gray-400">Sistema Online</span>
          </div>
          <span className="text-gray-700">|</span>
          <span className="text-gray-400">
            CPU: <span style={{ color: primaryColor }} className="font-medium">{systemInfo?.cpu?.usage?.toFixed(1) || 0}%</span>
          </span>
          <span className="text-gray-400">
            RAM: <span className="text-green-400 font-medium">{systemInfo?.memory?.percent?.toFixed(1) || 0}%</span>
          </span>
        </div>
        <div className="text-gray-600 font-mono text-xs">
          ARAOS 12 • F22 ACTIVE
        </div>
      </div>
    </div>
  );
}

export default App;
