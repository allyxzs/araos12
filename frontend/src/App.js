import React, { useState, useEffect, useRef, useCallback } from "react";
import "@/App.css";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import Editor from '@monaco-editor/react';
import toast, { Toaster } from 'react-hot-toast';
import { 
  Monitor, Cpu, HardDrive, Activity, MessageSquare, Code, Settings, 
  Zap, Send, Trash2, Play, Bug, Sparkles, Brain, Bot, Terminal,
  TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle, Info,
  Palette, Bell, Plus, X, Clock, Search, Globe, Server, 
  Download, Eye, Radar, Target, Crosshair, Radio, Database, 
  Copy, Camera, Video, MapPin, Filter, Image, Upload, Link
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// ===================== MILITARY RADAR =====================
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
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.strokeStyle = '#003300';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, (radius / 4) * i, 0, Math.PI * 2);
        ctx.stroke();
      }
      
      ctx.beginPath();
      ctx.moveTo(centerX - radius, centerY);
      ctx.lineTo(centerX + radius, centerY);
      ctx.moveTo(centerX, centerY - radius);
      ctx.lineTo(centerX, centerY + radius);
      ctx.stroke();
      
      const diagOffset = radius * Math.cos(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(centerX - diagOffset, centerY - diagOffset);
      ctx.lineTo(centerX + diagOffset, centerY + diagOffset);
      ctx.moveTo(centerX + diagOffset, centerY - diagOffset);
      ctx.lineTo(centerX - diagOffset, centerY + diagOffset);
      ctx.stroke();
      
      if (scanning) {
        const sweepAngle = angleRef.current;
        
        for (let i = 0; i < 40; i++) {
          const trailAngle = sweepAngle - (i * 0.015);
          const alpha = (40 - i) / 40 * 0.4;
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
        
        angleRef.current += 0.025;
      }
      
      targets.slice(0, 30).forEach((target, index) => {
        const targetAngle = (index / Math.max(targets.length, 1)) * Math.PI * 2 + angleRef.current * 0.05;
        const targetRadius = (0.2 + (index % 4) * 0.2) * radius;
        const x = centerX + Math.cos(targetAngle) * targetRadius;
        const y = centerY + Math.sin(targetAngle) * targetRadius;
        
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 255, 0, 0.2)';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#00ff00';
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 15;
        ctx.fill();
        ctx.shadowBlur = 0;
      });
      
      ctx.beginPath();
      ctx.arc(centerX, centerY, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#00ff00';
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.fillStyle = '#00ff00';
      ctx.font = '10px monospace';
      ctx.fillText('N', centerX - 3, centerY - radius + 15);
      ctx.fillText('S', centerX - 3, centerY + radius - 5);
      ctx.fillText('E', centerX + radius - 15, centerY + 4);
      ctx.fillText('W', centerX - radius + 5, centerY + 4);
      
      animationRef.current = requestAnimationFrame(drawRadar);
    };
    
    drawRadar();
    
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [targets, scanning]);
  
  return (
    <div className="relative">
      <canvas 
        ref={canvasRef} 
        width={350} 
        height={350}
        className="rounded-full border-2 border-green-500/30"
        style={{ filter: 'drop-shadow(0 0 30px rgba(0, 255, 0, 0.4))' }}
      />
      {scanning && (
        <div className="absolute top-2 left-2 flex items-center gap-2 bg-black/80 px-2 py-1 rounded">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-green-500 text-xs font-mono">SCANNING</span>
        </div>
      )}
    </div>
  );
};

// ===================== ANIMATED NUMBER =====================
const AnimatedNumber = ({ value, suffix = '', decimals = 1 }) => {
  const [displayValue, setDisplayValue] = useState(0);
  
  useEffect(() => {
    const duration = 500;
    const startValue = displayValue;
    const endValue = parseFloat(value) || 0;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const current = startValue + (endValue - startValue) * progress;
      setDisplayValue(current);
      if (progress < 1) requestAnimationFrame(animate);
    };
    
    requestAnimationFrame(animate);
  }, [value]);
  
  return <span className="font-bold">{displayValue.toFixed(decimals)}{suffix}</span>;
};

// ===================== METRIC CARD =====================
const MetricCard = ({ title, value, icon: Icon, suffix = '%', color, trend, details }) => {
  const getStatusColor = (val) => {
    if (val > 90) return 'text-red-400';
    if (val > 70) return 'text-yellow-400';
    return 'text-green-400';
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-glass p-6 rounded-2xl relative overflow-hidden group"
    >
      <div className="absolute top-0 left-0 right-0 h-1 opacity-0 group-hover:opacity-100 transition-opacity" 
           style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />
      
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl" style={{ backgroundColor: `${color}20` }}>
            <Icon className="w-6 h-6" style={{ color }} />
          </div>
          <span className="text-gray-400 font-medium">{title}</span>
        </div>
        {trend && (
          trend === 'increasing' ? <TrendingUp className="w-4 h-4 text-red-400" /> :
          trend === 'decreasing' ? <TrendingDown className="w-4 h-4 text-green-400" /> :
          <Minus className="w-4 h-4 text-gray-400" />
        )}
      </div>
      
      <div className={`text-4xl font-bold ${getStatusColor(value)} mb-2`}>
        <AnimatedNumber value={value} suffix={suffix} />
      </div>
      
      {details && <p className="text-sm text-gray-500">{details}</p>}
      
      <div className="mt-4 h-2 bg-black/50 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(value, 100)}%` }}
          transition={{ duration: 0.8 }}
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
    { id: 'chat', icon: MessageSquare, label: 'ARA Chat' },
    { id: 'ide', icon: Code, label: 'IDE' },
    { id: 'automation', icon: Zap, label: 'Automação' },
    { id: 'settings', icon: Settings, label: 'Config' }
  ];
  
  return (
    <nav className="card-glass rounded-2xl p-2 mb-6">
      <div className="flex gap-2 overflow-x-auto">
        {tabs.map((tab) => (
          <motion.button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-3 px-5 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id ? 'text-black shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
            style={activeTab === tab.id ? { 
              backgroundColor: primaryColor,
              boxShadow: `0 0 25px ${primaryColor}60`
            } : {}}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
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
      time: i, cpu: h.cpu, memory: h.memory
    }));
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: primaryColor }}>ARAOS 12</h1>
          <p className="text-gray-500 mt-1">Sistema Operacional com Inteligência Artificial</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">
            <Activity className="w-3 h-3 inline mr-1" />Online
          </span>
          <span className="text-sm text-gray-500">
            <Clock className="w-4 h-4 inline mr-1" />{systemInfo?.uptime || 'N/A'}
          </span>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard title="CPU" value={systemInfo?.cpu?.usage || 0} icon={Cpu} color={primaryColor}
          trend={predictions?.cpu_trend} details={`${systemInfo?.cpu?.cores || 0} cores`} />
        <MetricCard title="Memória" value={systemInfo?.memory?.percent || 0} icon={Activity} color="#00ff88"
          trend={predictions?.memory_trend} details={`${systemInfo?.memory?.used?.toFixed(1) || 0}GB usado`} />
        <MetricCard title="Disco" value={systemInfo?.disk?.percent || 0} icon={HardDrive} color="#00ccff"
          details={`${systemInfo?.disk?.free?.toFixed(1) || 0}GB livre`} />
        <MetricCard title="Processos" value={systemInfo?.processes?.total || 0} icon={Terminal} suffix="" color="#ffcc00"
          details="Ativos" />
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-glass rounded-2xl p-6">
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
                <Tooltip contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #222', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="cpu" stroke={primaryColor} fill="url(#cpuGrad)" name="CPU" />
                <Area type="monotone" dataKey="memory" stroke="#00ff88" fill="transparent" name="RAM" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Brain className="w-5 h-5" style={{ color: primaryColor }} />
            Previsões IA
          </h3>
          <div className="space-y-4">
            <div className="p-4 bg-black/30 rounded-xl">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">CPU Prevista</span>
                <span style={{ color: primaryColor }} className="font-bold">
                  {predictions?.cpu_prediction?.toFixed(1) || 0}%
                </span>
              </div>
              <div className="h-2 bg-black/50 rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ 
                  width: `${predictions?.cpu_prediction || 0}%`, 
                  backgroundColor: primaryColor 
                }} />
              </div>
            </div>
            <div className="p-4 bg-black/30 rounded-xl">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">RAM Prevista</span>
                <span className="text-green-400 font-bold">
                  {predictions?.memory_prediction?.toFixed(1) || 0}%
                </span>
              </div>
              <div className="h-2 bg-black/50 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full" style={{ 
                  width: `${predictions?.memory_prediction || 0}%` 
                }} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 bg-black/30 rounded-lg text-center">
                <div className="text-xs text-gray-500 mb-1">Tendência CPU</div>
                <div className={`text-sm font-medium ${
                  predictions?.cpu_trend === 'increasing' ? 'text-red-400' : 
                  predictions?.cpu_trend === 'decreasing' ? 'text-green-400' : 'text-gray-400'
                }`}>
                  {predictions?.cpu_trend === 'increasing' ? '↑ Subindo' : 
                   predictions?.cpu_trend === 'decreasing' ? '↓ Caindo' : '→ Estável'}
                </div>
              </div>
              <div className="p-3 bg-black/30 rounded-lg text-center">
                <div className="text-xs text-gray-500 mb-1">Tendência RAM</div>
                <div className={`text-sm font-medium ${
                  predictions?.memory_trend === 'increasing' ? 'text-red-400' : 
                  predictions?.memory_trend === 'decreasing' ? 'text-green-400' : 'text-gray-400'
                }`}>
                  {predictions?.memory_trend === 'increasing' ? '↑ Subindo' : 
                   predictions?.memory_trend === 'decreasing' ? '↓ Caindo' : '→ Estável'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ===================== F22 COMPONENT =====================
const F22Component = ({ primaryColor }) => {
  const [activeSubTab, setActiveSubTab] = useState('scanner');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [webcams, setWebcams] = useState([]);
  const [webcamCategories, setWebcamCategories] = useState([]);
  const [webcamCountries, setWebcamCountries] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedWebcam, setSelectedWebcam] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  useEffect(() => {
    loadTemplates();
    loadWebcams();
    loadWebcamFilters();
  }, []);
  
  const loadTemplates = async () => {
    try {
      const response = await axios.get(`${API}/f22/templates`);
      setTemplates(response.data);
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  };
  
  const loadWebcams = async (category = '', country = '') => {
    try {
      const params = new URLSearchParams();
      if (category) params.append('category', category);
      if (country) params.append('country', country);
      const response = await axios.get(`${API}/f22/webcams?${params}`);
      setWebcams(response.data);
    } catch (error) {
      console.error('Error loading webcams:', error);
    }
  };
  
  const loadWebcamFilters = async () => {
    try {
      const [catRes, countryRes] = await Promise.all([
        axios.get(`${API}/f22/webcams/categories`),
        axios.get(`${API}/f22/webcams/countries`)
      ]);
      setWebcamCategories(catRes.data);
      setWebcamCountries(countryRes.data);
    } catch (error) {
      console.error('Error loading filters:', error);
    }
  };
  
  const executeSearch = async () => {
    if (!query.trim()) {
      toast.error('Digite uma query de busca');
      return;
    }
    
    setLoading(true);
    setResults([]);
    setErrorMsg('');
    
    try {
      const response = await axios.post(`${API}/f22/search`, { query, size: 100 });
      
      if (response.data.error) {
        setErrorMsg(response.data.error);
        toast.error(response.data.error);
      } else {
        setResults(response.data.results || []);
        setTotal(response.data.total || 0);
        if (response.data.results?.length > 0) {
          toast.success(`${response.data.total} targets encontrados`);
        }
      }
    } catch (error) {
      toast.error('Erro na busca');
      setErrorMsg('Erro de conexão');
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
    link.download = `f22_scan_${Date.now()}.json`;
    link.click();
    toast.success('Exportado!');
  };
  
  const handleCategoryFilter = (cat) => {
    setSelectedCategory(cat);
    loadWebcams(cat, selectedCountry);
  };
  
  const handleCountryFilter = (country) => {
    setSelectedCountry(country);
    loadWebcams(selectedCategory, country);
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30">
            <Radar className="w-8 h-8 text-green-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-green-500 font-mono">F22 RECONNAISSANCE</h1>
            <p className="text-gray-500 text-sm">Mapeamento de Infraestrutura • FOFA + Webcams Globais</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-green-500 text-sm font-mono">SYSTEM ACTIVE</span>
        </div>
      </div>
      
      {/* Sub Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveSubTab('scanner')}
          className={`px-4 py-2 rounded-lg font-mono text-sm transition-all ${
            activeSubTab === 'scanner' 
              ? 'bg-green-500 text-black' 
              : 'bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20'
          }`}
        >
          <Search className="w-4 h-4 inline mr-2" />SCANNER
        </button>
        <button
          onClick={() => setActiveSubTab('webcams')}
          className={`px-4 py-2 rounded-lg font-mono text-sm transition-all ${
            activeSubTab === 'webcams' 
              ? 'bg-green-500 text-black' 
              : 'bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20'
          }`}
        >
          <Camera className="w-4 h-4 inline mr-2" />WEBCAMS
        </button>
      </div>
      
      {/* Scanner Tab */}
      {activeSubTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Radar */}
          <div className="card-glass rounded-2xl p-6 flex flex-col items-center border border-green-500/20">
            <h3 className="text-green-500 font-mono text-sm mb-4 flex items-center gap-2">
              <Radio className="w-4 h-4" />TACTICAL RADAR
            </h3>
            <MilitaryRadar targets={results} scanning={loading} />
            <div className="mt-4 grid grid-cols-2 gap-4 w-full">
              <div className="bg-black/50 rounded-lg p-3 text-center border border-green-500/20">
                <div className="text-2xl font-bold text-green-500 font-mono">{total}</div>
                <div className="text-xs text-gray-500">TOTAL</div>
              </div>
              <div className="bg-black/50 rounded-lg p-3 text-center border border-green-500/20">
                <div className="text-2xl font-bold text-green-500 font-mono">{results.length}</div>
                <div className="text-xs text-gray-500">LOADED</div>
              </div>
            </div>
          </div>
          
          {/* Search & Results */}
          <div className="lg:col-span-2 space-y-4">
            {/* Search */}
            <div className="card-glass rounded-2xl p-6 border border-green-500/20">
              <h3 className="text-green-500 font-mono text-sm mb-4 flex items-center gap-2">
                <Target className="w-4 h-4" />QUERY TERMINAL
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
                  />
                </div>
                <motion.button
                  onClick={executeSearch}
                  disabled={loading}
                  className="px-6 py-3 rounded-xl bg-green-500 text-black font-bold font-mono flex items-center gap-2 disabled:opacity-50"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {loading ? (
                    <><Crosshair className="w-5 h-5 animate-spin" />SCANNING</>
                  ) : (
                    <><Crosshair className="w-5 h-5" />EXECUTE</>
                  )}
                </motion.button>
              </div>
              
              {/* Templates */}
              <div className="mt-4">
                <span className="text-xs text-gray-500 mb-2 block">TEMPLATES:</span>
                <div className="flex flex-wrap gap-2">
                  {templates.filter(t => t.category === 'cameras' || t.category === 'servers').slice(0, 6).map((tpl, i) => (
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
              
              {/* Error Message */}
              {errorMsg && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-red-400 text-sm font-mono flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    {errorMsg}
                  </p>
                </div>
              )}
            </div>
            
            {/* Results */}
            <div className="card-glass rounded-2xl p-6 border border-green-500/20 max-h-[400px] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-green-500 font-mono text-sm flex items-center gap-2">
                  <Database className="w-4 h-4" />RESULTS ({results.length})
                </h3>
                {results.length > 0 && (
                  <button onClick={exportResults} className="flex items-center gap-2 px-3 py-1 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-mono hover:bg-green-500/20">
                    <Download className="w-4 h-4" />EXPORT
                  </button>
                )}
              </div>
              
              <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
                {results.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Globe className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p className="font-mono text-sm">AGUARDANDO QUERY...</p>
                  </div>
                ) : (
                  results.map((result, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className="p-3 bg-black/50 rounded-xl border border-green-500/10 hover:border-green-500/30 transition-colors group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Server className="w-4 h-4 text-green-500 flex-shrink-0" />
                            <span className="text-green-400 font-mono text-sm truncate">{result.host || result.ip}</span>
                            {result.port && (
                              <span className="px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400 font-mono flex-shrink-0">
                                :{result.port}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {result.protocol && (
                              <span className="px-2 py-0.5 bg-blue-500/20 rounded text-xs text-blue-400">{result.protocol}</span>
                            )}
                            {result.country && (
                              <span className="px-2 py-0.5 bg-purple-500/20 rounded text-xs text-purple-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3" />{result.country}
                              </span>
                            )}
                            {result.server && (
                              <span className="px-2 py-0.5 bg-orange-500/20 rounded text-xs text-orange-400 truncate max-w-[150px]">{result.server}</span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => copyToClipboard(`${result.ip || result.host}:${result.port || ''}`)}
                          className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-green-500/20 transition-all flex-shrink-0"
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
      )}
      
      {/* Webcams Tab */}
      {activeSubTab === 'webcams' && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="card-glass rounded-2xl p-4 border border-green-500/20">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-green-500" />
                <span className="text-sm text-gray-400">Filtros:</span>
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => handleCategoryFilter(e.target.value)}
                className="bg-black border border-green-500/30 rounded-lg px-3 py-2 text-green-400 text-sm outline-none"
              >
                <option value="">Todas Categorias</option>
                {webcamCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <select
                value={selectedCountry}
                onChange={(e) => handleCountryFilter(e.target.value)}
                className="bg-black border border-green-500/30 rounded-lg px-3 py-2 text-green-400 text-sm outline-none"
              >
                <option value="">Todos Países</option>
                {webcamCountries.map((country) => (
                  <option key={country} value={country}>{country}</option>
                ))}
              </select>
              <span className="text-sm text-gray-500 ml-auto">{webcams.length} webcams</span>
            </div>
          </div>
          
          {/* Webcam Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {webcams.map((webcam, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                className="card-glass rounded-xl overflow-hidden border border-green-500/20 hover:border-green-500/50 transition-all cursor-pointer group"
                onClick={() => setSelectedWebcam(webcam)}
              >
                <div className="h-32 bg-gradient-to-br from-green-500/10 to-black flex items-center justify-center relative">
                  <Video className="w-12 h-12 text-green-500/30" />
                  <div className="absolute top-2 right-2 px-2 py-0.5 bg-red-500 rounded text-xs text-white font-mono flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                    LIVE
                  </div>
                </div>
                <div className="p-3">
                  <h4 className="text-white font-medium text-sm truncate">{webcam.name}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <MapPin className="w-3 h-3 text-gray-500" />
                    <span className="text-xs text-gray-500">{webcam.city}, {webcam.country}</span>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400">{webcam.category}</span>
                    <span className="text-xs text-gray-600">{webcam.source}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          
          {/* Webcam Modal */}
          <AnimatePresence>
            {selectedWebcam && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                onClick={() => setSelectedWebcam(null)}
              >
                <motion.div
                  initial={{ scale: 0.9 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0.9 }}
                  className="card-glass rounded-2xl p-6 max-w-4xl w-full border border-green-500/30"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-white">{selectedWebcam.name}</h3>
                      <p className="text-gray-400 text-sm">{selectedWebcam.city}, {selectedWebcam.country}</p>
                    </div>
                    <button onClick={() => setSelectedWebcam(null)} className="p-2 rounded-lg hover:bg-white/10">
                      <X className="w-5 h-5 text-gray-400" />
                    </button>
                  </div>
                  
                  <div className="aspect-video bg-black rounded-xl overflow-hidden mb-4 flex items-center justify-center">
                    <div className="text-center">
                      <Video className="w-16 h-16 text-green-500/30 mx-auto mb-4" />
                      <p className="text-gray-400 mb-4">Clique para abrir a webcam em uma nova aba</p>
                      <a
                        href={selectedWebcam.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 transition-colors"
                      >
                        <Eye className="w-5 h-5" />
                        Abrir Webcam
                      </a>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-black/50 rounded-lg p-3">
                      <span className="text-xs text-gray-500">Fonte</span>
                      <p className="text-white font-medium">{selectedWebcam.source}</p>
                    </div>
                    <div className="bg-black/50 rounded-lg p-3">
                      <span className="text-xs text-gray-500">Categoria</span>
                      <p className="text-white font-medium">{selectedWebcam.category}</p>
                    </div>
                    <div className="bg-black/50 rounded-lg p-3">
                      <span className="text-xs text-gray-500">Status</span>
                      <p className="text-green-400 font-medium flex items-center gap-1">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        Online
                      </p>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

// ===================== ARA CHAT =====================
const ARAChat = ({ messages, setMessages, loading, setLoading, sessionId, primaryColor }) => {
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const messagesEndRef = useRef(null);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    
    const userMessage = { role: 'user', content: input, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    
    try {
      const response = await axios.post(`${API}/chat`, { session_id: sessionId, message: input });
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
        content: 'Desculpe, ocorreu um erro. Tente novamente.',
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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-[calc(100vh-220px)] flex flex-col">
      <div className="card-glass rounded-2xl p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl" style={{ backgroundColor: `${primaryColor}20` }}>
            <Bot className="w-6 h-6" style={{ color: primaryColor }} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">ARA</h2>
            <p className="text-sm text-gray-500">Assistente Inteligente • GPT-4o</p>
          </div>
        </div>
        <button onClick={clearHistory} className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-red-400">
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
      
      <div className="flex-1 card-glass rounded-2xl p-4 overflow-y-auto mb-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="p-6 rounded-full mb-4" style={{ backgroundColor: `${primaryColor}20` }}>
              <Sparkles className="w-12 h-12" style={{ color: primaryColor }} />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Olá! Sou a ARA</h3>
            <p className="text-gray-500 max-w-md">
              Sua assistente de sistema com IA. Posso ajudar com monitoramento, 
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
              msg.role === 'user' ? 'text-black' : 'card-glass text-gray-200'
            }`} style={msg.role === 'user' ? { backgroundColor: primaryColor } : {}}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2">
                  <Bot className="w-4 h-4" style={{ color: primaryColor }} />
                  <span className="text-sm font-medium" style={{ color: primaryColor }}>ARA</span>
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
          <div className="flex justify-start">
            <div className="card-glass p-4 rounded-2xl">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: primaryColor }} />
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: primaryColor, animationDelay: '0.1s' }} />
                <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: primaryColor, animationDelay: '0.2s' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      {suggestions.length > 0 && (
        <div className="flex gap-2 mb-4 flex-wrap">
          {suggestions.map((sug, i) => (
            <button key={i} onClick={() => setInput(sug)}
              className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-300 text-sm transition-colors">
              {sug}
            </button>
          ))}
        </div>
      )}
      
      <div className="card-glass rounded-2xl p-4 flex gap-3">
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
          className="p-3 rounded-xl text-black disabled:opacity-50"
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
  const [code, setCode] = useState(`# ARA IDE - Editor Inteligente
# Escreva seu código Python aqui

def hello():
    """Função de exemplo"""
    print("Olá! Eu sou a ARA.")
    print("Como posso ajudar você hoje?")

hello()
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
      setOutput(response.data.output || 'Execução concluída');
      toast.success(response.data.success ? 'Código executado!' : 'Erro na execução');
    } catch (error) {
      setOutput(`Erro: ${error.message}`);
      toast.error('Erro ao executar');
    } finally {
      setLoading(false);
    }
  };
  
  const analyzeCode = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/code/analyze`, { code, language, analysis_type: 'general' });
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
        prompt: aiPrompt, code_context: code, language
      });
      setAiResponse(response.data.response);
      toast.success('Resposta recebida!');
    } catch (error) {
      toast.error('Erro ao consultar IA');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[calc(100vh-220px)]">
      <div className="card-glass rounded-2xl p-4 flex flex-col">
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <select value={language} onChange={(e) => setLanguage(e.target.value)}
            className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none">
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
          </select>
          
          <button onClick={executeCode} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-500 text-white disabled:opacity-50">
            <Play className="w-4 h-4" />Executar
          </button>
          
          <button onClick={analyzeCode} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}>
            <Bug className="w-4 h-4" />Analisar
          </button>
        </div>
        
        <div className="flex-1 rounded-xl overflow-hidden border border-gray-800 min-h-0">
          <Editor
            height="100%"
            language={language}
            value={code}
            onChange={(value) => setCode(value || '')}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              padding: { top: 16, bottom: 16 }
            }}
          />
        </div>
        
        <div className="mt-4 p-4 bg-black rounded-xl font-mono text-sm max-h-32 overflow-y-auto border border-gray-800">
          <div className="flex items-center gap-2 mb-2 text-gray-500">
            <Terminal className="w-4 h-4" />Output
          </div>
          <pre className="text-green-400 whitespace-pre-wrap">{output || '> Aguardando...'}</pre>
        </div>
      </div>
      
      <div className="card-glass rounded-2xl p-4 flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${primaryColor}20` }}>
            <Brain className="w-5 h-5" style={{ color: primaryColor }} />
          </div>
          <h3 className="text-lg font-semibold text-white">Assistente de Código</h3>
        </div>
        
        <div className="mb-4">
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Pergunte algo sobre o código..."
            className="w-full bg-black/50 border border-gray-800 rounded-xl px-4 py-3 text-white placeholder-gray-600 outline-none resize-none h-20"
          />
          <button onClick={askAI} disabled={loading || !aiPrompt.trim()}
            className="mt-2 flex items-center gap-2 px-4 py-2 rounded-lg text-black disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}>
            <Sparkles className="w-4 h-4" />Perguntar
          </button>
        </div>
        
        {aiResponse && (
          <div className="mb-4 p-4 rounded-xl border overflow-y-auto max-h-40" 
               style={{ backgroundColor: `${primaryColor}10`, borderColor: `${primaryColor}30` }}>
            <p className="text-gray-300 whitespace-pre-wrap text-sm">{aiResponse}</p>
          </div>
        )}
        
        {analysis && (
          <div className="flex-1 overflow-y-auto">
            <h4 className="text-white font-medium mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-400" />Análise
            </h4>
            <div className="p-4 bg-black/50 rounded-xl border border-gray-800 max-h-48 overflow-y-auto">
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
    name: '', condition_type: 'cpu_usage', condition_value: 80, action_type: 'notify'
  });
  
  useEffect(() => {
    loadRules();
    loadAlerts();
  }, []);
  
  const loadRules = async () => {
    try {
      const response = await axios.get(`${API}/automation/rules`);
      setRules(response.data);
    } catch (error) { console.error(error); }
  };
  
  const loadAlerts = async () => {
    try {
      const response = await axios.get(`${API}/automation/alerts`);
      setAlerts(response.data);
    } catch (error) { console.error(error); }
  };
  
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
      toast.error('Erro');
    }
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Zap className="w-7 h-7" style={{ color: primaryColor }} />Automação
          </h1>
          <p className="text-gray-500 mt-1">Regras inteligentes do sistema</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-black"
          style={{ backgroundColor: primaryColor }}>
          {showForm ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          {showForm ? 'Cancelar' : 'Nova Regra'}
        </button>
      </div>
      
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }} className="card-glass rounded-2xl p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="Nome da regra" className="bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none" />
              <select value={formData.condition_type} onChange={(e) => setFormData({...formData, condition_type: e.target.value})}
                className="bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none">
                <option value="cpu_usage">CPU acima de</option>
                <option value="memory_usage">Memória acima de</option>
                <option value="disk_usage">Disco acima de</option>
              </select>
              <input type="number" value={formData.condition_value} onChange={(e) => setFormData({...formData, condition_value: parseFloat(e.target.value)})}
                className="bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none" />
              <select value={formData.action_type} onChange={(e) => setFormData({...formData, action_type: e.target.value})}
                className="bg-black/50 border border-gray-800 rounded-lg px-4 py-3 text-white outline-none">
                <option value="notify">Notificação</option>
                <option value="clean_temp">Limpar Temp</option>
              </select>
            </div>
            <button onClick={createRule} disabled={!formData.name}
              className="mt-4 px-6 py-3 rounded-xl bg-green-600 text-white disabled:opacity-50">
              Criar Regra
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Regras ({rules.length})</h3>
          {rules.length === 0 ? (
            <div className="text-center py-8 text-gray-500">Nenhuma regra</div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {rules.map((rule) => (
                <div key={rule.id} className="p-4 bg-black/50 rounded-xl flex items-center justify-between group">
                  <div>
                    <h4 className="text-white font-medium">{rule.name}</h4>
                    <p className="text-sm text-gray-500">{rule.condition_type} &gt; {rule.condition_value}%</p>
                  </div>
                  <button onClick={() => deleteRule(rule.id)}
                    className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Alertas ({alerts.length})</h3>
          {alerts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 text-green-400 opacity-50" />
              <p>Sistema normal</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto">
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
const SettingsComponent = ({ settings, setSettings, primaryColor, setPrimaryColor, backgroundImage, setBackgroundImage, backgroundEffect, setBackgroundEffect }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  const [wallpaperUrl, setWallpaperUrl] = useState('');
  
  const colors = [
    { id: '#00ff00', name: 'Matrix' },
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
  
  const effects = [
    { id: 'none', name: 'Nenhum' },
    { id: 'glass', name: 'Vidro Fosco' },
    { id: 'liquid-glass', name: 'Liquid Glass' },
    { id: 'blur', name: 'Blur Intenso' },
    { id: 'gradient', name: 'Gradiente' },
    { id: 'noise', name: 'Noise' }
  ];
  
  const saveSettings = async () => {
    try {
      const newSettings = {
        ...localSettings,
        background_image: backgroundImage,
        background_effect: backgroundEffect
      };
      await axios.put(`${API}/settings`, newSettings);
      setSettings(newSettings);
      setPrimaryColor(localSettings.primary_color);
      toast.success('Configurações salvas!');
    } catch (error) {
      toast.error('Erro ao salvar');
    }
  };
  
  const applyWallpaper = async () => {
    if (!wallpaperUrl.trim()) return;
    try {
      await axios.post(`${API}/settings/wallpaper`, { url: wallpaperUrl });
      setBackgroundImage(wallpaperUrl);
      toast.success('Wallpaper aplicado!');
      setWallpaperUrl('');
    } catch (error) {
      toast.error('Erro ao aplicar wallpaper');
    }
  };
  
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Arquivo muito grande (máx 10MB)');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target.result;
      try {
        await axios.post(`${API}/settings/wallpaper`, { base64_data: base64 });
        setBackgroundImage(base64);
        toast.success('Wallpaper enviado!');
      } catch (error) {
        toast.error('Erro ao enviar');
      }
    };
    reader.readAsDataURL(file);
  };
  
  const removeWallpaper = () => {
    setBackgroundImage('');
    toast.success('Wallpaper removido');
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Settings className="w-7 h-7 text-gray-400" />Configurações
        </h1>
        <p className="text-gray-500 mt-1">Personalize o ARAOS 12</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cores */}
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Palette className="w-5 h-5" style={{ color: primaryColor }} />Cor do Tema
          </h3>
          <div className="grid grid-cols-5 gap-3">
            {colors.map((color) => (
              <button key={color.id}
                onClick={() => setLocalSettings({...localSettings, primary_color: color.id})}
                className={`w-full aspect-square rounded-xl transition-all ${
                  localSettings.primary_color === color.id ? 'ring-2 ring-white ring-offset-2 ring-offset-black scale-110' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: color.id, boxShadow: `0 0 20px ${color.id}50` }}
                title={color.name}
              />
            ))}
          </div>
          <div className="mt-4 flex gap-3">
            <input type="color" value={localSettings.primary_color}
              onChange={(e) => setLocalSettings({...localSettings, primary_color: e.target.value})}
              className="w-14 h-10 rounded-lg cursor-pointer bg-transparent" />
            <input type="text" value={localSettings.primary_color}
              onChange={(e) => setLocalSettings({...localSettings, primary_color: e.target.value})}
              className="flex-1 bg-black/50 border border-gray-800 rounded-lg px-4 text-white font-mono" />
          </div>
        </div>
        
        {/* Wallpaper */}
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Image className="w-5 h-5 text-blue-400" />Wallpaper
          </h3>
          
          <div className="space-y-4">
            {/* URL Input */}
            <div>
              <label className="text-sm text-gray-400 mb-2 block">URL da imagem (até 4K)</label>
              <div className="flex gap-2">
                <input type="text" value={wallpaperUrl} onChange={(e) => setWallpaperUrl(e.target.value)}
                  placeholder="https://exemplo.com/imagem.jpg"
                  className="flex-1 bg-black/50 border border-gray-800 rounded-lg px-4 py-2 text-white outline-none" />
                <button onClick={applyWallpaper}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500">
                  <Link className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            {/* File Upload */}
            <div>
              <label className="text-sm text-gray-400 mb-2 block">Ou faça upload</label>
              <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-700 rounded-xl cursor-pointer hover:border-gray-500 transition-colors">
                <Upload className="w-5 h-5 text-gray-400" />
                <span className="text-gray-400">Clique para escolher</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
            
            {/* Preview & Remove */}
            {backgroundImage && (
              <div className="flex items-center justify-between p-3 bg-black/50 rounded-lg">
                <span className="text-sm text-green-400">✓ Wallpaper ativo</span>
                <button onClick={removeWallpaper} className="text-red-400 text-sm hover:text-red-300">
                  Remover
                </button>
              </div>
            )}
          </div>
        </div>
        
        {/* Efeitos */}
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />Efeito de Fundo
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {effects.map((effect) => (
              <button key={effect.id}
                onClick={() => setBackgroundEffect(effect.id)}
                className={`p-4 rounded-xl border transition-all ${
                  backgroundEffect === effect.id 
                    ? 'border-purple-500 bg-purple-500/20' 
                    : 'border-gray-800 hover:border-gray-600'
                }`}>
                <span className={backgroundEffect === effect.id ? 'text-purple-400' : 'text-gray-400'}>
                  {effect.name}
                </span>
              </button>
            ))}
          </div>
        </div>
        
        {/* About */}
        <div className="card-glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-400" />Sobre
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400">Versão</span>
              <span className="text-white font-medium">12.0.0</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400">Assistente</span>
              <span className="text-white font-medium">ARA (GPT-4o)</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400">F22 Engine</span>
              <span className="text-white font-medium">FOFA + Webcams</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Stack</span>
              <span className="text-white font-medium">React + FastAPI</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="flex justify-center">
        <button onClick={saveSettings}
          className="px-8 py-3 rounded-xl text-black font-medium transition-all hover:shadow-lg"
          style={{ backgroundColor: primaryColor, boxShadow: `0 0 30px ${primaryColor}50` }}>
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
  const [settings, setSettings] = useState({ primary_color: '#00ff00' });
  const [primaryColor, setPrimaryColor] = useState('#00ff00');
  const [automationRules, setAutomationRules] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [backgroundImage, setBackgroundImage] = useState('');
  const [backgroundEffect, setBackgroundEffect] = useState('glass');
  
  useEffect(() => {
    const fetchData = async () => {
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
        console.error('Error:', error);
      }
    };
    
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, []);
  
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await axios.get(`${API}/settings`);
        setSettings(response.data);
        setPrimaryColor(response.data.primary_color || '#00ff00');
        if (response.data.background_image) setBackgroundImage(response.data.background_image);
        if (response.data.background_effect) setBackgroundEffect(response.data.background_effect);
      } catch (error) {
        console.error('Error:', error);
      }
    };
    loadSettings();
  }, []);
  
  const getBackgroundStyle = () => {
    let style = {};
    
    if (backgroundImage) {
      style.backgroundImage = `url(${backgroundImage})`;
      style.backgroundSize = 'cover';
      style.backgroundPosition = 'center';
      style.backgroundAttachment = 'fixed';
    }
    
    return style;
  };
  
  const getEffectClass = () => {
    switch (backgroundEffect) {
      case 'glass': return 'effect-glass';
      case 'liquid-glass': return 'effect-liquid-glass';
      case 'blur': return 'effect-blur';
      case 'gradient': return 'effect-gradient';
      case 'noise': return 'effect-noise';
      default: return '';
    }
  };
  
  return (
    <div className={`min-h-screen bg-black text-white ${getEffectClass()}`} style={getBackgroundStyle()}>
      <Toaster position="top-right" toastOptions={{
        style: { background: '#0a0a0a', color: '#fff', border: '1px solid #222' }
      }} />
      
      {/* Background Overlay */}
      <div className="fixed inset-0 pointer-events-none" style={{
        background: backgroundImage 
          ? 'rgba(0,0,0,0.7)' 
          : `radial-gradient(ellipse at top left, ${primaryColor}10, transparent 50%),
             radial-gradient(ellipse at bottom right, ${primaryColor}10, transparent 50%)`
      }} />
      
      {/* Main Content */}
      <div className="relative z-10 container mx-auto px-4 py-6 max-w-7xl pb-20">
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} primaryColor={primaryColor} />
        
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <Dashboard systemInfo={systemInfo} systemHistory={systemHistory} predictions={predictions} primaryColor={primaryColor} />
          )}
          {activeTab === 'f22' && <F22Component primaryColor={primaryColor} />}
          {activeTab === 'chat' && (
            <ARAChat messages={chatMessages} setMessages={setChatMessages} loading={chatLoading}
              setLoading={setChatLoading} sessionId={sessionId} primaryColor={primaryColor} />
          )}
          {activeTab === 'ide' && <IDEComponent primaryColor={primaryColor} />}
          {activeTab === 'automation' && (
            <AutomationComponent rules={automationRules} setRules={setAutomationRules}
              alerts={alerts} setAlerts={setAlerts} primaryColor={primaryColor} />
          )}
          {activeTab === 'settings' && (
            <SettingsComponent settings={settings} setSettings={setSettings}
              primaryColor={primaryColor} setPrimaryColor={setPrimaryColor}
              backgroundImage={backgroundImage} setBackgroundImage={setBackgroundImage}
              backgroundEffect={backgroundEffect} setBackgroundEffect={setBackgroundEffect} />
          )}
        </AnimatePresence>
      </div>
      
      {/* Status Bar */}
      <div className="fixed bottom-0 left-0 right-0 card-glass border-t border-gray-900 px-6 py-3 flex items-center justify-between text-sm z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
            <span className="text-gray-400">Sistema Online</span>
          </div>
          <span className="text-gray-700">|</span>
          <span className="text-gray-400">
            CPU: <span style={{ color: primaryColor }}>{systemInfo?.cpu?.usage?.toFixed(1) || 0}%</span>
          </span>
          <span className="text-gray-400">
            RAM: <span className="text-green-400">{systemInfo?.memory?.percent?.toFixed(1) || 0}%</span>
          </span>
        </div>
        <div className="text-gray-600 font-mono text-xs">
          ARAOS 12 • ARA Active • F22 Ready
        </div>
      </div>
    </div>
  );
}

export default App;
