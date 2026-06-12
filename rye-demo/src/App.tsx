import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  LayoutDashboard, 
  FileText, 
  Receipt, 
  Users, 
  Settings, 
  RefreshCw, 
  Plus, 
  ArrowUpRight, 
  ArrowDownRight,
  Wifi,
  WifiOff,
  Database,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  CreditCard,
  DollarSign,
  Server,
  Lock,
  Mail,
  User as UserIcon,
  LogIn,
  ArrowRight,
  Download,
  Filter,
  Send,
  UserPlus,
  Sparkles,
  Bell,
  UserCheck,
  ShieldCheck,
  LogOut,
  PowerOff,
  Phone,
  Building,
  Calendar,
  MessageSquare,
  Clock,
  Activity,
  TrendingUp,
  TrendingDown,
  Zap,
  BookOpen,
  Command,
  ArrowUp,
  Moon,
  History,
  ChevronLeft,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { io } from 'socket.io-client';
import axios from 'axios';
import { formatCurrency } from './lib/utils';
import { db } from './lib/db';

// --- CONFIG ---
const COUNTRIES = [
  { code: '+91', flag: '🇮🇳', name: 'India' },
  { code: '+1', flag: '🇺🇸', name: 'USA' },
  { code: '+44', flag: '🇬🇧', name: 'UK' },
  { code: '+971', flag: '🇦🇪', name: 'UAE' },
  { code: '+1', flag: '🇨🇦', name: 'Canada' },
];

const BACKEND_URL = 'http://localhost:3001';

// --- AXIOS INTERCEPTOR ---
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('rye_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// --- COMPONENTS ---

const StatCard = ({ title, value, change, icon: Icon, color, loading, data = [] }: any) => (
  <div className="glass-card overflow-hidden relative group">
    {loading && <div className="absolute inset-0 bg-rye-surface-2/30 backdrop-blur-[1px] flex items-center justify-center z-10"><RefreshCw className="animate-spin text-rye-accent" size={16} /></div>}
    
    <div className="flex justify-between items-start relative z-1">
      <div className={`p-2 rounded-lg bg-opacity-10 transition-colors group-hover:bg-opacity-20`} style={{ backgroundColor: `${color}20` }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${change >= 0 ? 'text-rye-success' : 'text-rye-danger'}`}>
        {change >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
        {Math.abs(change)}%
      </div>
    </div>
    
    <div className="mt-4 mb-1">
       <div className="text-rye-text-muted text-[10px] font-bold uppercase tracking-widest">{title}</div>
       <div className="text-2xl font-bold font-display">{value}</div>
    </div>

    {/* Sparkline */}
    <div className="h-12 w-full mt-2 -mx-6 opacity-50 group-hover:opacity-100 transition-opacity">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data.length ? data : [
          { v: 10 }, { v: 15 }, { v: 12 }, { v: 18 }, { v: 16 }, { v: 20 }, { v: 19 }
        ]}>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.1} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </div>
);

const QboDataTable = ({ title, data, columns, onRefresh, loading }: any) => {
  const [searchTerm, setSearchTerm] = useState('');

  const deepSearch = (obj: any, term: string): boolean => {
    if (!obj || !term) return true;
    const lowerTerm = term.toLowerCase();
    
    const search = (current: any): boolean => {
      if (current === null || current === undefined) return false;
      if (typeof current === 'string' || typeof current === 'number' || typeof current === 'boolean') {
        return String(current).toLowerCase().includes(lowerTerm);
      }
      if (Array.isArray(current)) {
        return current.some(item => search(item));
      }
      if (typeof current === 'object') {
        return Object.values(current).some(val => search(val));
      }
      return false;
    };
    
    return search(obj);
  };

  const filteredData = data.filter((item: any) => deepSearch(item, searchTerm));

  const statusColors: any = {
    'Paid': 'bg-rye-success/10 text-rye-success',
    'Sent': 'bg-rye-accent/10 text-rye-accent',
    'Overdue': 'bg-rye-danger/10 text-rye-danger',
    'Pending': 'bg-rye-warning/10 text-rye-warning',
    'Partial': 'bg-rye-warning/10 text-rye-warning',
    'Pending Sync': 'bg-rye-warning/15 text-rye-warning border border-rye-warning/20 animate-pulse',
  };

  return (
    <div className="bg-rye-surface-2/30 border border-rye-border rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider border-b border-rye-border bg-rye-bg/50">
              {columns.map((col: any) => (
                <th key={col.key} className="py-3 px-6">{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(5).fill(0).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {columns.map((col: any) => (
                    <td key={col.key} className="py-4 px-6">
                      <div className="h-4 bg-rye-surface-2 rounded w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : filteredData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-20 text-center text-rye-text-muted italic">
                  {searchTerm ? 'No matches found for your search.' : 'No data fetched from QuickBooks yet.'}
                </td>
              </tr>
            ) : (
              filteredData.map((item: any, idx: number) => {
                const isFirst = idx === 0;
                
                return (
                  <motion.tr 
                    key={idx} 
                    className={`border-b border-rye-border/50 last:border-none hover:bg-rye-surface-2/50 transition-all group relative cursor-pointer ${isFirst ? 'ring-1 ring-inset ring-rye-success/50 bg-rye-success/[0.02]' : ''}`}
                  >
                    {columns.map((col: any) => (
                      <td key={col.key} className="py-4 px-6 text-sm">
                        {col.key === 'Status' || col.label === 'Status' ? (
                          <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${statusColors[col.render ? col.render(item) : item[col.key]] || 'bg-rye-surface-2 text-rye-text-muted'}`}>
                            {col.render ? col.render(item) : item[col.key]}
                          </span>
                        ) : (
                          <div className="text-rye-text-secondary group-hover:text-white transition-colors">
                            {col.render ? col.render(item) : item[col.key]}
                          </div>
                        )}
                      </td>
                    ))}
                  </motion.tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer */}
      <div className="border-t border-rye-border p-4 bg-rye-bg/50 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="text-xs text-rye-text-muted">
            <span className="text-white font-bold">{filteredData.length}</span> {title.toLowerCase()}
          </div>
          <div className="text-[10px] text-rye-text-muted uppercase tracking-widest">
            Showing <span className="text-white">1</span> to <span className="text-white">{filteredData.length}</span> of <span className="text-white">{data.length}</span> results
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-4 text-[10px] text-rye-text-muted uppercase tracking-widest">
            <span>Navigate: <span className="text-white font-bold ml-1">↑ ↓</span></span>
            <span>Multi-select: <span className="text-white font-bold ml-1">Shift + ↑ ↓</span></span>
            <span>Select all: <span className="text-white font-bold ml-1">Ctrl + A / ⌘ + A</span></span>
            <span>Export: <span className="text-white font-bold ml-1">Ctrl + Shift + E / ⌘ + ⇧ + E</span></span>
          </div>
          <div className="flex items-center gap-1">
             <button className="p-1 hover:text-white transition-colors text-rye-text-muted"><ChevronLeft size={16} /></button>
             <button className="p-1 hover:text-white transition-colors text-rye-text-muted"><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
};

const Modal = ({ title, children, onClose, maxWidth = 'max-w-lg', formId }: any) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} 
    />
    <motion.div 
      initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
      className={`bg-rye-surface-1 ${maxWidth} w-full !p-0 overflow-hidden relative z-10 border border-rye-border shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-2xl`}
    >
      <div className="flex justify-between items-center px-6 py-4 border-b border-rye-border bg-rye-surface-2/50">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-bold font-display text-white">{title}</h3>
          <span className="text-[10px] font-bold text-rye-text-muted px-1.5 py-0.5 rounded border border-rye-border uppercase">Draft</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[10px] text-rye-text-muted uppercase tracking-widest border-r border-rye-border pr-4">
            <span>Close: <span className="text-white font-bold ml-1">Esc</span></span>
            <span>Save: <span className="text-white font-bold ml-1">Ctrl + S</span></span>
          </div>
          <button onClick={onClose} className="text-rye-text-muted hover:text-white transition-colors p-1 hover:bg-rye-surface-2 rounded-lg">
            <X size={20} />
          </button>
        </div>
      </div>
      <div className="p-8">
        <div className="mb-6 flex items-center justify-between">
           <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-rye-accent" />
              <span className="text-xs text-rye-text-muted uppercase tracking-widest font-bold">* Compulsory Fields</span>
           </div>
           <button type="button" className="text-[10px] font-bold text-rye-accent uppercase hover:underline">Duplicate Entry</button>
        </div>
        {children}
      </div>
      <div className="px-8 py-4 bg-rye-surface-2/30 border-t border-rye-border flex justify-end gap-3">
         <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-bold text-rye-text-muted hover:text-white transition-colors">Cancel</button>
         <button type="submit" form={formId} className="btn-primary py-2 px-6 text-sm">Save Transaction</button>
      </div>
    </motion.div>
  </div>
);

const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel, type = 'warning' }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-card max-w-md w-full !p-8 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-rye-border text-center space-y-6 rounded-2xl"
      >
        <div className="flex justify-center">
          <div className={`p-4 rounded-full ${type === 'danger' ? 'bg-rye-danger/10 text-rye-danger border-rye-danger/20' : 'bg-rye-warning/10 text-rye-warning border-rye-warning/20'} border`}>
            <AlertTriangle size={32} />
          </div>
        </div>
        
        <div className="space-y-2">
          <h3 className="text-xl font-bold font-display text-white">{title}</h3>
          <p className="text-sm text-rye-text-secondary leading-relaxed">{message}</p>
        </div>

        <div className="flex gap-4">
          <button 
            type="button"
            onClick={onCancel}
            className="btn-secondary py-3 flex-1 text-sm font-bold border border-rye-border hover:bg-rye-surface-2 transition-all"
          >
            Cancel
          </button>
          <button 
            type="button"
            onClick={onConfirm}
            className={`py-3 flex-1 rounded-xl text-sm font-bold text-white transition-all shadow-lg ${
              type === 'danger' 
                ? 'bg-rye-danger hover:brightness-110 shadow-rye-danger/20' 
                : 'bg-rye-accent hover:brightness-110 shadow-rye-accent/20'
            }`}
          >
            Confirm
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const Toast = ({ message, type, onClose }: any) => (
  <motion.div 
    initial={{ opacity: 0, x: 100 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 100 }}
    className={`fixed bottom-8 right-8 z-[200] p-4 rounded-xl border flex items-center gap-3 shadow-2xl glass ${
      type === 'success' ? 'border-rye-success/30 text-rye-success shadow-[0_0_20px_rgba(52,211,153,0.2)]' : 'border-rye-danger/30 text-rye-danger shadow-[0_0_20px_rgba(248,113,113,0.2)]'
    }`}
  >
    {type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
    <span className="font-bold text-sm text-white">{message}</span>
    <button onClick={onClose} className="ml-2 text-rye-text-muted hover:text-white"><X size={16} /></button>
  </motion.div>
);

const downloadCSV = (data: any[], columns: any[], filename: string) => {
  const headers = columns.map(col => col.label).join(',');
  const rows = data.map(item => {
    return columns.map(col => {
      let val = col.render ? col.render(item) : item[col.key];
      // Clean value for CSV (remove HTML tags if any, handle objects)
      if (typeof val === 'object') val = JSON.stringify(val);
      if (React.isValidElement(val)) {
         // Basic text extraction for React elements (like badges)
         val = (val as any).props?.children || '';
         if (Array.isArray(val)) val = val.join('');
      }
      val = String(val).replace(/"/g, '""');
      return `"${val}"`;
    }).join(',');
  });
  
  const csvContent = [headers, ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// --- HELPERS ---

const InputField = ({ label, icon: Icon, ...props }: any) => (
  <div className="space-y-2">
    <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">{label}</label>
    <div className="relative">
      <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
      <input 
        {...props}
        readOnly
        onFocus={(e) => e.target.readOnly = false}
        onBlur={(e) => e.target.readOnly = true}
        autoComplete="new-password"
        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none transition-all placeholder:text-rye-text-muted/50"
      />
    </div>
  </div>
);

// --- STAGE: WELCOME ---

const WelcomeStage = ({ onStart }: any) => {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-rye-bg relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-rye-accent/10 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-rye-success/5 blur-[120px] rounded-full" />
      
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -30 }}
        className="max-w-2xl w-full text-center relative z-10"
      >
        <div className="flex justify-center mb-8">
          <div className="p-4 rounded-2xl bg-rye-accent shadow-[0_0_40px_rgba(79,158,248,0.4)]">
            <RefreshCw size={40} className="text-white animate-spin-slow" />
          </div>
        </div>
        
        <h1 className="text-5xl md:text-6xl font-bold font-display mb-6 tracking-tight">
          Accelerate Your <span className="bg-gradient-to-r from-rye-accent to-rye-success bg-clip-text text-transparent">FinOps</span>
        </h1>
        
        <p className="text-xl text-rye-text-secondary mb-12 leading-relaxed">
          The next-generation bidirectional sync between your platform and QuickBooks Online. 
          Real-time automation, enterprise security, and effortless integration.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button 
            onClick={() => onStart(false)}
            className="btn-primary py-4 px-10 text-lg shadow-[0_10px_30px_rgba(79,158,248,0.3)] hover:translate-y-[-2px] transition-all"
          >
            Get Started <ArrowRight size={20} />
          </button>
          <button 
            onClick={() => onStart(true)}
            className="btn-secondary py-4 px-10 text-lg border-rye-border/50 hover:bg-rye-surface-2 transition-all"
          >
            Sign In
          </button>
        </div>
        
        <div className="mt-20 grid grid-cols-3 gap-8 pt-10 border-t border-rye-border/30">
          <div>
            <div className="text-2xl font-bold text-white mb-1">10k+</div>
            <div className="text-xs text-rye-text-muted uppercase tracking-widest font-bold">Syncs Today</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-white mb-1">99.9%</div>
            <div className="text-xs text-rye-text-muted uppercase tracking-widest font-bold">Uptime</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-white mb-1">256-bit</div>
            <div className="text-xs text-rye-text-muted uppercase tracking-widest font-bold">Encryption</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// --- STAGE: AUTH ---

const AuthStage = ({ initialIsLogin, onAuthSuccess }: any) => {
  const [isLogin, setIsLogin] = useState(initialIsLogin);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [template, setTemplate] = useState('SAAS');
  const [error, setError] = useState('');

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const payload = isLogin ? { email, password } : { email, password, name, template };
      
      const response = await axios.post(`${BACKEND_URL}${endpoint}`, payload);
      const { access_token, user } = response.data;
      
      localStorage.setItem('rye_user', JSON.stringify(user));
      localStorage.setItem('rye_token', access_token);
      if (user.connected) {
        localStorage.setItem('rye_connected', 'true');
      } else {
        localStorage.removeItem('rye_connected');
      }
      
      onAuthSuccess(!!user.connected);
    } catch (err: any) {
      console.error('Auth error:', err);
      const msg = err.response?.data?.message || 'Authentication failed. Please check your credentials.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-rye-bg relative">
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-rye-accent/5 blur-[150px] rounded-full" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        className="glass-card max-w-md w-full !p-8 shadow-[0_20px_50px_rgba(0,0,0,0.3)] relative z-10 border-rye-accent/20"
      >
        <div className="text-center mb-10">
          <div className="inline-flex p-3 rounded-xl bg-rye-accent/10 text-rye-accent mb-4 border border-rye-accent/20">
            <Lock size={24} />
          </div>
          <h2 className="text-3xl font-bold font-display">{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
          <p className="text-rye-text-muted mt-2 text-sm">Secure access to your financial dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isLogin && (
            <>
              <InputField 
                label="Full Name" icon={UserIcon} type="text" placeholder="John Doe" 
                value={name} onChange={(e: any) => setName(e.target.value)} required
              />
              <div className="space-y-2">
                <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Business Template</label>
                <div className="relative">
                  <Building className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                  <select
                    value={template}
                    onChange={(e) => setTemplate(e.target.value)}
                    className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-10 focus:border-rye-accent outline-none transition-all text-white text-sm appearance-none cursor-pointer font-medium"
                  >
                    <option value="SAAS">SaaS Startup (Cloud, Subscriptions)</option>
                    <option value="ECOMMERCE">E-commerce Store (Logistics, Wholesale)</option>
                    <option value="SERVICES">Professional Services (Consulting, Milestones)</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-rye-text-muted">
                    <ChevronRight size={16} className="rotate-90" />
                  </div>
                </div>
              </div>
            </>
          )}
          
          <InputField 
            label="Email Address" icon={Mail} type="email" placeholder="name@company.com" 
            value={email} onChange={(e: any) => setEmail(e.target.value)} required
          />
          
          <InputField 
            label="Security Password" icon={Lock} type="password" placeholder="••••••••" 
            value={password} onChange={(e: any) => setPassword(e.target.value)} required
          />

          {error && (
            <div className="p-3 rounded-lg bg-rye-danger/10 border border-rye-danger/20 text-rye-danger text-xs flex items-center gap-2">
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <button 
            type="submit" disabled={loading}
            className="btn-primary w-full py-4 text-sm font-bold shadow-lg shadow-rye-accent/20 mt-4"
          >
            {loading ? <RefreshCw className="animate-spin" size={18} /> : (isLogin ? 'Sign In to Dashboard' : 'Create Your Account')}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-rye-border text-center">
          <p className="text-sm text-rye-text-muted">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{' '}
            <button 
              onClick={() => setIsLogin(!isLogin)}
              className="text-rye-accent font-bold hover:underline"
            >
              {isLogin ? 'Sign Up' : 'Log In'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

// --- STAGE: CONNECT ---

const ConnectStage = () => {
  const [connecting, setConnecting] = useState(false);
  
  const handleConnect = () => {
    setConnecting(true);
    // Redirect to backend OAuth flow
    const token = localStorage.getItem('rye_token');
    window.location.href = `${BACKEND_URL}/auth/qbo/connect?token=${token}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-rye-bg relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(79,158,248,0.05)_0%,transparent_70%)]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="glass-card max-w-xl w-full !p-12 text-center border-rye-accent/30 shadow-[0_0_80px_rgba(79,158,248,0.1)]"
      >
        <div className="flex items-center justify-center gap-6 mb-12">
          <div className="w-16 h-16 rounded-2xl bg-rye-accent flex items-center justify-center text-white shadow-xl shadow-rye-accent/30">
            <RefreshCw size={32} />
          </div>
          <div className="h-px w-12 bg-rye-border relative">
            <Sparkles className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-rye-accent/50" size={12} />
          </div>
          <div className="w-16 h-16 rounded-2xl bg-white p-3 shadow-xl">
             <img src="https://quickbooks.intuit.com/oidam/intuit/ic/en_us/quickbooks/logos/qbo_logo_horizontal.png" alt="QBO" className="w-full h-full object-contain" />
          </div>
        </div>

        <h2 className="text-4xl font-bold font-display mb-4 tracking-tight">Connect to <span className="text-rye-accent">QuickBooks</span></h2>
        <p className="text-rye-text-secondary mb-10 text-lg leading-relaxed">
          Unlock the power of real-time financial data. Connect your QuickBooks Online account to synchronize invoices, customers, and financial reports instantly.
        </p>

        <div className="space-y-6">
          <button 
            onClick={handleConnect}
            disabled={connecting}
            className="btn-primary w-full py-5 text-lg font-bold shadow-xl shadow-rye-accent/30 group relative overflow-hidden"
          >
            {connecting ? (
              <RefreshCw className="animate-spin" size={24} />
            ) : (
              <span className="flex items-center justify-center gap-3">
                Authorize Integration <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </span>
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
          </button>
          
          <div className="flex items-center justify-center gap-6 pt-4">
             <div className="flex items-center gap-2 text-xs font-bold text-rye-text-muted uppercase tracking-widest">
                <Lock size={14} /> Encrypted
             </div>
             <div className="w-1 h-1 rounded-full bg-rye-border" />
             <div className="flex items-center gap-2 text-xs font-bold text-rye-text-muted uppercase tracking-widest">
                <ShieldCheck size={14} /> OAuth 2.0
             </div>
             <div className="w-1 h-1 rounded-full bg-rye-border" />
             <div className="flex items-center gap-2 text-xs font-bold text-rye-text-muted uppercase tracking-widest">
                <UserCheck size={14} /> ISO 27001
             </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// --- MAIN DASHBOARD ---

const DashboardStage = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isOffline, setIsOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncStep, setSyncStep] = useState('Standby');
  const [backendStatus, setBackendStatus] = useState('Connecting...');
  const [user, setUser] = useState<any>(null);
  
  // Data States
  const [invoices, setInvoices] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [journalEntries, setJournalEntries] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({
    totalReceivable: 0,
    totalPayable: 0,
    cashOnHand: 0,
    revenueData: [{ name: 'N/A', value: 0 }]
  });
  const [loadingData, setLoadingData] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [settingsTemplate, setSettingsTemplate] = useState('SAAS');

  const loadFromCache = async () => {
    try {
      const cachedInvoices = await db.invoices.toArray();
      const cachedBills = await db.bills.toArray();
      const cachedCustomers = await db.customers.toArray();
      const cachedVendors = await db.vendors.toArray();
      const cachedAccounts = await db.accounts.toArray();

      setInvoices(cachedInvoices.map(inv => ({
        Id: inv.id,
        qboId: inv.qboId,
        docNumber: inv.docNumber,
        DocNumber: inv.docNumber,
        customerName: inv.customerName,
        CustomerRef: { name: inv.customerName, value: inv.customerId },
        TxnDate: inv.txnDate,
        txnDate: inv.txnDate,
        DueDate: inv.dueDate,
        dueDate: inv.dueDate,
        TotalAmt: inv.totalAmount,
        totalAmount: inv.totalAmount,
        Balance: inv.balance,
        balance: inv.balance,
        status: inv.status,
        syncStatus: inv.syncStatus,
        memo: inv.memo,
        privateNote: inv.privateNote
      })));

      setBills(cachedBills.map(b => ({
        Id: b.id,
        qboId: b.qboId,
        docNumber: b.docNumber,
        DocNumber: b.docNumber,
        vendorName: b.vendorName,
        VendorRef: { name: b.vendorName, value: b.vendorId },
        TxnDate: b.txnDate,
        txnDate: b.txnDate,
        DueDate: b.dueDate,
        dueDate: b.dueDate,
        TotalAmt: b.totalAmount,
        totalAmount: b.totalAmount,
        Balance: b.balance,
        balance: b.balance,
        status: b.status,
        syncStatus: b.syncStatus,
        memo: b.memo,
        privateNote: b.privateNote
      })));

      setCustomers(cachedCustomers.map(c => ({
        Id: c.id,
        qboId: c.qboId,
        DisplayName: c.displayName,
        displayName: c.displayName,
        PrimaryEmailAddr: { Address: c.email },
        email: c.email,
        PrimaryPhone: { FreeFormNumber: c.phone },
        phone: c.phone,
        CompanyName: c.companyName,
        companyName: c.companyName,
        Balance: c.balance,
        balance: c.balance,
        Active: c.active,
        active: c.active,
        syncStatus: c.syncStatus
      })));

      setVendors(cachedVendors.map(v => ({
        Id: v.id,
        qboId: v.qboId,
        DisplayName: v.displayName,
        displayName: v.displayName,
        PrimaryEmailAddr: { Address: v.email },
        email: v.email,
        PrimaryPhone: { FreeFormNumber: v.phone },
        phone: v.phone,
        CompanyName: v.companyName,
        companyName: v.companyName,
        Balance: v.balance,
        balance: v.balance,
        Active: v.active,
        active: v.active,
        syncStatus: v.syncStatus
      })));

      setAccounts(cachedAccounts.map(a => ({
        Id: a.id,
        qboId: a.qboId,
        Name: a.name,
        name: a.name,
        AccountType: a.accountType,
        accountType: a.accountType,
        CurrentBalance: a.currentBalance,
        currentBalance: a.currentBalance
      })));

      const totalRec = cachedInvoices.reduce((sum, inv) => sum + (inv.status !== 'Paid' ? inv.balance : 0), 0);
      const totalPay = cachedBills.reduce((sum, b) => sum + (b.status !== 'Paid' ? b.balance : 0), 0);
      const cash = cachedAccounts.filter(a => a.accountType === 'Bank').reduce((sum, a) => sum + a.currentBalance, 0);

      setStats({
        totalReceivable: totalRec,
        totalPayable: totalPay,
        cashOnHand: cash,
        revenueData: []
      });

      addLog('Local Database', 'Loaded cached data into view.');
    } catch (e) {
      console.error('Failed to load from IndexedDB cache', e);
    }
  };

  const saveToCache = async (
    invoicesData: any[],
    billsData: any[],
    customersData: any[],
    vendorsData: any[],
    accountsData: any[]
  ) => {
    try {
      await db.transaction('rw', [db.invoices, db.bills, db.customers, db.vendors, db.accounts], async () => {
        await db.invoices.clear();
        await db.bills.clear();
        await db.customers.clear();
        await db.vendors.clear();
        await db.accounts.clear();

        if (invoicesData && invoicesData.length > 0) {
          const invoicesToCache = invoicesData.map(inv => ({
            id: inv.Id || inv.id,
            qboId: inv.Id || inv.qboId,
            customerId: inv.CustomerRef?.value || inv.customerId,
            customerName: inv.CustomerRef?.name || inv.customerName,
            docNumber: inv.DocNumber || inv.docNumber,
            txnDate: inv.TxnDate || inv.txnDate,
            dueDate: inv.DueDate || inv.dueDate,
            totalAmount: inv.TotalAmt !== undefined ? inv.TotalAmt : (inv.totalAmount || 0),
            balance: inv.Balance !== undefined ? inv.Balance : (inv.balance || 0),
            status: inv.status || (inv.Balance === 0 ? 'Paid' : 'Sent'),
            syncStatus: 'SYNCED' as const,
            memo: inv.memo,
            privateNote: inv.privateNote
          }));
          await db.invoices.bulkPut(invoicesToCache);
        }

        if (billsData && billsData.length > 0) {
          const billsToCache = billsData.map(b => ({
            id: b.Id || b.id,
            qboId: b.Id || b.qboId,
            vendorId: b.VendorRef?.value || b.vendorId,
            vendorName: b.VendorRef?.name || b.vendorName,
            docNumber: b.DocNumber || b.docNumber,
            txnDate: b.TxnDate || b.txnDate,
            dueDate: b.DueDate || b.dueDate,
            totalAmount: b.TotalAmt !== undefined ? b.TotalAmt : (b.totalAmount || 0),
            balance: b.Balance !== undefined ? b.Balance : (b.balance || 0),
            status: b.status || (b.Balance === 0 ? 'Paid' : 'Sent'),
            syncStatus: 'SYNCED' as const,
            memo: b.memo,
            privateNote: b.privateNote
          }));
          await db.bills.bulkPut(billsToCache);
        }

        if (customersData && customersData.length > 0) {
          const customersToCache = customersData.map(c => ({
            id: c.Id || c.id,
            qboId: c.Id || c.qboId,
            displayName: c.DisplayName || c.displayName,
            email: c.PrimaryEmailAddr?.Address || c.email,
            phone: c.PrimaryPhone?.FreeFormNumber || c.phone,
            companyName: c.CompanyName || c.companyName,
            balance: c.Balance !== undefined ? c.Balance : (c.balance || 0),
            active: c.Active !== undefined ? c.Active : (c.active ?? true),
            syncStatus: 'SYNCED' as const
          }));
          await db.customers.bulkPut(customersToCache);
        }

        if (vendorsData && vendorsData.length > 0) {
          const vendorsToCache = vendorsData.map(v => ({
            id: v.Id || v.id,
            qboId: v.Id || v.qboId,
            displayName: v.DisplayName || v.displayName,
            email: v.PrimaryEmailAddr?.Address || v.email,
            phone: v.PrimaryPhone?.FreeFormNumber || v.phone,
            companyName: v.CompanyName || v.companyName,
            balance: v.Balance !== undefined ? v.Balance : (v.balance || 0),
            active: v.Active !== undefined ? v.Active : (v.active ?? true),
            syncStatus: 'SYNCED' as const
          }));
          await db.vendors.bulkPut(vendorsToCache);
        }

        if (accountsData && accountsData.length > 0) {
          const accountsToCache = accountsData.map(a => ({
            id: a.Id || a.id,
            qboId: a.Id || a.qboId,
            name: a.Name || a.name,
            accountType: a.AccountType || a.accountType,
            currentBalance: a.CurrentBalance !== undefined ? a.CurrentBalance : (a.currentBalance || 0)
          }));
          await db.accounts.bulkPut(accountsToCache);
        }
      });
      addLog('Local Cache', 'Successfully cached all remote data.');
    } catch (e) {
      console.error('Failed to save data to IndexedDB cache', e);
    }
  };

  const replaySyncQueue = async () => {
    const queue = await db.syncQueue.toArray();
    if (queue.length === 0) return;

    addLog('Sync Queue', `Found ${queue.length} pending offline transactions. Replaying mutations...`);
    showToast(`Syncing ${queue.length} offline actions to server...`, 'success');

    for (const entry of queue) {
      try {
        if (entry.action === 'CREATE_INVOICE') {
          const res = await axios.post(`${BACKEND_URL}/auth/qbo/invoices`, entry.payload);
          const serverInvoice = res.data;
          
          await db.invoices.delete(entry.tempId);
          await db.invoices.put({
            id: serverInvoice.Id || serverInvoice.id,
            qboId: serverInvoice.Id || serverInvoice.qboId,
            customerId: serverInvoice.CustomerRef?.value || serverInvoice.customerId,
            customerName: serverInvoice.CustomerRef?.name || serverInvoice.customerName,
            docNumber: serverInvoice.DocNumber || serverInvoice.docNumber,
            txnDate: serverInvoice.TxnDate || serverInvoice.txnDate,
            dueDate: serverInvoice.DueDate || serverInvoice.dueDate,
            totalAmount: serverInvoice.TotalAmt !== undefined ? serverInvoice.TotalAmt : (serverInvoice.totalAmount || 0),
            balance: serverInvoice.Balance !== undefined ? serverInvoice.Balance : (serverInvoice.balance || 0),
            status: serverInvoice.status || (serverInvoice.Balance === 0 ? 'Paid' : 'Sent'),
            syncStatus: 'SYNCED'
          });
          
        } else if (entry.action === 'CREATE_BILL') {
          const res = await axios.post(`${BACKEND_URL}/auth/qbo/bills`, entry.payload);
          const serverBill = res.data;

          await db.bills.delete(entry.tempId);
          await db.bills.put({
            id: serverBill.Id || serverBill.id,
            qboId: serverBill.Id || serverBill.qboId,
            vendorId: serverBill.VendorRef?.value || serverBill.vendorId,
            vendorName: serverBill.VendorRef?.name || serverBill.vendorName,
            docNumber: serverBill.DocNumber || serverBill.docNumber,
            txnDate: serverBill.TxnDate || serverBill.txnDate,
            dueDate: serverBill.DueDate || serverBill.dueDate,
            totalAmount: serverBill.TotalAmt !== undefined ? serverBill.TotalAmt : (serverBill.totalAmount || 0),
            balance: serverBill.Balance !== undefined ? serverBill.Balance : (serverBill.balance || 0),
            status: serverBill.status || (serverBill.Balance === 0 ? 'Paid' : 'Sent'),
            syncStatus: 'SYNCED'
          });

        } else if (entry.action === 'CREATE_CUSTOMER') {
          const res = await axios.post(`${BACKEND_URL}/auth/qbo/customers`, entry.payload);
          const serverCustomer = res.data;

          await db.customers.delete(entry.tempId);
          await db.customers.put({
            id: serverCustomer.Id || serverCustomer.id,
            qboId: serverCustomer.Id || serverCustomer.qboId,
            displayName: serverCustomer.DisplayName || serverCustomer.displayName,
            email: serverCustomer.PrimaryEmailAddr?.Address || serverCustomer.email,
            phone: serverCustomer.PrimaryPhone?.FreeFormNumber || serverCustomer.phone,
            companyName: serverCustomer.CompanyName || serverCustomer.companyName,
            balance: serverCustomer.Balance !== undefined ? serverCustomer.Balance : (serverCustomer.balance || 0),
            active: serverCustomer.Active !== undefined ? serverCustomer.Active : (serverCustomer.active ?? true),
            syncStatus: 'SYNCED'
          });
        }

        await db.syncQueue.delete(entry.id!);
        addLog('Sync Queue', `Successfully replayed queued transaction (tempId: ${entry.tempId})`);
      } catch (err) {
        console.error('Failed to replay offline mutation', entry, err);
        addLog('Sync Queue', `Failed to replay queued transaction (tempId: ${entry.tempId})`);
      }
    }

    await fetchAllData();
  };

  // Modal/Toast States
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [toast, setToast] = useState<{msg: string, type: 'success' | 'danger'} | null>(null);
  const [revenueTimeframe, setRevenueTimeframe] = useState<'7D' | '1M' | '1Y'>('1M');
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    type?: 'warning' | 'danger';
  } | null>(null);

  const askConfirmation = (title: string, message: string, onConfirm: () => void, type: 'warning' | 'danger' = 'warning') => {
    setConfirmConfig({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmConfig(null);
      },
      type
    });
  };

  const getFilteredRevenueData = () => {
    if (!invoices || invoices.length === 0) {
      return stats.revenueData || [];
    }

    let referenceDate = new Date();
    const dates = invoices
      .map(inv => {
        const d = inv.TxnDate || inv.txnDate;
        return d ? new Date(d).getTime() : 0;
      })
      .filter(t => t > 0);
    if (dates.length > 0) {
      referenceDate = new Date(Math.max(...dates));
    }

    if (revenueTimeframe === '7D') {
      const dataMap: { [key: string]: number } = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date(referenceDate);
        d.setDate(referenceDate.getDate() - i);
        const label = d.toLocaleDateString('default', { month: 'short', day: 'numeric' });
        dataMap[label] = 0;
      }

      invoices.forEach(inv => {
        const dateVal = inv.TxnDate || inv.txnDate;
        if (!dateVal) return;
        const invDate = new Date(dateVal);
        const diffTime = referenceDate.getTime() - invDate.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays <= 6 && diffDays >= 0) {
          const label = invDate.toLocaleDateString('default', { month: 'short', day: 'numeric' });
          if (dataMap[label] !== undefined) {
            const amt = inv.TotalAmt !== undefined ? inv.TotalAmt : (inv.totalAmount !== undefined ? inv.totalAmount : 0);
            dataMap[label] += amt;
          }
        }
      });

      return Object.keys(dataMap).map(name => ({ name, value: dataMap[name] }));
    }

    if (revenueTimeframe === '1M') {
      const weeks = ['Week 4', 'Week 3', 'Week 2', 'Week 1'];
      const dataMap: { [key: string]: number } = {
        'Week 4': 0,
        'Week 3': 0,
        'Week 2': 0,
        'Week 1': 0
      };

      invoices.forEach(inv => {
        const dateVal = inv.TxnDate || inv.txnDate;
        if (!dateVal) return;
        const invDate = new Date(dateVal);
        const diffTime = referenceDate.getTime() - invDate.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && diffDays < 28) {
          const weekIdx = Math.floor(diffDays / 7);
          const weekLabel = weeks[3 - weekIdx];
          if (weekLabel && dataMap[weekLabel] !== undefined) {
            const amt = inv.TotalAmt !== undefined ? inv.TotalAmt : (inv.totalAmount !== undefined ? inv.totalAmount : 0);
            dataMap[weekLabel] += amt;
          }
        }
      });

      return Object.keys(dataMap).map(name => ({ name, value: dataMap[name] }));
    }

    if (revenueTimeframe === '1Y') {
      const dataMap: { [key: string]: number } = {};
      for (let i = 11; i >= 0; i--) {
        const d = new Date(referenceDate);
        d.setMonth(referenceDate.getMonth() - i);
        const label = d.toLocaleDateString('default', { month: 'short' });
        dataMap[label] = 0;
      }

      invoices.forEach(inv => {
        const dateVal = inv.TxnDate || inv.txnDate;
        if (!dateVal) return;
        const invDate = new Date(dateVal);
        const diffYears = referenceDate.getFullYear() - invDate.getFullYear();
        const diffMonths = (diffYears * 12) + (referenceDate.getMonth() - invDate.getMonth());
        if (diffMonths >= 0 && diffMonths < 12) {
          const label = invDate.toLocaleDateString('default', { month: 'short' });
          if (dataMap[label] !== undefined) {
            const amt = inv.TotalAmt !== undefined ? inv.TotalAmt : (inv.totalAmount !== undefined ? inv.totalAmount : 0);
            dataMap[label] += amt;
          }
        }
      });

      return Object.keys(dataMap).map(name => ({ name, value: dataMap[name] }));
    }

    return stats.revenueData || [];
  };
  
  // New Invoice State
  const [newInvoiceAmount, setNewInvoiceAmount] = useState('');
  const [newInvoiceCustomerId, setNewInvoiceCustomerId] = useState('');
  const [newInvoiceDueDate, setNewInvoiceDueDate] = useState('');
  const [newInvoiceDescription, setNewInvoiceDescription] = useState('');
  const [creatingInvoice, setCreatingInvoice] = useState(false);

  // New Account State
  const [accounts, setAccounts] = useState<any[]>([]);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountType, setNewAccountType] = useState('Bank');
  const [newAccountBalance, setNewAccountBalance] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);

  const accountsRef = useRef(accounts);
  useEffect(() => {
    accountsRef.current = accounts;
  }, [accounts]);

  // New Customer State
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerCompany, setNewCustomerCompany] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState(false);
  const [selectedCountryCode, setSelectedCountryCode] = useState('+91');

  // New Bill State
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillVendorId, setNewBillVendorId] = useState('');
  const [newBillDueDate, setNewBillDueDate] = useState('');
  const [newBillDescription, setNewBillDescription] = useState('');

  const [newJournalAmount, setNewJournalAmount] = useState('');
  const [newJournalDescription, setNewJournalDescription] = useState('');
  const [creatingJournal, setCreatingJournal] = useState(false);
  const [creatingBill, setCreatingBill] = useState(false);

  const socketRef = useRef<any>(null);

  const invoicesRef = useRef(invoices);
  const billsRef = useRef(bills);
  const customersRef = useRef(customers);
  const journalEntriesRef = useRef(journalEntries);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    invoicesRef.current = invoices;
  }, [invoices]);

  useEffect(() => {
    billsRef.current = bills;
  }, [bills]);

  useEffect(() => {
    customersRef.current = customers;
  }, [customers]);

  useEffect(() => {
    journalEntriesRef.current = journalEntries;
  }, [journalEntries]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const handleExport = () => {
    const currentTab = activeTabRef.current;
    let data: any[] = [];
    let columns: any[] = [];
    let filename = '';

    if (currentTab === 'invoices') {
      data = invoicesRef.current;
      columns = [
        { key: 'DocNumber', label: 'Reference', render: (row: any) => row.DocNumber || row.docNumber || '-' },
        { key: 'CustomerRef', label: 'Customer', render: (row: any) => row.CustomerRef?.name || row.customerName || row.customerRef?.name || '-' },
        { key: 'TxnDate', label: 'Date', render: (row: any) => row.TxnDate || row.txnDate || '-' },
        { key: 'DueDate', label: 'Due Date', render: (row: any) => row.DueDate || row.dueDate || '-' },
        { key: 'TotalAmt', label: 'Amount', render: (row: any) => formatCurrency(row.TotalAmt !== undefined ? row.TotalAmt : (row.totalAmount !== undefined ? row.totalAmount : 0)) },
        { key: 'Balance', label: 'Balance', render: (row: any) => formatCurrency(row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0)) },
        { 
           key: 'Status', 
           label: 'Status',
           render: (row: any) => {
             if (row.syncStatus === 'PENDING') return 'Pending Sync';
             const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
             const due = row.DueDate || row.dueDate;
             return bal === 0 ? 'Paid' : (due && new Date(due) < new Date() ? 'Overdue' : 'Sent');
           }
        }
      ];
      filename = 'rye_invoices';
    } else if (currentTab === 'bills') {
      data = billsRef.current;
      columns = [
        { key: 'DocNumber', label: 'Reference', render: (row: any) => row.DocNumber || row.docNumber || '-' },
        { key: 'VendorRef', label: 'Vendor', render: (row: any) => row.VendorRef?.name || row.vendorName || row.vendorRef?.name || '-' },
        { key: 'TxnDate', label: 'Date', render: (row: any) => row.TxnDate || row.txnDate || '-' },
        { key: 'DueDate', label: 'Due Date', render: (row: any) => row.DueDate || row.dueDate || '-' },
        { key: 'TotalAmt', label: 'Amount', render: (row: any) => formatCurrency(row.TotalAmt !== undefined ? row.TotalAmt : (row.totalAmount !== undefined ? row.totalAmount : 0)) },
        { key: 'Balance', label: 'Balance', render: (row: any) => formatCurrency(row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0)) },
        { 
           key: 'Status', 
           label: 'Status',
           render: (row: any) => {
             if (row.syncStatus === 'PENDING') return 'Pending Sync';
             const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
             return bal === 0 ? 'Paid' : 'Pending';
           }
        }
      ];
      filename = 'rye_bills';
    } else if (currentTab === 'customers') {
      data = customersRef.current;
      columns = [
        { key: 'DisplayName', label: 'Name', render: (row: any) => row.DisplayName || row.displayName || '-' },
        { key: 'CompanyName', label: 'Company', render: (row: any) => row.CompanyName || row.companyName || '-' },
        { key: 'PrimaryEmailAddr', label: 'Email', render: (row: any) => row.PrimaryEmailAddr?.Address || row.email || '-' },
        { key: 'PrimaryPhone', label: 'Phone', render: (row: any) => row.PrimaryPhone?.FreeFormNumber || row.phone || '-' },
        { key: 'Balance', label: 'Balance', render: (row: any) => formatCurrency(row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0)) }
      ];
      filename = 'rye_customers';
    } else if (currentTab === 'journal') {
      data = journalEntriesRef.current;
      columns = [
        { key: 'DocNumber', label: 'Doc #' },
        { key: 'TxnDate', label: 'Date' },
        { 
          key: 'PrivateNote', 
          label: 'Memo',
          render: (row: any) => row.PrivateNote || 'No memo'
        },
        { 
          key: 'Line', 
          label: 'Impact',
          render: (row: any) => {
            const debit = row.Line?.find((l: any) => l.JournalEntryLineDetail?.PostingType === 'Debit');
            return debit ? formatCurrency(debit.Amount) : '-';
          }
        },
        { 
          key: 'Status', 
          label: 'Status',
          render: () => 'Recorded'
        }
      ];
      filename = 'rye_journal_entries';
    } else if (currentTab === 'accounts') {
      data = accountsRef.current;
      columns = [
        { key: 'qboId', label: 'Account ID', render: (row: any) => row.qboId || '-' },
        { key: 'name', label: 'Name', render: (row: any) => row.name || '-' },
        { key: 'accountType', label: 'Type', render: (row: any) => row.accountType || '-' },
        { key: 'currentBalance', label: 'Balance', render: (row: any) => formatCurrency(row.currentBalance || 0) }
      ];
      filename = 'rye_accounts';
    } else {
      showToast('No exportable data on this tab.', 'error');
      return;
    }

    if (data.length === 0) {
      showToast('No data to export.', 'error');
      return;
    }

    showToast(`Exporting ${data.length} records to CSV...`, 'success');
    downloadCSV(data, columns, filename);
  };

  useEffect(() => {
    const savedUser = localStorage.getItem('rye_user');
    if (savedUser) setUser(JSON.parse(savedUser));

    const socket = io(BACKEND_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setBackendStatus('Connected to Backend');
      fetchAllData();
    });
    socket.on('disconnect', () => setBackendStatus('Backend Offline'));
    
    socket.on('sync-progress', (data: any) => {
      setSyncing(true);
      setSyncProgress(data.progress);
      setSyncStep(data.step);
    });

    socket.on('sync-complete', (data: any) => {
      setTimeout(() => {
        setSyncing(false);
        setSyncStep('Synced');
        showToast('Full sync completed successfully', 'success');
        fetchAllData();
      }, 1000);
    });
    
    socket.on('system-log', (log: any) => {
      setLogs(prev => [log, ...prev].slice(0, 100));
    });

    // Global Key Listener
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        if (e.key === 'Escape') {
          setIsInvoiceModalOpen(false);
          setIsCustomerModalOpen(false);
          setIsBillModalOpen(false);
          setIsLogsModalOpen(false);
          setIsAccountModalOpen(false);
        }
        return;
      }

      if (e.ctrlKey && e.shiftKey && e.key === 'E') {
        e.preventDefault();
        handleExport();
      }

      switch (e.key.toUpperCase()) {
        case 'T': setActiveTab('dashboard'); break;
        case 'I': setActiveTab('invoices'); break;
        case 'B': setActiveTab('bills'); break;
        case 'J': setActiveTab('journal'); break;
        case 'A': setActiveTab('accounts'); break;
        case 'C': setActiveTab('customers'); break;
        case 'S': setActiveTab('settings'); break;
        case 'N': 
          if (activeTab === 'invoices') setIsInvoiceModalOpen(true);
          else if (activeTab === 'bills') setIsBillModalOpen(true);
          else if (activeTab === 'customers') setIsCustomerModalOpen(true);
          else if (activeTab === 'journal') setIsJournalModalOpen(true);
          else if (activeTab === 'accounts') setIsAccountModalOpen(true);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      socket.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeTab]);

  useEffect(() => {
    if (!isOffline) {
      replaySyncQueue();
    }
  }, [isOffline]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      showToast('Network connection restored. Syncing offline data...', 'success');
    };
    const handleOffline = () => {
      setIsOffline(true);
      showToast('Network disconnected. Operating in Offline Mode.', 'danger');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (!navigator.onLine) {
      setIsOffline(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const addLog = (action: string, details: string) => {
    const newLog = { id: Date.now(), time: new Date().toLocaleTimeString(), action, details };
    setLogs(prev => [newLog, ...prev].slice(0, 50));
  };

  const fetchAllData = async () => {
    addLog('System Sync', 'Initiating full dashboard refresh...');
    
    if (isOffline) {
      addLog('System Sync', 'Offline Mode: Fetching data from local cache...');
      await loadFromCache();
      return;
    }

    setLoadingStats(true);
    setLoadingData(true);
    try {
      const [statsRes, historyRes, invoicesRes, billsRes, customersRes, vendorsRes, journalEntriesRes, accountsRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/auth/qbo/stats`),
        axios.get(`${BACKEND_URL}/auth/qbo/history`),
        axios.get(`${BACKEND_URL}/auth/qbo/invoices`),
        axios.get(`${BACKEND_URL}/auth/qbo/bills`),
        axios.get(`${BACKEND_URL}/auth/qbo/customers`),
        axios.get(`${BACKEND_URL}/auth/qbo/vendors`),
        axios.get(`${BACKEND_URL}/auth/qbo/journal-entries`),
        axios.get(`${BACKEND_URL}/auth/qbo/accounts`)
      ]);
      setStats(statsRes.data);
      setHistory(historyRes.data);
      setInvoices(invoicesRes.data);
      setBills(billsRes.data);
      setCustomers(customersRes.data);
      setVendors(vendorsRes.data);
      setJournalEntries(journalEntriesRes.data);
      setAccounts(accountsRes.data);

      saveToCache(
        invoicesRes.data,
        billsRes.data,
        customersRes.data,
        vendorsRes.data,
        accountsRes.data
      );
    } catch (err: any) {
      console.error('Failed to fetch data', err);
      await loadFromCache();
      if (err.response?.status === 401) {
         showToast('QuickBooks session expired. Please Reconnect in Settings.', 'error');
      }
    } finally {
      setLoadingStats(false);
      setLoadingData(false);
    }
  };

  const showToast = (msg: string, type: 'success' | 'danger' | 'error') => {
    const mappedType: 'success' | 'danger' = type === 'error' ? 'danger' : type;
    setToast({ msg, type: mappedType });
    const duration = type === 'error' ? 8000 : 5000;
    setTimeout(() => setToast(null), duration);
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#4f9ef8', '#34d399', '#fbbf24']
    });
  };

  const fetchData = async (type: string) => {
    setLoadingData(true);
    if (isOffline) {
      await loadFromCache();
      setLoadingData(false);
      return;
    }
    try {
      const res = await axios.get(`${BACKEND_URL}/auth/qbo/${type}`);
      if (type === 'invoices') setInvoices(res.data);
      if (type === 'bills') setBills(res.data);
      if (type === 'customers') setCustomers(res.data);
    } catch (err: any) {
      console.error(`Failed to fetch ${type}`, err);
      await loadFromCache();
      if (err.response?.status === 401) {
         showToast('Session Expired. Please Re-connect QBO.', 'error');
      }
    } finally {
      setLoadingData(false);
    }
  };

  const handleDisconnect = async () => {
    askConfirmation(
      'Disconnect QuickBooks?',
      'Are you sure you want to disconnect QuickBooks? All cloud tokens will be revoked.',
      async () => {
        try {
          await axios.delete(`${BACKEND_URL}/auth/qbo/disconnect`);
          showToast('QuickBooks Disconnected', 'success');
          localStorage.removeItem('rye_connected');
          window.location.reload();
        } catch (err) {
          showToast('Failed to disconnect', 'error');
        }
      },
      'danger'
    );
  };

  const handleToggleMode = async (targetMode: 'DEMO' | 'LIVE', templateName: string = 'SAAS') => {
    const actionLabel = targetMode === 'DEMO' ? 'Enable Demo Mode' : 'Disable Demo Mode';
    const message = targetMode === 'DEMO' 
      ? `Switching to Demo Simulation mode using the ${templateName} template. This will clear the current connection cache and seed mock data.`
      : 'Switching to Live QuickBooks integration. This will purge mock connections and data cache, requiring you to authorize a real QBO account.';

    askConfirmation(
      actionLabel,
      message,
      async () => {
        setLoadingStats(true);
        try {
          const response = await axios.post(`${BACKEND_URL}/auth/qbo/toggle`, {
            targetMode,
            template: templateName
          });
          
          if (response.data.success) {
            showToast(
              targetMode === 'DEMO' 
                ? `Switched to Demo Simulation using the ${templateName} template!` 
                : 'Switched to Live QuickBooks mode!', 
              'success'
            );
            addLog('Toggle Integration Mode', `Switched mode to ${targetMode}`);
            
            if (targetMode === 'DEMO') {
              localStorage.setItem('rye_connected', 'true');
              fetchAllData();
            } else {
              localStorage.removeItem('rye_connected');
              // Redirect to QBO OAuth connection by refreshing, which takes the user to CONNECT stage
              setTimeout(() => {
                window.location.reload();
              }, 1000);
            }
          }
        } catch (err: any) {
          console.error('Failed to toggle mode:', err);
          showToast(err.response?.data?.message || 'Failed to switch integration mode.', 'error');
        } finally {
          setLoadingStats(false);
        }
      },
      targetMode === 'LIVE' ? 'danger' : 'warning'
    );
  };

  const handleApplyTemplate = async (templateName: string) => {
    setLoadingStats(true);
    showToast(`Re-seeding sandbox cache with ${templateName} template...`, 'success');
    try {
      const response = await axios.post(`${BACKEND_URL}/auth/qbo/toggle`, {
        targetMode: 'DEMO',
        template: templateName
      });
      
      if (response.data.success) {
        showToast(`Sandbox cache successfully seeded with ${templateName}!`, 'success');
        addLog('Re-seed Sandbox Cache', `Re-seeded sandbox using template ${templateName}`);
        fetchAllData();
      }
    } catch (err: any) {
      console.error('Failed to re-seed sandbox:', err);
      showToast(err.response?.data?.message || 'Failed to re-seed sandbox.', 'error');
    } finally {
      setLoadingStats(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const today = new Date().toISOString().split('T')[0];
    if (newInvoiceDueDate < today) {
      showToast('Due date cannot be in the past.', 'danger');
      return;
    }

    const cleanAmount = newInvoiceAmount.replace(/[^0-9.]/g, '');
    const amountVal = parseFloat(cleanAmount);
    if (isNaN(amountVal)) {
      showToast('Please enter a valid numeric amount.', 'danger');
      return;
    }

    const payload = {
      amount: amountVal,
      customerId: newInvoiceCustomerId,
      dueDate: newInvoiceDueDate,
      description: newInvoiceDescription
    };

    setCreatingInvoice(true);

    if (isOffline) {
      const tempId = `temp-invoice-${Date.now()}`;
      const customerObj = customers.find(c => c.Id === newInvoiceCustomerId || c.qboId === newInvoiceCustomerId);
      
      const localInvoiceItem = {
        id: tempId,
        tempId: tempId,
        customerId: newInvoiceCustomerId,
        customerName: customerObj?.DisplayName || customerObj?.displayName || 'Unknown Customer',
        docNumber: `DRAFT-${Math.floor(Math.random() * 10000)}`,
        txnDate: new Date().toISOString().split('T')[0],
        dueDate: newInvoiceDueDate,
        totalAmount: amountVal,
        balance: amountVal,
        status: 'Sent',
        syncStatus: 'PENDING' as const
      };

      try {
        await db.invoices.put(localInvoiceItem);
        await db.syncQueue.put({
          action: 'CREATE_INVOICE',
          payload,
          tempId,
          timestamp: Date.now()
        });

        setInvoices(prev => [
          {
            Id: tempId,
            qboId: undefined,
            docNumber: localInvoiceItem.docNumber,
            DocNumber: localInvoiceItem.docNumber,
            customerName: localInvoiceItem.customerName,
            CustomerRef: { name: localInvoiceItem.customerName, value: localInvoiceItem.customerId },
            TxnDate: localInvoiceItem.txnDate,
            txnDate: localInvoiceItem.txnDate,
            DueDate: localInvoiceItem.dueDate,
            dueDate: localInvoiceItem.dueDate,
            TotalAmt: localInvoiceItem.totalAmount,
            totalAmount: localInvoiceItem.totalAmount,
            Balance: localInvoiceItem.balance,
            balance: localInvoiceItem.balance,
            status: localInvoiceItem.status,
            syncStatus: localInvoiceItem.syncStatus
          },
          ...prev
        ]);

        setIsInvoiceModalOpen(false);
        setNewInvoiceAmount('');
        setNewInvoiceDescription('');
        setNewInvoiceDueDate('');
        showToast('Offline Mode: Invoice creation queued. Will sync when online.', 'success');
        addLog('Invoice', `Queued offline invoice for ${formatCurrency(amountVal)}.`);
      } catch (err) {
        console.error('Offline invoice save failed', err);
        showToast('Failed to save offline invoice.', 'danger');
      } finally {
        setCreatingInvoice(false);
      }
      return;
    }

    try {
      await axios.post(`${BACKEND_URL}/auth/qbo/invoices`, payload);
      
      setIsInvoiceModalOpen(false);
      setNewInvoiceAmount('');
      setNewInvoiceDescription('');
      setNewInvoiceDueDate('');
      triggerConfetti();
      showToast(`Invoice created in QBO!`, 'success');
      fetchAllData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to push to QuickBooks.';
      showToast(errMsg, 'error');
    } finally {
      setCreatingInvoice(false);
    }
  };

  const handleMarkAsPaid = async (invoice: any) => {
    askConfirmation(
      'Mark Invoice as Paid',
      `Mark Invoice #${invoice.DocNumber || invoice.docNumber} for ${formatCurrency(invoice.TotalAmt !== undefined ? invoice.TotalAmt : (invoice.totalAmount !== undefined ? invoice.totalAmount : 0))} as fully paid?`,
      async () => {
        setLoadingData(true);
        try {
          const customerObj = customers.find(c => (c.DisplayName || c.displayName) === (invoice.CustomerRef?.name || invoice.customerName));
          const customerId = invoice.CustomerRef?.value || invoice.customerId || customerObj?.Id || customerObj?.qboId;

          const payload = {
            invoiceId: invoice.Id || invoice.qboId,
            amount: invoice.Balance !== undefined ? invoice.Balance : (invoice.balance !== undefined ? invoice.balance : 0),
            customerId: customerId
          };
          
          await axios.post(`${BACKEND_URL}/auth/qbo/payments`, payload);
          showToast(`Payment recorded for Invoice #${invoice.DocNumber || invoice.docNumber}!`, 'success');
          triggerConfetti();
          fetchAllData();
        } catch (err: any) {
          const errMsg = err.response?.data?.message || 'Failed to record payment.';
          showToast(errMsg, 'error');
        } finally {
          setLoadingData(false);
        }
      }
    );
  };

  const handleMarkBillAsPaid = async (bill: any) => {
    askConfirmation(
      'Mark Bill as Paid',
      `Mark Bill #${bill.DocNumber || bill.Id || bill.docNumber || bill.qboId} for ${formatCurrency(bill.TotalAmt !== undefined ? bill.TotalAmt : (bill.totalAmount !== undefined ? bill.totalAmount : 0))} as fully paid?`,
      async () => {
        setLoadingData(true);
        try {
          const vendorObj = vendors.find(v => (v.DisplayName || v.displayName) === (bill.VendorRef?.name || bill.vendorName));
          const vendorId = bill.VendorRef?.value || bill.vendorId || vendorObj?.Id || vendorObj?.qboId;

          const payload = {
            billId: bill.Id || bill.qboId,
            amount: bill.Balance !== undefined ? bill.Balance : (bill.balance !== undefined ? bill.balance : 0),
            vendorId: vendorId
          };
          
          await axios.post(`${BACKEND_URL}/auth/qbo/bill-payments`, payload);
          showToast(`Payment recorded for Bill #${bill.DocNumber || bill.Id || bill.docNumber || bill.qboId}!`, 'success');
          triggerConfetti();
          fetchAllData();
        } catch (err: any) {
          const errMsg = err.response?.data?.message || 'Failed to record bill payment.';
          showToast(errMsg, 'error');
        } finally {
          setLoadingData(false);
        }
      }
    );
  };

  const openEditCustomerModal = (customer: any) => {
    const name = customer.DisplayName || customer.displayName || '';
    setNewCustomerName(name.split(' #')[0]); // Remove the random ID we add for demo
    setNewCustomerEmail(customer.PrimaryEmailAddr?.Address || customer.email || '');
    setNewCustomerPhone(customer.PrimaryPhone?.FreeFormNumber || customer.phone || '');
    setNewCustomerCompany(customer.CompanyName || customer.companyName || '');
    setEditingCustomerId(customer.Id || customer.qboId);
    setIsEditMode(true);
    setIsCustomerModalOpen(true);
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Email Validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newCustomerEmail)) {
      showToast('Please enter a valid email address.', 'danger');
      return;
    }

    // Phone Validation (basic check for digits/length)
    const phoneDigits = newCustomerPhone.replace(/\D/g, '');
    if (newCustomerPhone && phoneDigits.length < 10) {
      showToast('Please enter a valid 10-digit phone number.', 'danger');
      return;
    }

    // Name Validation
    if (newCustomerName.trim().length < 2) {
      showToast('Customer name must be at least 2 characters long.', 'danger');
      return;
    }

    // Company Validation (if provided)
    if (newCustomerCompany && newCustomerCompany.trim().length === 0) {
      showToast('Company name cannot be empty if provided.', 'danger');
      return;
    }

    const payload = {
      name: newCustomerName,
      email: newCustomerEmail,
      phone: `${selectedCountryCode} ${newCustomerPhone}`,
      company: newCustomerCompany
    };

    setCreatingCustomer(true);

    if (isOffline) {
      if (isEditMode) {
        showToast('Cannot edit customers while offline.', 'danger');
        setCreatingCustomer(false);
        return;
      }

      const tempId = `temp-customer-${Date.now()}`;
      const localCustomerItem = {
        id: tempId,
        tempId: tempId,
        displayName: newCustomerName,
        email: newCustomerEmail,
        phone: `${selectedCountryCode} ${newCustomerPhone}`,
        companyName: newCustomerCompany,
        balance: 0,
        active: true,
        syncStatus: 'PENDING' as const
      };

      try {
        await db.customers.put(localCustomerItem);
        await db.syncQueue.put({
          action: 'CREATE_CUSTOMER',
          payload,
          tempId,
          timestamp: Date.now()
        });

        setCustomers(prev => [
          {
            Id: tempId,
            qboId: undefined,
            DisplayName: localCustomerItem.displayName,
            displayName: localCustomerItem.displayName,
            PrimaryEmailAddr: { Address: localCustomerItem.email },
            email: localCustomerItem.email,
            PrimaryPhone: { FreeFormNumber: localCustomerItem.phone },
            phone: localCustomerItem.phone,
            CompanyName: localCustomerItem.companyName,
            companyName: localCustomerItem.companyName,
            Balance: localCustomerItem.balance,
            balance: localCustomerItem.balance,
            Active: localCustomerItem.active,
            active: localCustomerItem.active,
            syncStatus: localCustomerItem.syncStatus
          },
          ...prev
        ]);

        setIsCustomerModalOpen(false);
        setNewCustomerName('');
        setNewCustomerEmail('');
        setNewCustomerPhone('');
        setNewCustomerCompany('');
        showToast('Offline Mode: Customer creation queued. Will sync when online.', 'success');
        addLog('Customer', `Queued offline customer: ${newCustomerName}.`);
      } catch (err) {
        console.error('Offline customer save failed', err);
        showToast('Failed to save offline customer.', 'danger');
      } finally {
        setCreatingCustomer(false);
      }
      return;
    }

    try {
      if (isEditMode && editingCustomerId) {
        await axios.patch(`${BACKEND_URL}/auth/qbo/customers/${editingCustomerId}`, payload);
        showToast('Customer updated in QBO!', 'success');
      } else {
        await axios.post(`${BACKEND_URL}/auth/qbo/customers`, payload);
        showToast('Customer created in QBO!', 'success');
        triggerConfetti();
      }

      setIsCustomerModalOpen(false);
      setNewCustomerName('');
      setNewCustomerEmail('');
      setNewCustomerPhone('');
      setNewCustomerCompany('');
      setIsEditMode(false);
      setEditingCustomerId(null);
      
      fetchAllData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to sync customer.';
      showToast(errMsg, 'error');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    setCreatingAccount(true);
    try {
      const payload = {
        name: newAccountName,
        accountType: newAccountType,
        currentBalance: newAccountBalance ? parseFloat(newAccountBalance) : 0
      };

      await axios.post(`${BACKEND_URL}/auth/qbo/accounts`, payload);
      showToast('Account created in QBO!', 'success');
      triggerConfetti();

      setIsAccountModalOpen(false);
      setNewAccountName('');
      setNewAccountType('Bank');
      setNewAccountBalance('');
      
      fetchAllData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to create account.';
      showToast(errMsg, 'error');
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    askConfirmation(
      'Deactivate Customer?',
      'Are you sure you want to deactivate this customer? This will remove them from active views in QuickBooks.',
      async () => {
        setIsDeletingCustomer(true);
        try {
          await axios.delete(`${BACKEND_URL}/auth/qbo/customers/${id}`);
          showToast('Customer deactivated successfully', 'success');
          fetchAllData();
        } catch (err: any) {
          showToast('Failed to deactivate customer', 'error');
        } finally {
          setIsDeletingCustomer(false);
        }
      },
      'danger'
    );
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();

    const today = new Date().toISOString().split('T')[0];
    if (newBillDueDate < today) {
      showToast('Due date cannot be in the past.', 'danger');
      return;
    }

    const cleanAmount = newBillAmount.replace(/[^0-9.]/g, '');
    const amountVal = parseFloat(cleanAmount);
    if (isNaN(amountVal)) {
      showToast('Please enter a valid numeric amount.', 'danger');
      return;
    }

    const payload = {
      amount: amountVal,
      vendorId: newBillVendorId,
      dueDate: newBillDueDate,
      description: newBillDescription
    };

    setCreatingBill(true);

    if (isOffline) {
      const tempId = `temp-bill-${Date.now()}`;
      const vendorObj = vendors.find(v => v.Id === newBillVendorId || v.qboId === newBillVendorId);

      const localBillItem = {
        id: tempId,
        tempId: tempId,
        vendorId: newBillVendorId,
        vendorName: vendorObj?.DisplayName || vendorObj?.displayName || 'Unknown Vendor',
        docNumber: `BILL-${Math.floor(Math.random() * 10000)}`,
        txnDate: new Date().toISOString().split('T')[0],
        dueDate: newBillDueDate,
        totalAmount: amountVal,
        balance: amountVal,
        status: 'Sent',
        syncStatus: 'PENDING' as const
      };

      try {
        await db.bills.put(localBillItem);
        await db.syncQueue.put({
          action: 'CREATE_BILL',
          payload,
          tempId,
          timestamp: Date.now()
        });

        setBills(prev => [
          {
            Id: tempId,
            qboId: undefined,
            docNumber: localBillItem.docNumber,
            DocNumber: localBillItem.docNumber,
            vendorName: localBillItem.vendorName,
            VendorRef: { name: localBillItem.vendorName, value: localBillItem.vendorId },
            TxnDate: localBillItem.txnDate,
            txnDate: localBillItem.txnDate,
            DueDate: localBillItem.dueDate,
            dueDate: localBillItem.dueDate,
            TotalAmt: localBillItem.totalAmount,
            totalAmount: localBillItem.totalAmount,
            Balance: localBillItem.balance,
            balance: localBillItem.balance,
            status: localBillItem.status,
            syncStatus: localBillItem.syncStatus
          },
          ...prev
        ]);

        setIsBillModalOpen(false);
        setNewBillAmount('');
        setNewBillDescription('');
        setNewBillDueDate('');
        showToast('Offline Mode: Bill creation queued. Will sync when online.', 'success');
        addLog('Bill', `Queued offline bill for ${formatCurrency(amountVal)}.`);
      } catch (err) {
        console.error('Offline bill save failed', err);
        showToast('Failed to save offline bill.', 'danger');
      } finally {
        setCreatingBill(false);
      }
      return;
    }

    try {
      await axios.post(`${BACKEND_URL}/auth/qbo/bills`, payload);
      setIsBillModalOpen(false);
      setNewBillAmount('');
      setNewBillDescription('');
      setNewBillDueDate('');
      triggerConfetti();
      showToast(`Bill created in QBO!`, 'success');
      addLog('Create Bill', `Bill for amount ${newBillAmount} created successfully.`);
      fetchAllData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to push bill.';
      showToast(errMsg, 'error');
    } finally {
      setCreatingBill(false);
    }
  };

  const handleCreateJournalEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJournalAmount || !newJournalDescription) {
      showToast('Please fill in all required fields.', 'danger');
      return;
    }

    setCreatingJournal(true);
    try {
      const cleanAmount = newJournalAmount.replace(/[^0-9.]/g, '');
      const payload = {
        amount: parseFloat(cleanAmount),
        description: newJournalDescription
      };

      if (isNaN(payload.amount)) {
        showToast('Please enter a valid numeric amount.', 'danger');
        return;
      }

      await axios.post(`${BACKEND_URL}/auth/qbo/journal-entries`, payload);
      setIsJournalModalOpen(false);
      setNewJournalAmount('');
      setNewJournalDescription('');
      triggerConfetti();
      showToast(`Journal Entry recorded!`, 'success');
      addLog('Journal', `New journal entry for ${newJournalAmount} recorded.`);
      fetchAllData();
    } catch (err: any) {
      showToast('Failed to record journal entry', 'error');
    } finally {
      setCreatingJournal(false);
    }
  };

  const triggerSync = async () => {
    if (syncing || isOffline) return;
    try {
      await axios.post(`${BACKEND_URL}/sync/trigger`);
    } catch (err) {
      console.error('Failed to trigger sync', err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('rye_token');
    localStorage.removeItem('rye_user');
    localStorage.removeItem('rye_connected');
    window.location.href = '/';
  };

  const navItems = [
    { id: 'dashboard', label: 'Transactions', icon: LayoutDashboard, shortcut: 'T' },
    { id: 'invoices', label: 'Invoices', icon: FileText, shortcut: 'I' },
    { id: 'bills', label: 'Bills', icon: Receipt, shortcut: 'B' },
    { id: 'journal', label: 'Journal Entries', icon: BookOpen, shortcut: 'J' },
    { id: 'accounts', label: 'Accounts', icon: CreditCard, shortcut: 'A' },
    { id: 'customers', label: 'Customers', icon: Users, shortcut: 'C' },
    { id: 'settings', label: 'Settings', icon: Settings, shortcut: 'S' },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      className="min-h-screen flex bg-rye-bg"
    >
      <AnimatePresence>
        {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {confirmConfig?.isOpen && (
          <ConfirmModal
            isOpen={confirmConfig.isOpen}
            title={confirmConfig.title}
            message={confirmConfig.message}
            type={confirmConfig.type}
            onConfirm={confirmConfig.onConfirm}
            onCancel={() => setConfirmConfig(null)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <div className="w-64 border-r border-rye-border flex flex-col p-6 glass">
        <div className="flex items-center gap-3 mb-12">
          <div className="p-2 rounded-xl bg-rye-accent shadow-[0_0_20px_rgba(79,158,248,0.3)]">
            <RefreshCw className="text-white" size={20} />
          </div>
          <span className="font-display font-bold text-xl tracking-tight uppercase">RYE APP</span>
        </div>

        <nav className="space-y-1 flex-1">
          {navItems.map((item) => (
            <button 
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-all duration-200 group ${
                activeTab === item.id 
                ? 'bg-rye-surface-2 text-rye-text-primary shadow-sm' 
                : 'text-rye-text-secondary hover:bg-rye-surface-2/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <item.icon size={18} className={activeTab === item.id ? 'text-rye-accent' : 'text-rye-text-muted group-hover:text-rye-text-secondary'} />
                <span className="text-sm font-medium">{item.label}</span>
              </div>
              <span className="text-[10px] font-bold text-rye-text-muted px-1.5 py-0.5 rounded border border-rye-border group-hover:border-rye-text-muted transition-colors uppercase w-5 text-center">
                {item.shortcut}
              </span>
            </button>
          ))}
        </nav>

        <div className="pt-6 border-t border-rye-border">
          <div className="flex items-center gap-3 mb-6 p-2 rounded-xl bg-rye-surface-2 group cursor-pointer" onClick={() => setActiveTab('settings')}>
             <div className="w-10 h-10 rounded-lg bg-rye-accent flex items-center justify-center text-white font-bold shadow-lg shadow-rye-accent/20 group-hover:scale-105 transition-transform">
               {user?.name?.charAt(0) || 'U'}
             </div>
             <div className="overflow-hidden">
               <div className="text-sm font-bold truncate group-hover:text-rye-accent transition-colors">{user?.name || 'User'}</div>
               <button onClick={(e) => { e.stopPropagation(); handleLogout(); }} className="text-[10px] text-rye-text-muted hover:text-rye-danger transition-colors uppercase font-bold tracking-wider">Logout</button>
             </div>
          </div>
          <div className="flex items-center gap-2 mb-2">
             <Server size={14} className={backendStatus.includes('Connected') ? 'text-rye-success' : 'text-rye-danger'} />
             <span className="text-[10px] font-mono uppercase tracking-wider">{backendStatus}</span>
          </div>
          <div className="flex items-center justify-between mb-4">
             <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isOffline ? 'bg-rye-danger shadow-[0_0_8px_#f87171]' : 'bg-rye-success shadow-[0_0_8px_#34d399]'}`} />
                <span className="text-xs font-medium uppercase tracking-wider">{isOffline ? 'Offline' : 'Connected'}</span>
             </div>
             <button onClick={() => setIsOffline(!isOffline)} className="text-rye-text-muted hover:text-rye-accent transition-colors">
                {isOffline ? <WifiOff size={16} /> : <Wifi size={16} />}
             </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-14 border-b border-rye-border px-6 flex items-center justify-between bg-rye-surface/50 backdrop-blur-sm z-10">
          <div className="flex items-center gap-3 text-sm">
             <span className="font-bold text-rye-text-primary">RYE</span>
             <span className="text-rye-border">|</span>
             {stats?.isMock ? (
               <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold uppercase tracking-widest shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                 <Sparkles size={11} className="animate-spin-slow" /> Demo Sandbox Active
               </span>
             ) : (
               <span className="text-rye-text-muted">Sandbox Company US d1e7</span>
             )}
          </div>
          
          <div className="flex-1"></div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => {
                const token = localStorage.getItem('rye_token');
                window.location.href = `${BACKEND_URL}/auth/qbo/connect?token=${token}`;
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-rye-accent text-rye-accent text-sm font-medium hover:bg-rye-accent/10 transition-all"
            >
              <RefreshCw size={16} />
              <span>Reconnect QBO</span>
            </button>
            {['invoices', 'bills', 'customers', 'journal'].includes(activeTab) && (
              <button 
                onClick={handleExport}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-rye-border text-sm font-medium hover:bg-rye-surface-2 transition-all"
              >
                <Download size={16} />
                <span>Export ({
                  activeTab === 'invoices' ? invoices.length :
                  activeTab === 'bills' ? bills.length :
                  activeTab === 'customers' ? customers.length :
                  activeTab === 'accounts' ? accounts.length :
                  journalEntries.length
                })</span>
              </button>
            )}
            
            {['invoices', 'bills', 'customers', 'journal', 'accounts'].includes(activeTab) && (
              <button 
                onClick={() => {
                  if (activeTab === 'invoices') setIsInvoiceModalOpen(true);
                  else if (activeTab === 'bills') setIsBillModalOpen(true);
                  else if (activeTab === 'customers') setIsCustomerModalOpen(true);
                  else if (activeTab === 'journal') setIsJournalModalOpen(true);
                  else if (activeTab === 'accounts') setIsAccountModalOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-rye-success text-white text-sm font-bold hover:brightness-110 transition-all shadow-lg shadow-rye-success/10"
              >
                <Plus size={18} />
                <span>New {
                  activeTab === 'invoices' ? 'Invoice' :
                  activeTab === 'bills' ? 'Bill' :
                  activeTab === 'customers' ? 'Customer' :
                  activeTab === 'accounts' ? 'Account' :
                  'Journal Entry'
                }</span>
                <span className="ml-1 text-[10px] bg-white/20 px-1.5 py-0.5 rounded uppercase">{activeTab.charAt(0)}</span>
              </button>
            )}

            <div className="flex items-center gap-2 ml-2 border-l border-rye-border pl-4">
              <div className="w-8 h-8 rounded-full bg-rye-accent/20 flex items-center justify-center text-rye-accent font-bold text-xs cursor-pointer hover:ring-2 ring-rye-accent/20 transition-all">
                {user?.name?.charAt(0) || 'U'}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-8 bg-rye-bg custom-scrollbar relative">
          <div className="max-w-7xl mx-auto">
            <AnimatePresence mode="wait">
              {activeTab === 'dashboard' && (
                <motion.div 
                  key="dashboard" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                  className="space-y-8"
                >
                  <div className="flex justify-between items-end">
                    <div>
                      <h2 className="text-3xl font-bold font-display mb-1">Command Center</h2>
                      <p className="text-rye-text-secondary">System healthy. Bidirectional data stream is stable.</p>
                    </div>
                    <div className="flex gap-3">
                       <button 
                         onClick={triggerSync} 
                         disabled={syncing}
                         className="btn-primary py-2 text-sm px-5 flex items-center gap-2"
                       >
                         <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> 
                         <span>{syncing ? 'Syncing...' : 'Sync QuickBooks'}</span>
                       </button>
                       <button onClick={fetchAllData} className="btn-secondary py-2 text-sm px-5 flex items-center gap-2">
                         <RefreshCw size={14} className={loadingStats ? 'animate-spin' : ''} /> 
                         <span>Refresh All</span>
                       </button>
                    </div>
                  </div>

                  {syncing && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }} 
                      animate={{ opacity: 1, y: 0 }} 
                      exit={{ opacity: 0, y: -10 }}
                      className="glass-card p-6 border-rye-accent/30 bg-rye-accent/[0.02] flex items-center justify-between"
                    >
                       <div className="flex items-center gap-4 flex-1 mr-8">
                          <div className="p-3 rounded-xl bg-rye-accent/10 text-rye-accent animate-spin-slow">
                             <RefreshCw size={20} />
                          </div>
                          <div className="flex-1 space-y-2">
                             <div className="flex justify-between items-center text-xs font-bold text-white uppercase tracking-wider">
                                <span>{syncStep}</span>
                                <span>{syncProgress}%</span>
                             </div>
                             <div className="w-full bg-rye-surface-2 rounded-full h-1.5 overflow-hidden border border-rye-border">
                                <div className="bg-rye-accent h-full transition-all duration-300" style={{ width: `${syncProgress}%` }} />
                             </div>
                          </div>
                       </div>
                       <div className="text-[10px] text-rye-text-muted font-bold uppercase tracking-widest border border-rye-border px-2.5 py-1 rounded-md bg-rye-surface-2">Syncing Live</div>
                    </motion.div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard 
                      title="Total Accounts Receivable" 
                      value={formatCurrency(stats.totalReceivable)} 
                      icon={TrendingUp} color="#34d399" 
                      change={12.5}
                      loading={loadingStats}
                      data={stats.revenueData ? stats.revenueData.map((d: any) => ({ ...d, v: d.value || 0 })) : []}
                    />
                    <StatCard 
                      title="Total Accounts Payable" 
                      value={formatCurrency(stats.totalPayable)} 
                      icon={TrendingDown} color="#f87171" 
                      change={-3.2}
                      loading={loadingStats}
                      data={stats.revenueData ? stats.revenueData.map((d: any) => ({ ...d, v: (d.value || 0) * 0.8 })) : []}
                    />
                    <StatCard 
                      title="Cash on Hand" 
                      value={formatCurrency(stats.cashOnHand)} 
                      icon={DollarSign} color="#fbbf24" 
                      change={5.4}
                      loading={loadingStats}
                      data={stats.revenueData ? stats.revenueData.map((d: any) => ({ ...d, v: (d.value || 0) * 1.2 })) : []}
                    />
                    <StatCard 
                      title="Sync Health" 
                      value="98.2%" 
                      icon={Zap} color="#818cf8" 
                      change={0.5}
                      loading={loadingStats}
                      data={stats.revenueData ? stats.revenueData.map((d: any) => ({ ...d, v: 80 + Math.random() * 20 })) : []}
                    />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-8">
                      <div className="glass-card p-6 h-[350px]">
                        <div className="flex justify-between items-center mb-6">
                          <h3 className="font-bold text-xl font-display">Revenue Performance</h3>
                          <div className="flex gap-2">
                            {['7D', '1M', '1Y'].map(t => (
                              <button 
                                key={t} 
                                onClick={() => setRevenueTimeframe(t as '7D' | '1M' | '1Y')}
                                className={`px-3 py-1 rounded-lg text-[10px] font-bold border transition-all ${revenueTimeframe === t ? 'bg-rye-accent border-rye-accent text-white' : 'border-rye-border text-rye-text-muted hover:border-rye-accent hover:text-white'}`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>
                        <ResponsiveContainer width="100%" height="80%">
                          <AreaChart data={getFilteredRevenueData()}>
                            <defs>
                              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4f9ef8" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#4f9ef8" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                            <XAxis dataKey="name" stroke="#64748b" fontSize={10} axisLine={false} tickLine={false} />
                            <YAxis stroke="#64748b" fontSize={10} axisLine={false} tickLine={false} />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', fontSize: '12px' }}
                              itemStyle={{ color: '#4f9ef8' }}
                            />
                            <Area type="monotone" dataKey="value" stroke="#4f9ef8" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="space-y-4">
                         <div className="flex justify-between items-center px-2">
                            <h3 className="font-bold text-lg font-display">Recent Activity</h3>
                            <button onClick={() => setActiveTab('invoices')} className="text-[10px] font-bold text-rye-accent uppercase hover:underline">View All</button>
                         </div>
                         <QboDataTable 
                            title="Recent Activity"
                            data={invoices.slice(0, 5)}
                            loading={loadingData}
                            columns={[
                              { key: 'DocNumber', label: 'Ref #', render: (row: any) => row.DocNumber || row.docNumber || '-' },
                              { key: 'CustomerRef', label: 'Entity', render: (row: any) => row.CustomerRef?.name || row.customerName || row.customerRef?.name || '-' },
                              { key: 'TotalAmt', label: 'Amount', render: (row: any) => formatCurrency(row.TotalAmt !== undefined ? row.TotalAmt : (row.totalAmount !== undefined ? row.totalAmount : 0)) },
                              { key: 'DueDate', label: 'Status', render: (row: any) => {
                                 if (row.syncStatus === 'PENDING') return 'Pending Sync';
                                 const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
                                 const due = row.DueDate || row.dueDate;
                                 return bal === 0 ? 'Paid' : (due && new Date(due) < new Date() ? 'Overdue' : 'Sent');
                              }}
                            ]}
                         />
                      </div>
                    </div>

                    <div className="glass-card p-6 flex flex-col h-full min-h-[600px]">
                      <div className="flex justify-between items-center mb-6">
                        <h3 className="font-bold text-xl font-display">System Feed</h3>
                        <Activity size={18} className="text-rye-accent" />
                      </div>
                      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4">
                        {logs.length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center text-rye-text-muted opacity-50">
                             <Clock size={40} className="mb-2" />
                             <p className="text-sm italic">No recent activity</p>
                          </div>
                        ) : logs.map((log) => (
                          <div key={log.id} className="p-3 rounded-xl bg-rye-surface-2 border border-rye-border hover:border-rye-accent/30 transition-all group">
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-[10px] font-bold text-rye-accent uppercase">{log.action}</span>
                              <span className="text-[10px] text-rye-text-muted">{log.time}</span>
                            </div>
                            <div className="text-xs text-rye-text-secondary leading-relaxed">{log.details}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

            {activeTab === 'invoices' && (
              <motion.div 
                key="invoices" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <QboDataTable 
                  title="Invoices" 
                  data={invoices} 
                  loading={loadingData}
                  onRefresh={fetchAllData}
                    columns={[
                    { key: 'DocNumber', label: 'Reference', render: (row: any) => row.DocNumber || row.docNumber || '-' },
                    { key: 'CustomerRef', label: 'Customer', render: (row: any) => row.CustomerRef?.name || row.customerName || row.customerRef?.name || '-' },
                    { key: 'TxnDate', label: 'Date', render: (row: any) => row.TxnDate || row.txnDate || '-' },
                    { key: 'DueDate', label: 'Due Date', render: (row: any) => row.DueDate || row.dueDate || '-' },
                    { key: 'TotalAmt', label: 'Amount', render: (row: any) => formatCurrency(row.TotalAmt !== undefined ? row.TotalAmt : (row.totalAmount !== undefined ? row.totalAmount : 0)) },
                    { key: 'Balance', label: 'Balance', render: (row: any) => formatCurrency(row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0)) },
                    { 
                       key: 'Status', 
                       label: 'Status',
                       render: (row: any) => {
                         if (row.syncStatus === 'PENDING') return 'Pending Sync';
                         const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
                         const due = row.DueDate || row.dueDate;
                         return bal === 0 ? 'Paid' : (due && new Date(due) < new Date() ? 'Overdue' : 'Sent');
                       }
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      render: (row: any) => {
                        const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
                        return (
                          <div className="flex gap-2">
                              {bal > 0 && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleMarkAsPaid(row); }}
                                  className="px-2 py-1 rounded bg-rye-success/10 text-rye-success hover:bg-rye-success hover:text-white text-[10px] font-bold uppercase transition-all"
                                >
                                  Mark Paid
                                </button>
                              )}
                          </div>
                        );
                      }
                    }
                  ]} 
                />
              </motion.div>
            )}

            {activeTab === 'bills' && (
              <motion.div 
                key="bills" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <QboDataTable 
                  title="Bills" 
                  data={bills} 
                  loading={loadingData}
                  onRefresh={fetchAllData}
                  columns={[
                    { key: 'DocNumber', label: 'Reference', render: (row: any) => row.DocNumber || row.docNumber || '-' },
                    { key: 'VendorRef', label: 'Vendor', render: (row: any) => row.VendorRef?.name || row.vendorName || row.vendorRef?.name || '-' },
                    { key: 'TxnDate', label: 'Date', render: (row: any) => row.TxnDate || row.txnDate || '-' },
                    { key: 'DueDate', label: 'Due Date', render: (row: any) => row.DueDate || row.dueDate || '-' },
                    { key: 'TotalAmt', label: 'Amount', render: (row: any) => formatCurrency(row.TotalAmt !== undefined ? row.TotalAmt : (row.totalAmount !== undefined ? row.totalAmount : 0)) },
                    { key: 'Balance', label: 'Balance', render: (row: any) => formatCurrency(row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0)) },
                    { 
                       key: 'Status', 
                       label: 'Status',
                       render: (row: any) => {
                         if (row.syncStatus === 'PENDING') return 'Pending Sync';
                         const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
                         return bal === 0 ? 'Paid' : 'Pending';
                       }
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      render: (row: any) => {
                        const bal = row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0);
                        return (
                          <div className="flex gap-2">
                              {bal > 0 && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleMarkBillAsPaid(row); }}
                                  className="px-2 py-1 rounded bg-rye-success/10 text-rye-success hover:bg-rye-success hover:text-white text-[10px] font-bold uppercase transition-all"
                                >
                                  Mark Paid
                                </button>
                              )}
                          </div>
                        );
                      }
                    }
                  ]} 
                />
              </motion.div>
            )}

            {activeTab === 'customers' && (
              <motion.div 
                key="customers" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <QboDataTable 
                  title="Customers" 
                  data={customers} 
                  loading={loadingData}
                  onRefresh={fetchAllData}
                  columns={[
                    { key: 'DisplayName', label: 'Name', render: (row: any) => row.DisplayName || row.displayName || '-' },
                    { key: 'CompanyName', label: 'Company', render: (row: any) => row.CompanyName || row.companyName || '-' },
                    { key: 'PrimaryEmailAddr', label: 'Email', render: (row: any) => row.PrimaryEmailAddr?.Address || row.email || '-' },
                    { key: 'PrimaryPhone', label: 'Phone', render: (row: any) => row.PrimaryPhone?.FreeFormNumber || row.phone || '-' },
                    { key: 'Balance', label: 'Balance', render: (row: any) => formatCurrency(row.Balance !== undefined ? row.Balance : (row.balance !== undefined ? row.balance : 0)) },
                    { 
                      key: 'actions', 
                      label: 'Actions', 
                      render: (row: any) => (
                        <div className="flex gap-2">
                          <button onClick={() => openEditCustomerModal(row)} className="p-1.5 rounded-lg bg-rye-accent/10 text-rye-accent hover:bg-rye-accent hover:text-white transition-all">
                            <Settings size={14} />
                          </button>
                          <button onClick={() => handleDeleteCustomer(row.Id || row.qboId)} disabled={isDeletingCustomer} className="p-1.5 rounded-lg bg-rye-danger/10 text-rye-danger hover:bg-rye-danger hover:text-white transition-all">
                            <X size={14} />
                          </button>
                        </div>
                      ) 
                    }
                  ]} 
                />
              </motion.div>
            )}

              {activeTab === 'journal' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h2 className="text-3xl font-bold font-display">Journal Entries</h2>
                      <p className="text-sm text-rye-text-muted mt-1">Direct ledger adjustments and internal recordings.</p>
                    </div>
                    <button onClick={() => setIsJournalModalOpen(true)} className="btn-primary py-2.5 px-6 text-xs flex items-center gap-2">
                      <Plus size={14} /> New Journal Entry
                    </button>
                  </div>
                  <QboDataTable 
                    title="Journal Entries"
                    data={journalEntries}
                    loading={loadingData}
                    onRefresh={fetchAllData}
                    columns={[
                      { key: 'DocNumber', label: 'Doc #' },
                      { key: 'TxnDate', label: 'Date' },
                      { 
                        key: 'PrivateNote', 
                        label: 'Memo',
                        render: (row: any) => row.PrivateNote || 'No memo'
                      },
                      { 
                        key: 'Line', 
                        label: 'Impact',
                        render: (row: any) => {
                          const debit = row.Line?.find((l: any) => l.JournalEntryLineDetail?.PostingType === 'Debit');
                          return debit ? formatCurrency(debit.Amount) : '-';
                        }
                      },
                      { 
                        key: 'Status', 
                        label: 'Status',
                        render: () => 'Recorded'
                      }
                    ]}
                  />
                </div>
              )}

              {activeTab === 'accounts' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h2 className="text-3xl font-bold font-display">Chart of Accounts</h2>
                      <p className="text-sm text-rye-text-muted mt-1">Real-time ledger accounts and current balances.</p>
                    </div>
                    <button onClick={() => setIsAccountModalOpen(true)} className="btn-primary py-2.5 px-6 text-xs flex items-center gap-2">
                      <Plus size={14} /> New Account
                    </button>
                  </div>
                  <QboDataTable 
                    title="Accounts"
                    data={accounts}
                    loading={loadingData}
                    onRefresh={fetchAllData}
                    columns={[
                      { key: 'qboId', label: 'Account ID', render: (row: any) => row.qboId || '-' },
                      { key: 'name', label: 'Name', render: (row: any) => row.name || '-' },
                      { key: 'accountType', label: 'Type', render: (row: any) => row.accountType || '-' },
                      { 
                        key: 'currentBalance', 
                        label: 'Balance',
                        render: (row: any) => formatCurrency(row.currentBalance || 0)
                      }
                    ]}
                  />
                </div>
              )}

              {activeTab === 'settings' && (
                <motion.div 
                  key="settings" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                  className="max-w-4xl"
                >
                  <h2 className="text-3xl font-bold font-display mb-8">Settings & Management</h2>
                  
                  <div className="space-y-6">
                    <div className="glass-card">
                      <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><UserIcon className="text-rye-accent" size={20} /> User Profile</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Account Holder</div>
                          <div className="text-sm font-medium">{user?.name || 'Loading...'}</div>
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Security Level</div>
                          <div className="text-sm font-medium flex items-center gap-1"><ShieldCheck size={14} className="text-rye-success" /> Administrator</div>
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Email Address</div>
                          <div className="text-sm font-medium">{user?.email || 'Loading...'}</div>
                        </div>
                      </div>
                    </div>

                    <div className="glass-card border-rye-accent/20">
                      <div className="flex justify-between items-start mb-6">
                        <div>
                           <h3 className="font-bold text-lg flex items-center gap-2"><Cloud className="text-rye-accent" size={20} /> QuickBooks Integration</h3>
                           <p className="text-xs text-rye-text-muted mt-1">Manage integration modes, cache seeding, and connection states.</p>
                        </div>
                        {stats?.isMock ? (
                          <div className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                            <Sparkles size={10} className="animate-spin-slow" /> Demo Sandbox Active
                          </div>
                        ) : (
                          <div className="px-3 py-1 rounded-full bg-rye-success/10 border border-rye-border text-rye-success text-[10px] font-bold uppercase tracking-wider">
                            Live QuickBooks Active
                          </div>
                        )}
                      </div>

                      {/* Mode Selector Segmented Control */}
                      <div className="mb-8">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider block mb-2">Integration Mode</label>
                        <div className="p-1 bg-rye-bg rounded-xl border border-rye-border flex gap-1 inline-flex">
                          <button
                            type="button"
                            onClick={() => {
                              if (!stats?.isMock) {
                                handleToggleMode('DEMO', settingsTemplate);
                              }
                            }}
                            className={`px-5 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                              stats?.isMock 
                                ? 'bg-rye-surface-2 text-white shadow-sm' 
                                : 'text-rye-text-secondary hover:text-white'
                            }`}
                          >
                            <Sparkles size={14} className={stats?.isMock ? 'text-amber-400' : ''} />
                            Demo Sandbox
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (stats?.isMock) {
                                handleToggleMode('LIVE');
                              }
                            }}
                            className={`px-5 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                              !stats?.isMock 
                                ? 'bg-rye-surface-2 text-white shadow-sm' 
                                : 'text-rye-text-secondary hover:text-white'
                            }`}
                          >
                            <Cloud size={14} className={!stats?.isMock ? 'text-rye-accent' : ''} />
                            Live QuickBooks
                          </button>
                        </div>
                      </div>

                      {/* Conditional Options */}
                      {stats?.isMock ? (
                        <div className="p-6 rounded-xl bg-rye-surface-2 border border-rye-border mb-8 space-y-4">
                          <div className="flex items-center justify-between flex-wrap gap-4">
                            <div>
                              <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                                <Database size={16} className="text-amber-400" />
                                Industry Seeding Template
                              </h4>
                              <p className="text-xs text-rye-text-secondary mt-1">
                                Populate mock database cache with pre-generated industry-specific data.
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="relative">
                                <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rye-text-muted" size={14} />
                                <select
                                  value={settingsTemplate}
                                  onChange={(e) => setSettingsTemplate(e.target.value)}
                                  className="bg-rye-bg border border-rye-border rounded-lg py-2 pl-9 pr-8 focus:border-rye-accent outline-none text-xs text-white appearance-none cursor-pointer font-medium"
                                >
                                  <option value="SAAS">SaaS Startup</option>
                                  <option value="ECOMMERCE">E-commerce Store</option>
                                  <option value="SERVICES">Professional Services</option>
                                </select>
                                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-rye-text-muted">
                                  <ChevronRight size={12} className="rotate-90" />
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleApplyTemplate(settingsTemplate)}
                                disabled={loadingStats}
                                className="btn-primary py-2 px-4 text-xs font-bold flex items-center gap-1.5"
                              >
                                <RefreshCw size={12} className={loadingStats ? 'animate-spin' : ''} />
                                Apply & Re-seed
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-6 rounded-xl bg-rye-surface-2 border border-rye-border mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <div className="p-3 rounded-lg bg-white shrink-0">
                               <img src="https://quickbooks.intuit.com/oidam/intuit/ic/en_us/quickbooks/logos/qbo_logo_horizontal.png" alt="QBO" className="h-4" />
                            </div>
                            <div>
                               <div className="text-sm font-bold text-white">QuickBooks Production / Sandbox Live</div>
                               <div className="text-xs text-rye-text-muted">
                                 {stats.realmId ? `Realm/Company ID: ${stats.realmId}` : 'No active Live connection'}
                               </div>
                            </div>
                          </div>
                          <div className="flex gap-3 flex-wrap items-center">
                            <button 
                              type="button"
                              onClick={() => {
                                const token = localStorage.getItem('rye_token');
                                window.location.href = `${BACKEND_URL}/auth/qbo/connect?token=${token}`;
                              }}
                              className="btn-primary py-2 px-6 text-xs flex items-center gap-2"
                            >
                              <Cloud size={14} /> Connect to QuickBooks
                            </button>
                            {stats.realmId && (
                              <button 
                                type="button"
                                onClick={handleDisconnect} 
                                className="text-rye-danger hover:underline text-xs font-bold uppercase tracking-wider flex items-center gap-1"
                              >
                                <PowerOff size={14} /> Disconnect
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex gap-4">
                        <button onClick={() => setIsLogsModalOpen(true)} className="btn-secondary py-2 text-xs flex-1 flex items-center justify-center gap-2">
                           <FileText size={14} /> View API Logs
                        </button>
                        {stats?.isMock && (
                          <button 
                            onClick={() => {
                              showToast('Resetting Sandbox Data...', 'success');
                              addLog('Sandbox Reset', 'Clearing local session and refreshing data.');
                              setTimeout(() => {
                                fetchAllData();
                                showToast('Sandbox Reset Complete', 'success');
                              }, 1500);
                            }} 
                            className="btn-secondary py-2 text-xs flex-1 flex items-center justify-center gap-2"
                          >
                             <RefreshCw size={14} /> Reset Sandbox Data
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="glass-card border-rye-danger/20">
                      <h3 className="font-bold text-lg mb-2 text-rye-danger">Danger Zone</h3>
                      <p className="text-sm text-rye-text-secondary mb-6">Permanently delete your RYE account and all associated local data.</p>
                      <button className="text-rye-danger border border-rye-danger/30 px-6 py-2 rounded-xl text-xs font-bold hover:bg-rye-danger/10 transition-colors">Delete Account</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* New Invoice Modal */}
          <AnimatePresence>
            {isInvoiceModalOpen && (
              <Modal title="Create New QBO Invoice" onClose={() => setIsInvoiceModalOpen(false)} maxWidth="max-w-2xl" formId="invoice-form">
                <form id="invoice-form" onSubmit={handleCreateInvoice} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2 md:col-span-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Select Customer *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">C</span>
                      </div>
                      <select 
                        required
                        value={newInvoiceCustomerId}
                        onChange={(e) => setNewInvoiceCustomerId(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 px-4 focus:border-rye-accent outline-none text-sm"
                      >
                        <option value="">Choose a customer...</option>
                        {customers.map((c: any) => (
                          <option key={c.Id || c.qboId || c.id} value={c.Id || c.qboId || c.id}>{c.DisplayName || c.displayName}</option>
                        ))}
                      </select>
                      {customers.length === 0 && <p className="text-[10px] text-rye-danger animate-pulse">No customers found. Create one first!</p>}
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Amount ($) *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">A</span>
                      </div>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="number" step="0.01" required placeholder="0.00" 
                          value={newInvoiceAmount} onChange={(e) => setNewInvoiceAmount(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Due Date *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">D</span>
                      </div>
                      <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="date" required
                          min={new Date().toISOString().split('T')[0]}
                          value={newInvoiceDueDate} onChange={(e) => setNewInvoiceDueDate(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Invoice Description / Memo</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">M</span>
                      </div>
                      <div className="relative">
                        <MessageSquare className="absolute left-4 top-4 text-rye-text-muted" size={16} />
                        <textarea 
                          placeholder="What is this invoice for?" 
                          value={newInvoiceDescription} onChange={(e) => setNewInvoiceDescription(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none min-h-[100px] resize-none text-sm"
                        ></textarea>
                      </div>
                    </div>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isCustomerModalOpen && (
              <Modal title={isEditMode ? "Edit QuickBooks Customer" : "Add New QuickBooks Customer"} onClose={() => setIsCustomerModalOpen(false)} formId="customer-form">
                <form id="customer-form" onSubmit={handleCreateCustomer} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Full Name *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">N</span>
                      </div>
                      <div className="relative">
                        <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="text" required placeholder="John Doe" 
                          value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Company Name</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">C</span>
                      </div>
                      <div className="relative">
                        <Building className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="text" placeholder="Acme Inc." 
                          value={newCustomerCompany} onChange={(e) => setNewCustomerCompany(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Email Address *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">E</span>
                      </div>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="email" required placeholder="john@example.com" 
                          value={newCustomerEmail} onChange={(e) => setNewCustomerEmail(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Phone Number</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">P</span>
                      </div>
                      <div className="flex gap-2">
                        <select 
                          value={selectedCountryCode}
                          onChange={(e) => setSelectedCountryCode(e.target.value)}
                          className="bg-rye-surface-2 border border-rye-border rounded-xl py-3 px-3 focus:border-rye-accent outline-none text-xs w-[100px]"
                        >
                          {COUNTRIES.map(c => (
                            <option key={c.name} value={c.code}>{c.flag} {c.code}</option>
                          ))}
                        </select>
                        <div className="relative flex-1">
                          <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                          <input 
                            type="text" placeholder="555-0000" 
                            value={newCustomerPhone} onChange={(e) => setNewCustomerPhone(e.target.value)}
                            className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          {/* New Bill Modal */}
          <AnimatePresence>
            {isBillModalOpen && (
              <Modal title="Create New QBO Bill" onClose={() => setIsBillModalOpen(false)} maxWidth="max-w-2xl" formId="bill-form">
                <form id="bill-form" onSubmit={handleCreateBill} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2 md:col-span-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Select Vendor *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">V</span>
                      </div>
                      <select 
                        required
                        value={newBillVendorId}
                        onChange={(e) => setNewBillVendorId(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 px-4 focus:border-rye-accent outline-none text-sm"
                      >
                        <option value="">Choose a vendor...</option>
                        {vendors.map((v: any) => (
                          <option key={v.Id || v.qboId || v.id} value={v.Id || v.qboId || v.id}>{v.DisplayName || v.displayName}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Amount ($) *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">A</span>
                      </div>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="number" step="0.01" required placeholder="0.00" 
                          value={newBillAmount} onChange={(e) => setNewBillAmount(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Due Date *</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">D</span>
                      </div>
                      <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="date" required
                          min={new Date().toISOString().split('T')[0]}
                          value={newBillDueDate} onChange={(e) => setNewBillDueDate(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Bill Description / Memo</label>
                        <span className="text-[10px] text-rye-accent font-mono bg-rye-accent/10 px-1.5 py-0.5 rounded">M</span>
                      </div>
                      <div className="relative">
                        <MessageSquare className="absolute left-4 top-4 text-rye-text-muted" size={16} />
                        <textarea 
                          placeholder="Internal memo for this bill..." 
                          value={newBillDescription} onChange={(e) => setNewBillDescription(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none min-h-[100px] resize-none text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isJournalModalOpen && (
              <Modal title="New Journal Entry" onClose={() => setIsJournalModalOpen(false)} maxWidth="max-w-xl" formId="journal-form">
                <form id="journal-form" onSubmit={handleCreateJournalEntry} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Amount ($) *</label>
                    <div className="relative">
                      <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                      <input 
                        type="text" required placeholder="0.00" 
                        value={newJournalAmount} onChange={(e) => setNewJournalAmount(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Description / Memo *</label>
                    <div className="relative">
                      <MessageSquare className="absolute left-4 top-4 text-rye-text-muted" size={16} />
                      <textarea 
                        required placeholder="What is this adjustment for?" 
                        value={newJournalDescription} onChange={(e) => setNewJournalDescription(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none min-h-[100px] resize-none text-sm"
                      />
                    </div>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isAccountModalOpen && (
              <Modal title="Create New QBO Account" onClose={() => setIsAccountModalOpen(false)} maxWidth="max-w-xl" formId="account-form">
                <form id="account-form" onSubmit={handleCreateAccount} className="space-y-6">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Account Name *</label>
                      <div className="relative">
                        <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="text" required placeholder="Checking, Expansion Savings, Travel Expense..." 
                          value={newAccountName} onChange={(e) => setNewAccountName(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Account Type *</label>
                      <select 
                        required
                        value={newAccountType}
                        onChange={(e) => setNewAccountType(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 px-4 focus:border-rye-accent outline-none text-sm"
                      >
                        <option value="Bank">Bank (Asset)</option>
                        <option value="Other Current Asset">Other Current Asset</option>
                        <option value="Income">Income</option>
                        <option value="Expense">Expense</option>
                        <option value="Equity">Equity</option>
                        <option value="Liability">Liability</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-rye-text-muted uppercase tracking-wider">Initial Balance ($)</label>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
                        <input 
                          type="number" step="0.01" placeholder="0.00" 
                          value={newAccountBalance} onChange={(e) => setNewAccountBalance(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3 pl-10 pr-4 focus:border-rye-accent outline-none text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          {/* API Logs Modal */}
          <AnimatePresence>
            {isLogsModalOpen && (
              <Modal title="Integration API Logs" onClose={() => setIsLogsModalOpen(false)} maxWidth="max-w-2xl">
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {logs.length === 0 ? (
                    <div className="py-12 text-center text-rye-text-muted italic">No logs recorded in this session.</div>
                  ) : (
                    logs.map(log => (
                      <div key={log.id} className="p-3 rounded-lg bg-rye-surface-2 border border-rye-border flex items-start gap-3 hover:border-rye-accent/30 transition-colors">
                        <div className="text-[10px] font-mono text-rye-accent bg-rye-accent/10 px-1.5 py-0.5 rounded">{log.time}</div>
                        <div>
                          <div className="text-xs font-bold text-white uppercase tracking-wider mb-1">{log.action}</div>
                          <div className="text-xs text-rye-text-muted">{log.details}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Modal>
            )}
          </AnimatePresence>
        </main>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [stage, setStage] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === 'true') {
      localStorage.setItem('rye_connected', 'true');
      return 'DASHBOARD';
    }
    
    // Smart Login: If we have a token and are connected to QBO, go to Dashboard. Otherwise to Connect screen.
    const token = localStorage.getItem('rye_token');
    const connected = localStorage.getItem('rye_connected');
    if (token) {
      return connected === 'true' ? 'DASHBOARD' : 'CONNECT';
    }
    
    return 'AUTH';
  });

  const [initialIsLogin, setInitialIsLogin] = useState(false);

  const handleStart = (isLogin: boolean) => {
    setInitialIsLogin(isLogin);
    setStage('AUTH');
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === 'true') {
      window.history.replaceState({}, document.title, "/");
    }
  }, []);

  return (
    <div className="text-rye-text-primary min-h-screen">
      <AnimatePresence mode="wait">
        {stage === 'WELCOME' && <WelcomeStage key="welcome" onStart={handleStart} />}
        {stage === 'AUTH' && <AuthStage key="auth" initialIsLogin={initialIsLogin} onAuthSuccess={(connected: boolean) => setStage(connected ? 'DASHBOARD' : 'CONNECT')} />}
        {stage === 'CONNECT' && <ConnectStage key="connect" />}
        {stage === 'DASHBOARD' && <DashboardStage key="dashboard" />}
      </AnimatePresence>
    </div>
  );
}
