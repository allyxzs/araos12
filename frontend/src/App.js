import React, { useState, useEffect, useRef, useCallback, createContext, useContext } from "react";
import "@/App.css";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
// Monaco local (do node_modules) em vez do CDN: a IDE funciona offline.
// Sem isso, o editor travava em "Loading..." sem acesso à internet.
loader.config({ monaco });
import toast, { Toaster } from 'react-hot-toast';
import { 
  Monitor, Cpu, HardDrive, Activity, MessageSquare, Code, Settings, 
  Zap, Send, Trash2, Play, Bug, Sparkles, Brain, Bot, Terminal,
  TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle, Info,
  Palette, Bell, Plus, X, Clock, Search, Globe, Server, 
  Download, Eye, Radar, Target, Crosshair, Database, 
  Copy, Camera, Video, MapPin, Filter, Image, Upload, Link,
  LogIn, LogOut, User, Mail, Lock, Key, ExternalLink
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";
const API = `${BACKEND_URL}/api`;

// ===================== AUTH CONTEXT =====================
const AuthContext = createContext(null);

const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (error) {
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token, fetchUser]);

  const login = async (email, password) => {
    const response = await axios.post(`${API}/auth/login`, { email, password });
    const { access_token, user } = response.data;
    localStorage.setItem('token', access_token);
    setToken(access_token);
    setUser(user);
    return user;
  };

  const register = async (username, email, password) => {
    const response = await axios.post(`${API}/auth/register`, { username, email, password });
    const { access_token, user } = response.data;
    localStorage.setItem('token', access_token);
    setToken(access_token);
    setUser(user);
    return user;
  };

  const logout = async () => {
    // Invalida o token no servidor (na 12.0.0 o logout era só local e o
    // token continuava válido por 30 dias).
    if (token) {
      try {
        await axios.post(`${API}/auth/logout`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (error) { /* sem token válido, só limpa o estado local */ }
    }
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  const getAuthHeader = () => token ? { Authorization: `Bearer ${token}` } : {};

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, getAuthHeader, fetchUser }}>
      {children}
    </AuthContext.Provider>
  );
};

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
      
      if (scanning) {
        const sweepAngle = angleRef.current;
        
        for (let i = 0; i < 40; i++) {
          const trailAngle = sweepAngle - (i * 0.015);
          const alpha = (40 - i) / 40 * 0.4;
          ctx.beginPath();
          ctx.moveTo(centerX, centerY);
          ctx.lineTo(centerX + Math.cos(trailAngle) * radius, centerY + Math.sin(trailAngle) * radius);
          ctx.strokeStyle = `rgba(0, 255, 0, ${alpha})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + Math.cos(sweepAngle) * radius, centerY + Math.sin(sweepAngle) * radius);
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 20;
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        angleRef.current += 0.025;
      }
      
      targets.slice(0, 30).forEach((_, index) => {
        const targetAngle = (index / Math.max(targets.length, 1)) * Math.PI * 2 + angleRef.current * 0.05;
        const targetRadius = (0.2 + (index % 4) * 0.2) * radius;
        const x = centerX + Math.cos(targetAngle) * targetRadius;
        const y = centerY + Math.sin(targetAngle) * targetRadius;
        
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
      
      animationRef.current = requestAnimationFrame(drawRadar);
    };
    
    drawRadar();
    return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); };
  }, [targets, scanning]);
  
  return (
    <div className="relative">
      <canvas ref={canvasRef} width={300} height={300}
        className="rounded-full border-2 border-green-500/30"
        style={{ filter: 'drop-shadow(0 0 30px rgba(0, 255, 0, 0.4))' }} />
      {scanning && (
        <div className="absolute top-2 left-2 flex items-center gap-2 bg-black/80 px-2 py-1 rounded">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-green-500 text-xs font-mono">SCANNING</span>
        </div>
      )}
    </div>
  );
};

// ===================== AUTH MODAL =====================
const AuthModal = ({ isOpen, onClose }) => {
  const [mode, setMode] = useState('login');
  const [formData, setFormData] = useState({ username: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(formData.email, formData.password);
        toast.success('Login realizado com sucesso!');
      } else {
        await register(formData.username, formData.email, formData.password);
        toast.success('Conta criada com sucesso!');
      }
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erro ao processar');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        className="glass-card rounded-2xl p-8 max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">
            {mode === 'login' ? 'Entrar' : 'Criar Conta'}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="text-sm text-gray-400 mb-1 block">Nome de usuário</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                  className="w-full bg-black/50 border border-gray-800 rounded-xl pl-11 pr-4 py-3 text-white outline-none focus:border-green-500"
                  placeholder="Seu nome"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                className="w-full bg-black/50 border border-gray-800 rounded-xl pl-11 pr-4 py-3 text-white outline-none focus:border-green-500"
                placeholder="seu@email.com"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                className="w-full bg-black/50 border border-gray-800 rounded-xl pl-11 pr-4 py-3 text-white outline-none focus:border-green-500"
                placeholder="••••••"
                required
                minLength={6}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-green-500 text-black font-bold disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
            ) : (
              <>{mode === 'login' ? <LogIn className="w-5 h-5" /> : <User className="w-5 h-5" />}
              {mode === 'login' ? 'Entrar' : 'Criar Conta'}</>
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
            className="text-gray-400 hover:text-white text-sm"
          >
            {mode === 'login' ? 'Não tem conta? Criar uma' : 'Já tem conta? Entrar'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ===================== FOFA CONFIG MODAL =====================
const FOFAConfigModal = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const { getAuthHeader, fetchUser } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/fofa/configure`, { email, api_key: apiKey }, { headers: getAuthHeader() });
      toast.success('FOFA configurado com sucesso!');
      fetchUser();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erro ao configurar FOFA');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        className="glass-card rounded-2xl p-8 max-w-md w-full border border-green-500/30"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/20">
              <Key className="w-6 h-6 text-green-500" />
            </div>
            <h2 className="text-xl font-bold text-white">Configurar FOFA</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <p className="text-gray-400 text-sm mb-6">
          Para usar o scanner F22, configure suas credenciais FOFA.
          <a href="https://fofa.info" target="_blank" rel="noopener noreferrer" 
             className="text-green-400 hover:underline ml-1">
            Criar conta no FOFA →
          </a>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Email FOFA</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-black border border-green-500/30 rounded-xl px-4 py-3 text-green-400 font-mono outline-none focus:border-green-500"
              placeholder="seu@email.com"
              required
            />
          </div>

          <div>
            <label className="text-sm text-gray-400 mb-1 block">API Key</label>
            <input
              type="text"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full bg-black border border-green-500/30 rounded-xl px-4 py-3 text-green-400 font-mono outline-none focus:border-green-500"
              placeholder="xxxxxxxxxxxxxxxx"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-green-500 text-black font-bold disabled:opacity-50"
          >
            {loading ? 'Verificando...' : 'Salvar Configuração'}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
};

// ===================== NAVIGATION =====================
const Navigation = ({ activeTab, setActiveTab, primaryColor }) => {
  const { user, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  
  const tabs = [
    { id: 'dashboard', icon: Monitor, label: 'Dashboard' },
    { id: 'webcams', icon: Camera, label: 'Webcams' },
    { id: 'f22', icon: Radar, label: 'F22' },
    { id: 'chat', icon: MessageSquare, label: 'ARA' },
    { id: 'ide', icon: Code, label: 'IDE' },
    { id: 'automation', icon: Zap, label: 'Auto' },
    { id: 'settings', icon: Settings, label: 'Config' }
  ];
  
  return (
    <>
      <nav className="glass-card rounded-2xl p-2 mb-6 flex items-center justify-between">
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <motion.button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === tab.id ? 'text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
              style={activeTab === tab.id ? { backgroundColor: primaryColor, boxShadow: `0 0 20px ${primaryColor}50` } : {}}
              whileTap={{ scale: 0.98 }}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </motion.button>
          ))}
        </div>
        
        <div className="flex items-center gap-2 ml-2">
          {user ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400 hidden md:block">{user.username}</span>
              <button
                onClick={logout}
                className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-red-400"
                title="Sair"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAuthModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              <LogIn className="w-4 h-4" />
              <span className="hidden sm:inline">Entrar</span>
            </button>
          )}
        </div>
      </nav>
      
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  );
};

// ===================== DASHBOARD =====================
const Dashboard = ({ systemInfo, systemHistory, predictions, primaryColor }) => {
  const formatHistory = () => {
    if (!systemHistory?.length) return [];
    return systemHistory.slice(-20).map((h, i) => ({ time: i, cpu: h.cpu, memory: h.memory }));
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: primaryColor }}>ARAOS 12</h1>
          <p className="text-gray-500">Sistema Operacional com IA</p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs bg-green-500/20 text-green-400 border border-green-500/30">
          <Activity className="w-3 h-3 inline mr-1" />Online
        </span>
      </div>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'CPU', value: systemInfo?.cpu?.usage || 0, icon: Cpu, color: primaryColor },
          { title: 'RAM', value: systemInfo?.memory?.percent || 0, icon: Activity, color: '#00ff88' },
          { title: 'Disco', value: systemInfo?.disk?.percent || 0, icon: HardDrive, color: '#00ccff' },
          { title: 'Processos', value: systemInfo?.processes?.total || 0, icon: Terminal, color: '#ffcc00', suffix: '' },
        ].map((metric) => (
          <div key={metric.title} className="glass-card p-4 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <metric.icon className="w-4 h-4" style={{ color: metric.color }} />
              <span className="text-gray-400 text-sm">{metric.title}</span>
            </div>
            <div className="text-2xl font-bold" style={{ color: metric.value > 80 ? '#ff4444' : metric.color }}>
              {metric.value?.toFixed?.(1) || metric.value}{metric.suffix !== '' ? '%' : ''}
            </div>
          </div>
        ))}
      </div>
      
      <div className="glass-card rounded-xl p-4">
        <h3 className="text-white mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4" style={{ color: primaryColor }} />
          Monitoramento
        </h3>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formatHistory()}>
              <defs>
                <linearGradient id="cpuG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={primaryColor} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={primaryColor} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
              <XAxis dataKey="time" stroke="#333" />
              <YAxis stroke="#333" domain={[0, 100]} />
              <Tooltip contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #222' }} />
              <Area type="monotone" dataKey="cpu" stroke={primaryColor} fill="url(#cpuG)" name="CPU" />
              <Area type="monotone" dataKey="memory" stroke="#00ff88" fill="transparent" name="RAM" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
};

// ===================== WEBCAMS (SEPARATE) =====================
const WebcamsComponent = ({ primaryColor }) => {
  const [webcams, setWebcams] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [selectedWebcam, setSelectedWebcam] = useState(null);

  const loadFilters = useCallback(async () => {
    try {
      const [catRes, countryRes] = await Promise.all([
        axios.get(`${API}/webcams/categories`),
        axios.get(`${API}/webcams/countries`)
      ]);
      setCategories(catRes.data);
      setCountries(countryRes.data);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const loadWebcams = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('query', searchQuery);
      if (selectedCategory) params.append('category', selectedCategory);
      if (selectedCountry) params.append('country', selectedCountry);
      const response = await axios.get(`${API}/webcams?${params}`);
      setWebcams(response.data);
    } catch (error) {
      console.error(error);
    }
  }, [searchQuery, selectedCategory, selectedCountry]);

  useEffect(() => {
    loadFilters();
  }, [loadFilters]);

  useEffect(() => {
    const debounce = setTimeout(loadWebcams, 300);
    return () => clearTimeout(debounce);
  }, [loadWebcams]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl" style={{ backgroundColor: `${primaryColor}20` }}>
            <Camera className="w-6 h-6" style={{ color: primaryColor }} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Webcams ao Vivo</h1>
            <p className="text-gray-500 text-sm">{webcams.length} câmeras disponíveis</p>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por cidade, país ou local..."
              className="w-full bg-black/50 border border-gray-800 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-green-500"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none"
          >
            <option value="">Todas categorias</option>
            {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </select>
          <select
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none"
          >
            <option value="">Todos países</option>
            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Webcam Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {webcams.map((webcam) => (
          <motion.div
            key={webcam.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-xl overflow-hidden hover:border-green-500/50 transition-all cursor-pointer group"
            onClick={() => setSelectedWebcam(webcam)}
          >
            <div className="h-28 bg-gradient-to-br from-green-500/10 to-black flex items-center justify-center relative">
              <Video className="w-10 h-10 text-green-500/30 group-hover:text-green-500/50 transition-colors" />
              <div className="absolute top-2 right-2 px-2 py-0.5 bg-red-500 rounded text-xs text-white flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />LIVE
              </div>
            </div>
            <div className="p-3">
              <h4 className="text-white font-medium text-sm truncate">{webcam.name}</h4>
              <div className="flex items-center gap-1 mt-1 text-xs text-gray-500">
                <MapPin className="w-3 h-3" />{webcam.city}, {webcam.country}
              </div>
              <span className="inline-block mt-2 px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400">
                {webcam.category}
              </span>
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
            className="fixed inset-0 bg-black/95 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedWebcam(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="glass-card rounded-2xl p-6 max-w-2xl w-full"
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

              <div className="aspect-video bg-black rounded-xl mb-4 flex items-center justify-center">
                <div className="text-center">
                  <Video className="w-16 h-16 text-green-500/30 mx-auto mb-4" />
                  <a
                    href={selectedWebcam.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400"
                  >
                    <ExternalLink className="w-5 h-5" />Abrir Webcam
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="bg-black/50 rounded-lg p-3">
                  <span className="text-gray-500">Fonte</span>
                  <p className="text-white">{selectedWebcam.source}</p>
                </div>
                <div className="bg-black/50 rounded-lg p-3">
                  <span className="text-gray-500">Categoria</span>
                  <p className="text-white">{selectedWebcam.category}</p>
                </div>
                <div className="bg-black/50 rounded-lg p-3">
                  <span className="text-gray-500">Status</span>
                  <p className="text-green-400 flex items-center gap-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />Online
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ===================== F22 COMPONENT =====================
const F22Component = ({ primaryColor }) => {
  const { user, getAuthHeader } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [showFOFAConfig, setShowFOFAConfig] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      const response = await axios.get(`${API}/fofa/templates`);
      setTemplates(response.data);
    } catch (error) {
      console.error(error);
    }
  };

  const executeSearch = async () => {
    if (!query.trim()) {
      toast.error('Digite uma query');
      return;
    }

    if (!user?.fofa_configured) {
      setShowFOFAConfig(true);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.post(`${API}/fofa/search`, { query, size: 100 }, { headers: getAuthHeader() });
      if (response.data.error) {
        setError(response.data.error);
        toast.error(response.data.error);
      } else {
        setResults(response.data.results || []);
        setTotal(response.data.total || 0);
        toast.success(`${response.data.total} resultados`);
      }
    } catch (error) {
      const msg = error.response?.data?.detail || 'Erro na busca';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copiado!');
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-green-500/20 border border-green-500/30">
            <Radar className="w-6 h-6 text-green-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-green-500 font-mono">F22 SCANNER</h1>
            <p className="text-gray-500 text-sm">Mapeamento de Infraestrutura com FOFA</p>
          </div>
        </div>
        {user && (
          <button
            onClick={() => setShowFOFAConfig(true)}
            className={`px-4 py-2 rounded-lg font-mono text-sm ${
              user.fofa_configured 
                ? 'bg-green-500/20 text-green-400 border border-green-500/30' 
                : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
            }`}
          >
            <Key className="w-4 h-4 inline mr-2" />
            {user.fofa_configured ? 'FOFA Configurado' : 'Configurar FOFA'}
          </button>
        )}
      </div>

      {!user && (
        <div className="glass-card rounded-xl p-6 text-center border border-yellow-500/30">
          <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto mb-3" />
          <h3 className="text-white font-medium mb-2">Login Necessário</h3>
          <p className="text-gray-400 text-sm">Faça login e configure suas credenciais FOFA para usar o scanner.</p>
        </div>
      )}

      {user && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Radar */}
          <div className="glass-card rounded-xl p-4 flex flex-col items-center border border-green-500/20">
            <MilitaryRadar targets={results} scanning={loading} />
            <div className="mt-4 grid grid-cols-2 gap-4 w-full">
              <div className="bg-black/50 rounded-lg p-3 text-center">
                <div className="text-xl font-bold text-green-500 font-mono">{total}</div>
                <div className="text-xs text-gray-500">TOTAL</div>
              </div>
              <div className="bg-black/50 rounded-lg p-3 text-center">
                <div className="text-xl font-bold text-green-500 font-mono">{results.length}</div>
                <div className="text-xs text-gray-500">LOADED</div>
              </div>
            </div>
          </div>

          {/* Search & Results */}
          <div className="lg:col-span-2 space-y-4">
            <div className="glass-card rounded-xl p-4 border border-green-500/20">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && executeSearch()}
                  placeholder='server="nginx" && country="BR"'
                  className="flex-1 bg-black border border-green-500/30 rounded-xl px-4 py-3 text-green-400 font-mono placeholder-green-500/30 outline-none focus:border-green-500"
                />
                <button
                  onClick={executeSearch}
                  disabled={loading || !user?.fofa_configured}
                  className="px-6 py-3 rounded-xl bg-green-500 text-black font-bold font-mono disabled:opacity-50 flex items-center gap-2"
                >
                  {loading ? <Crosshair className="w-5 h-5 animate-spin" /> : <Crosshair className="w-5 h-5" />}
                  {loading ? 'SCANNING' : 'EXECUTE'}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {templates.slice(0, 6).map((tpl, i) => (
                  <button key={i} onClick={() => setQuery(tpl.query)}
                    className="px-3 py-1 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-mono hover:bg-green-500/20">
                    {tpl.name}
                  </button>
                ))}
              </div>

              {error && (
                <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-red-400 text-sm font-mono">{error}</p>
                </div>
              )}
            </div>

            <div className="glass-card rounded-xl p-4 border border-green-500/20 max-h-80 overflow-y-auto">
              {results.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Globe className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="font-mono text-sm">Aguardando query...</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {results.map((result, i) => (
                    <div key={i} className="p-3 bg-black/50 rounded-lg flex items-center justify-between group hover:bg-black/70">
                      <div>
                        <div className="flex items-center gap-2">
                          <Server className="w-4 h-4 text-green-500" />
                          <span className="text-green-400 font-mono text-sm">{result.host || result.ip}</span>
                          {result.port && <span className="px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400">:{result.port}</span>}
                        </div>
                        <div className="flex gap-1 mt-1">
                          {result.protocol && <span className="px-2 py-0.5 bg-blue-500/20 rounded text-xs text-blue-400">{result.protocol}</span>}
                          {result.country && <span className="px-2 py-0.5 bg-purple-500/20 rounded text-xs text-purple-400">{result.country}</span>}
                        </div>
                      </div>
                      <button onClick={() => copyToClipboard(`${result.ip}:${result.port}`)}
                        className="p-2 rounded opacity-0 group-hover:opacity-100 hover:bg-green-500/20">
                        <Copy className="w-4 h-4 text-green-500" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <FOFAConfigModal isOpen={showFOFAConfig} onClose={() => setShowFOFAConfig(false)} />
    </motion.div>
  );
};

// ===================== ARA CHAT =====================
const ARAChat = ({ primaryColor }) => {
  const { user, getAuthHeader } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMsg = { role: 'user', content: input, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await axios.post(`${API}/chat`, 
        { session_id: sessionId, message: input },
        { headers: getAuthHeader() }
      );
      const botMsg = { role: 'assistant', content: response.data.response, timestamp: new Date().toISOString() };
      setMessages(prev => [...prev, botMsg]);
      setSuggestions(response.data.suggestions || []);
    } catch (error) {
      toast.error('Erro ao enviar');
      setMessages(prev => [...prev, { role: 'assistant', content: 'Desculpe, houve um erro.', timestamp: new Date().toISOString() }]);
    } finally {
      setLoading(false);
    }
  };

  const clearMemory = async () => {
    if (!user) return;
    try {
      await axios.delete(`${API}/chat/memory`, { headers: getAuthHeader() });
      setMessages([]);
      toast.success('Memória limpa');
    } catch (error) {
      toast.error('Erro');
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-[calc(100vh-220px)] flex flex-col">
      <div className="glass-card rounded-xl p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl" style={{ backgroundColor: `${primaryColor}20` }}>
            <Bot className="w-6 h-6" style={{ color: primaryColor }} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">ARA</h2>
            <p className="text-xs text-gray-500">
              {user ? `Olá, ${user.username}! • Memória ativa` : 'Modo visitante'}
            </p>
          </div>
        </div>
        {user && (
          <button onClick={clearMemory} className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-red-400" title="Limpar memória">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 glass-card rounded-xl p-4 overflow-y-auto space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="p-4 rounded-full mb-3" style={{ backgroundColor: `${primaryColor}20` }}>
              <Sparkles className="w-8 h-8" style={{ color: primaryColor }} />
            </div>
            <h3 className="text-lg font-semibold text-white">Olá! Sou a ARA</h3>
            <p className="text-gray-500 text-sm max-w-sm">
              Sua assistente com IA. Posso pesquisar na internet, ajudar com código, 
              mostrar webcams e muito mais!
              {user && ' Lembro de nossas conversas 😊'}
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] p-3 rounded-xl ${msg.role === 'user' ? 'text-black' : 'glass-card text-gray-200'}`}
              style={msg.role === 'user' ? { backgroundColor: primaryColor } : {}}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-1">
                  <Bot className="w-3 h-3" style={{ color: primaryColor }} />
                  <span className="text-xs font-medium" style={{ color: primaryColor }}>ARA</span>
                </div>
              )}
              <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
            </div>
          </motion.div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="glass-card p-3 rounded-xl flex gap-1">
              {[0, 1, 2].map(i => (
                <div key={i} className="w-2 h-2 rounded-full animate-bounce" 
                  style={{ backgroundColor: primaryColor, animationDelay: `${i * 0.1}s` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {suggestions.length > 0 && (
        <div className="flex gap-2 my-3 flex-wrap">
          {suggestions.map((sug, i) => (
            <button key={i} onClick={() => setInput(sug)}
              className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-gray-300 text-xs">
              {sug}
            </button>
          ))}
        </div>
      )}

      <div className="glass-card rounded-xl p-3 flex gap-2 mt-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Digite sua mensagem..."
          className="flex-1 bg-black/50 rounded-lg px-4 py-2 text-white placeholder-gray-600 outline-none"
        />
        <button onClick={sendMessage} disabled={loading || !input.trim()}
          className="p-2 rounded-lg text-black disabled:opacity-50" style={{ backgroundColor: primaryColor }}>
          <Send className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
};

// ===================== IDE =====================
const IDEComponent = ({ primaryColor }) => {
  const [code, setCode] = useState(`# ARA IDE
def hello():
    print("Olá! Eu sou a ARA.")

hello()
`);
  const [language, setLanguage] = useState('python');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);

  const executeCode = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/code/execute`, { code, language });
      setOutput(response.data.output || 'Concluído');
      toast.success(response.data.success ? 'Executado!' : 'Erro');
    } catch (error) {
      setOutput('Erro');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-220px)]">
      <div className="glass-card rounded-xl p-4 flex flex-col">
        <div className="flex items-center gap-2 mb-3">
          <select value={language} onChange={(e) => setLanguage(e.target.value)}
            className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white text-sm outline-none">
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
          </select>
          <button onClick={executeCode} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 text-white text-sm disabled:opacity-50">
            <Play className="w-4 h-4" />Executar
          </button>
        </div>
        <div className="flex-1 rounded-lg overflow-hidden border border-gray-800 min-h-0">
          <Editor height="100%" language={language} value={code} onChange={(v) => setCode(v || '')} theme="vs-dark"
            options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, automaticLayout: true }} />
        </div>
        <div className="mt-3 p-3 bg-black rounded-lg font-mono text-sm max-h-24 overflow-y-auto border border-gray-800">
          <pre className="text-green-400">{output || '> Aguardando...'}</pre>
        </div>
      </div>
      <div className="glass-card rounded-xl p-4 flex flex-col items-center justify-center">
        <Brain className="w-12 h-12 mb-4" style={{ color: primaryColor, opacity: 0.5 }} />
        <p className="text-gray-500 text-center">Assistente de código disponível na aba ARA</p>
      </div>
    </motion.div>
  );
};

// ===================== AUTOMATION =====================
const AutomationComponent = ({ primaryColor }) => {
  const { user, getAuthHeader } = useAuth();
  const [rules, setRules] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', condition_type: 'cpu_usage', condition_value: 80, action_type: 'notify' });

  const loadRules = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/automation/rules`, { headers: getAuthHeader() });
      setRules(response.data);
    } catch (error) { console.error(error); }
  }, [getAuthHeader]);

  useEffect(() => {
    if (user) loadRules();
  }, [user, loadRules]);

  const createRule = async () => {
    try {
      await axios.post(`${API}/automation/rules`, formData, { headers: getAuthHeader() });
      toast.success('Regra criada!');
      loadRules();
      setShowForm(false);
      setFormData({ name: '', condition_type: 'cpu_usage', condition_value: 80, action_type: 'notify' });
    } catch (error) {
      toast.error('Erro');
    }
  };

  const deleteRule = async (id) => {
    try {
      await axios.delete(`${API}/automation/rules/${id}`, { headers: getAuthHeader() });
      toast.success('Excluída');
      loadRules();
    } catch (error) { toast.error('Erro'); }
  };

  if (!user) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card rounded-xl p-8 text-center">
        <Zap className="w-12 h-12 mx-auto mb-4" style={{ color: primaryColor, opacity: 0.5 }} />
        <h3 className="text-white font-medium mb-2">Login necessário</h3>
        <p className="text-gray-500">Faça login para criar regras de automação.</p>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Zap className="w-5 h-5" style={{ color: primaryColor }} />Automação
        </h1>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 rounded-lg text-black" style={{ backgroundColor: primaryColor }}>
          {showForm ? <X className="w-4 h-4 inline" /> : <Plus className="w-4 h-4 inline" />} {showForm ? 'Cancelar' : 'Nova'}
        </button>
      </div>

      {showForm && (
        <div className="glass-card rounded-xl p-4 space-y-3">
          <input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})}
            placeholder="Nome" className="w-full bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none" />
          <div className="grid grid-cols-3 gap-2">
            <select value={formData.condition_type} onChange={(e) => setFormData({...formData, condition_type: e.target.value})}
              className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none">
              <option value="cpu_usage">CPU</option>
              <option value="memory_usage">RAM</option>
            </select>
            <input type="number" value={formData.condition_value} onChange={(e) => setFormData({...formData, condition_value: parseFloat(e.target.value)})}
              className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none" />
            <select value={formData.action_type} onChange={(e) => setFormData({...formData, action_type: e.target.value})}
              className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white outline-none">
              <option value="notify">Notificar</option>
            </select>
          </div>
          <button onClick={createRule} disabled={!formData.name} className="px-4 py-2 rounded-lg bg-green-600 text-white disabled:opacity-50">Criar</button>
        </div>
      )}

      <div className="glass-card rounded-xl p-4">
        {rules.length === 0 ? (
          <p className="text-gray-500 text-center py-4">Nenhuma regra</p>
        ) : (
          <div className="space-y-2">
            {rules.map((rule) => (
              <div key={rule.id} className="flex items-center justify-between p-3 bg-black/50 rounded-lg group">
                <div>
                  <p className="text-white font-medium">{rule.name}</p>
                  <p className="text-xs text-gray-500">{rule.condition_type} &gt; {rule.condition_value}%</p>
                </div>
                <button onClick={() => deleteRule(rule.id)} className="p-2 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

// ===================== SETTINGS =====================
const SettingsComponent = ({ settings, setSettings, primaryColor, setPrimaryColor, backgroundImage, setBackgroundImage, backgroundEffect, setBackgroundEffect, status }) => {
  const { getAuthHeader } = useAuth();
  const [localSettings, setLocalSettings] = useState(settings);
  const [wallpaperUrl, setWallpaperUrl] = useState('');

  const colors = [
    '#00ff00', '#ff0000', '#00ffff', '#ff00ff', '#ffff00', '#ff6600', '#6a5af9', '#00ff88', '#ff3366', '#3399ff'
  ];

  const effects = [
    { id: 'none', name: 'Nenhum' },
    { id: 'glass', name: 'Vidro Fosco' },
    { id: 'liquid-glass', name: 'Liquid Glass' },
    { id: 'blur', name: 'Blur Intenso' },
    { id: 'gradient', name: 'Gradiente' },
  ];

  const saveSettings = async () => {
    try {
      await axios.put(`${API}/settings`, { ...localSettings, background_image: backgroundImage, background_effect: backgroundEffect }, { headers: getAuthHeader() });
      setSettings(localSettings);
      setPrimaryColor(localSettings.primary_color);
      toast.success('Salvo!');
    } catch (error) {
      toast.error('Erro');
    }
  };

  const applyWallpaper = async () => {
    if (!wallpaperUrl.trim()) return;
    try {
      await axios.post(`${API}/settings/wallpaper`, { url: wallpaperUrl }, { headers: getAuthHeader() });
      setBackgroundImage(wallpaperUrl);
      setWallpaperUrl('');
      toast.success('Wallpaper aplicado!');
    } catch (error) {
      toast.error('Erro');
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <h1 className="text-xl font-bold text-white flex items-center gap-2">
        <Settings className="w-5 h-5 text-gray-400" />Configurações
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-xl p-4">
          <h3 className="text-white mb-3 flex items-center gap-2">
            <Palette className="w-4 h-4" style={{ color: primaryColor }} />Cor do Tema
          </h3>
          <div className="grid grid-cols-5 gap-2">
            {colors.map((color) => (
              <button key={color} onClick={() => setLocalSettings({...localSettings, primary_color: color})}
                className={`aspect-square rounded-lg ${localSettings.primary_color === color ? 'ring-2 ring-white' : ''}`}
                style={{ backgroundColor: color }} />
            ))}
          </div>
        </div>

        <div className="glass-card rounded-xl p-4">
          <h3 className="text-white mb-3 flex items-center gap-2">
            <Image className="w-4 h-4 text-blue-400" />Wallpaper
          </h3>
          <div className="flex gap-2">
            <input type="text" value={wallpaperUrl} onChange={(e) => setWallpaperUrl(e.target.value)}
              placeholder="URL da imagem" className="flex-1 bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-white text-sm outline-none" />
            <button onClick={applyWallpaper} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm">Aplicar</button>
          </div>
          {backgroundImage && (
            <button onClick={() => setBackgroundImage('')} className="mt-2 text-red-400 text-xs">Remover wallpaper</button>
          )}
        </div>

        <div className="glass-card rounded-xl p-4">
          <h3 className="text-white mb-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />Efeito de Fundo
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {effects.map((effect) => (
              <button key={effect.id} onClick={() => setBackgroundEffect(effect.id)}
                className={`p-3 rounded-lg border text-sm ${backgroundEffect === effect.id ? 'border-purple-500 bg-purple-500/20 text-purple-400' : 'border-gray-800 text-gray-400'}`}>
                {effect.name}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-xl p-4">
          <h3 className="text-white mb-3 flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-400" />Sobre
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-400">Versão</span><span className="text-white">12.1.0</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Assistente</span><span className="text-white">{status?.assistant === 'gpt-4o-mini' ? 'ARA (GPT-4o)' : 'ARA (local)'}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Modo</span><span className="text-white">{status?.mode === 'full' ? 'Completo' : 'Local (sem serviços externos)'}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Webcams</span><span className="text-white">30 câmeras</span></div>
          </div>
        </div>
      </div>

      <button onClick={saveSettings} className="px-6 py-3 rounded-xl text-black font-medium" style={{ backgroundColor: primaryColor }}>
        Salvar Configurações
      </button>
    </motion.div>
  );
};

// ===================== MAIN APP =====================
function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [systemInfo, setSystemInfo] = useState(null);
  const [systemHistory, setSystemHistory] = useState([]);
  const [predictions, setPredictions] = useState(null);
  const [settings, setSettings] = useState({ primary_color: '#00ff00' });
  const [primaryColor, setPrimaryColor] = useState('#00ff00');
  const [backgroundImage, setBackgroundImage] = useState('');
  const [backgroundEffect, setBackgroundEffect] = useState('liquid-glass');
  const [status, setStatus] = useState(null);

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
      } catch (error) { console.error(error); }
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
      } catch (error) { console.error(error); }
    };
    const loadStatus = async () => {
      try {
        const response = await axios.get(`${API}/status`);
        setStatus(response.data);
      } catch (error) { console.error(error); }
    };
    loadSettings();
    loadStatus();
  }, []);

  const getEffectClass = () => {
    switch (backgroundEffect) {
      case 'glass': return 'effect-glass';
      case 'liquid-glass': return 'effect-liquid-glass';
      case 'blur': return 'effect-blur';
      case 'gradient': return 'effect-gradient';
      default: return '';
    }
  };

  return (
    <AuthProvider>
      <div className={`min-h-screen bg-black text-white ${getEffectClass()}`}
        style={backgroundImage ? { backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' } : {}}>
        
        <Toaster position="top-right" toastOptions={{ style: { background: '#0a0a0a', color: '#fff', border: '1px solid #222' } }} />
        
        {/* Overlay */}
        <div className="fixed inset-0 pointer-events-none z-0" style={{
          background: backgroundImage ? 'rgba(0,0,0,0.75)' : `radial-gradient(ellipse at top, ${primaryColor}08, transparent 50%), radial-gradient(ellipse at bottom, ${primaryColor}08, transparent 50%)`
        }} />

        {/* Content */}
        <div className="relative z-10 container mx-auto px-4 py-4 max-w-7xl pb-16">
          <Navigation activeTab={activeTab} setActiveTab={setActiveTab} primaryColor={primaryColor} />

          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && <Dashboard systemInfo={systemInfo} systemHistory={systemHistory} predictions={predictions} primaryColor={primaryColor} />}
            {activeTab === 'webcams' && <WebcamsComponent primaryColor={primaryColor} />}
            {activeTab === 'f22' && <F22Component primaryColor={primaryColor} />}
            {activeTab === 'chat' && <ARAChat primaryColor={primaryColor} />}
            {activeTab === 'ide' && <IDEComponent primaryColor={primaryColor} />}
            {activeTab === 'automation' && <AutomationComponent primaryColor={primaryColor} />}
            {activeTab === 'settings' && (
              <SettingsComponent settings={settings} setSettings={setSettings} primaryColor={primaryColor}
                setPrimaryColor={setPrimaryColor} backgroundImage={backgroundImage} setBackgroundImage={setBackgroundImage}
                backgroundEffect={backgroundEffect} setBackgroundEffect={setBackgroundEffect} status={status} />
            )}
          </AnimatePresence>
        </div>

        {/* Status Bar */}
        <div className="fixed bottom-0 left-0 right-0 glass-card border-t border-gray-900 px-4 py-2 flex items-center justify-between text-xs z-50">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
              <span className="text-gray-400">Online</span>
            </div>
            <span className="text-gray-400">CPU: <span style={{ color: primaryColor }}>{systemInfo?.cpu?.usage?.toFixed(1) || 0}%</span></span>
            <span className="text-gray-400">RAM: <span className="text-green-400">{systemInfo?.memory?.percent?.toFixed(1) || 0}%</span></span>
          </div>
          <span className="text-gray-600">ARAOS 12 • ARA</span>
        </div>
      </div>
    </AuthProvider>
  );
}

export default App;
