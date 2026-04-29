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
  Search, 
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
  Clock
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

// --- CONFIG ---
const BACKEND_URL = 'http://localhost:3001';

// --- COMPONENTS ---

const StatCard = ({ title, value, change, icon: Icon, color, loading }: any) => (
  <div className="glass-card overflow-hidden relative">
    {loading && <div className="absolute inset-0 bg-rye-surface-2/30 backdrop-blur-[1px] flex items-center justify-center z-10"><RefreshCw className="animate-spin text-rye-accent" size={16} /></div>}
    <div className="flex justify-between items-start mb-4">
      <div className={`p-2 rounded-lg bg-opacity-10`} style={{ backgroundColor: `${color}20` }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div className={`flex items-center gap-1 text-xs font-medium ${change >= 0 ? 'text-rye-success' : 'text-rye-danger'}`}>
        {change >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
        {Math.abs(change)}%
      </div>
    </div>
    <div className="text-rye-text-secondary text-sm font-medium mb-1">{title}</div>
    <div className="text-2xl font-bold font-display">{value}</div>
  </div>
);

const QboDataTable = ({ title, data, columns, onRefresh, loading, searchTerm, setSearchTerm }: any) => {
  const filteredData = data.filter((item: any) => {
    return Object.values(item).some(val => 
      String(val).toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="glass-card">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h3 className="font-bold text-xl font-display">{title}</h3>
          <p className="text-xs text-rye-text-muted mt-1">{filteredData.length} records found</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
             <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-rye-text-muted" size={16} />
             <input 
               type="text" placeholder="Filter records..." 
               value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
               className="w-full bg-rye-surface-2 border border-rye-border rounded-lg py-2 pl-10 pr-4 text-xs focus:border-rye-accent outline-none"
             />
          </div>
          <button className="btn-secondary py-2 text-xs px-3" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> {loading ? 'Syncing...' : 'Refresh'}
          </button>
          <button className="btn-secondary py-2 text-xs px-3"><Download size={14} /> Export</button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[10px] font-bold text-rye-text-muted uppercase tracking-[0.2em] border-b border-rye-border">
              {columns.map((col: any) => (
                <th key={col.key} className="pb-4 px-4">{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(5).fill(0).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {columns.map((col: any) => (
                    <td key={col.key} className="py-4 px-4">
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
                const isNew = item.MetaData?.CreateTime && (new Date().getTime() - new Date(item.MetaData.CreateTime).getTime() < 180000); // 3 mins
                
                return (
                  <motion.tr 
                    initial={isNew ? { backgroundColor: 'rgba(79, 158, 248, 0.1)' } : {}}
                    animate={isNew ? { backgroundColor: 'rgba(79, 158, 248, 0)' } : {}}
                    transition={{ duration: 5 }}
                    key={idx} className={`border-b border-rye-border last:border-none hover:bg-rye-surface-2 transition-colors group`}
                  >
                    {columns.map((col: any) => (
                      <td key={col.key} className="py-4 px-4 text-sm font-medium group-hover:text-white transition-colors">
                        <div className="flex items-center gap-2">
                          {col.key === columns[0].key && isNew && (
                            <span className="flex h-2 w-2 rounded-full bg-rye-accent animate-ping" />
                          )}
                          {col.render ? col.render(item) : item[col.key]}
                        </div>
                      </td>
                    ))}
                  </motion.tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const Modal = ({ title, children, onClose, maxWidth = 'max-w-lg' }: any) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} 
    />
    <motion.div 
      initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
      className={`glass-card ${maxWidth} w-full !p-0 overflow-hidden relative z-10 border-rye-accent/30 shadow-[0_0_50px_rgba(79,158,248,0.2)]`}
    >
      <div className="flex justify-between items-center p-6 border-b border-rye-border">
        <h3 className="text-xl font-bold font-display">{title}</h3>
        <button onClick={onClose} className="text-rye-text-muted hover:text-white transition-colors"><X size={20} /></button>
      </div>
      <div className="p-6">
        {children}
      </div>
    </motion.div>
  </div>
);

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

// --- HELPERS ---

const InputField = ({ label, icon: Icon, ...props }: any) => (
  <div className="space-y-2">
    <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">{label}</label>
    <div className="relative">
      <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
      <input 
        {...props}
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
  const [email, setEmail] = useState('demo@rye.com');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      // Simulate API call for the demo
      await new Promise(resolve => setTimeout(resolve, 1200));
      
      const userData = {
        id: 'demo-user-id',
        email: email,
        name: isLogin ? 'Demo User' : name,
      };
      
      localStorage.setItem('rye_user', JSON.stringify(userData));
      localStorage.setItem('rye_token', 'demo-jwt-token');
      
      onAuthSuccess();
    } catch (err) {
      setError('Invalid credentials. Please try again.');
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
            <InputField 
              label="Full Name" icon={UserIcon} type="text" placeholder="John Doe" 
              value={name} onChange={(e: any) => setName(e.target.value)} required
            />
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
    window.location.href = `${BACKEND_URL}/auth/qbo/connect`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-rye-bg relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(79,158,248,0.05)_0%,transparent_70%)]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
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
  const [history, setHistory] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({
    totalReceivable: 0,
    totalPayable: 0,
    cashOnHand: 0,
    revenueData: [{ name: 'N/A', value: 0 }]
  });
  const [loadingData, setLoadingData] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Modal/Toast States
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [toast, setToast] = useState<{msg: string, type: string} | null>(null);
  
  // New Invoice State
  const [newInvoiceAmount, setNewInvoiceAmount] = useState('');
  const [newInvoiceCustomerId, setNewInvoiceCustomerId] = useState('');
  const [newInvoiceDueDate, setNewInvoiceDueDate] = useState('');
  const [newInvoiceDescription, setNewInvoiceDescription] = useState('');
  const [creatingInvoice, setCreatingInvoice] = useState(false);

  // New Customer State
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerCompany, setNewCustomerCompany] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  // New Bill State
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillVendorId, setNewBillVendorId] = useState('');
  const [newBillDueDate, setNewBillDueDate] = useState('');
  const [newBillDescription, setNewBillDescription] = useState('');
  const [creatingBill, setCreatingBill] = useState(false);

  const socketRef = useRef<any>(null);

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

    return () => socket.disconnect();
  }, []);

  const fetchAllData = async () => {
    setLoadingStats(true);
    setLoadingData(true);
    try {
      const [statsRes, historyRes, invoicesRes, billsRes, customersRes, vendorsRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/auth/qbo/stats`),
        axios.get(`${BACKEND_URL}/auth/qbo/history`),
        axios.get(`${BACKEND_URL}/auth/qbo/invoices`),
        axios.get(`${BACKEND_URL}/auth/qbo/bills`),
        axios.get(`${BACKEND_URL}/auth/qbo/customers`),
        axios.get(`${BACKEND_URL}/auth/qbo/vendors`)
      ]);
      setStats(statsRes.data);
      setHistory(historyRes.data);
      setInvoices(invoicesRes.data);
      setBills(billsRes.data);
      setCustomers(customersRes.data);
      setVendors(vendorsRes.data);
    } catch (err: any) {
      console.error('Failed to fetch data', err);
      if (err.response?.status === 401) {
         showToast('QuickBooks session expired. Please Reconnect in Settings.', 'error');
      }
    } finally {
      setLoadingStats(false);
      setLoadingData(false);
    }
  };

  const showToast = (msg: string, type: string) => {
    setToast({ msg, type });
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
    try {
      const res = await axios.get(`${BACKEND_URL}/auth/qbo/${type}`);
      if (type === 'invoices') setInvoices(res.data);
      if (type === 'bills') setBills(res.data);
      if (type === 'customers') setCustomers(res.data);
    } catch (err: any) {
      console.error(`Failed to fetch ${type}`, err);
      if (err.response?.status === 401) {
         showToast('Session Expired. Please Re-connect QBO.', 'error');
      }
    } finally {
      setLoadingData(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect QuickBooks? All cloud tokens will be revoked.')) return;
    try {
      await axios.delete(`${BACKEND_URL}/auth/qbo/disconnect`);
      showToast('QuickBooks Disconnected', 'success');
      window.location.reload();
    } catch (err) {
      showToast('Failed to disconnect', 'error');
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingInvoice(true);
    try {
      const res = await axios.post(`${BACKEND_URL}/auth/qbo/invoices`, {
        amount: parseFloat(newInvoiceAmount),
        customerId: newInvoiceCustomerId,
        dueDate: newInvoiceDueDate,
        description: newInvoiceDescription
      });
      setIsInvoiceModalOpen(false);
      setNewInvoiceAmount('');
      setNewInvoiceDescription('');
      setNewInvoiceDueDate('');
      setSearchTerm(''); 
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

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCustomer(true);
    try {
      await axios.post(`${BACKEND_URL}/auth/qbo/customers`, {
        name: newCustomerName,
        email: newCustomerEmail,
        phone: newCustomerPhone,
        company: newCustomerCompany
      });
      setIsCustomerModalOpen(false);
      setNewCustomerName('');
      setNewCustomerEmail('');
      setNewCustomerPhone('');
      setNewCustomerCompany('');
      setSearchTerm(''); 
      triggerConfetti();
      showToast('Customer created in QBO!', 'success');
      
      const newAction = {
        jobType: 'Manual Customer Creation',
        status: 'SUCCESS',
        startedAt: new Date().toISOString()
      };
      setHistory(prev => [newAction, ...prev]);
      
      fetchAllData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to push customer.';
      showToast(errMsg, 'error');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBill(true);
    try {
      await axios.post(`${BACKEND_URL}/auth/qbo/bills`, {
        amount: parseFloat(newBillAmount),
        vendorId: newBillVendorId,
        dueDate: newBillDueDate,
        description: newBillDescription
      });
      setIsBillModalOpen(false);
      setNewBillAmount('');
      setNewBillDescription('');
      setNewBillDueDate('');
      setSearchTerm(''); 
      triggerConfetti();
      showToast(`Bill created in QBO!`, 'success');
      fetchAllData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to push bill.';
      showToast(errMsg, 'error');
    } finally {
      setCreatingBill(false);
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
    window.location.href = '/';
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'invoices', label: 'Invoices', icon: FileText },
    { id: 'bills', label: 'Bills', icon: Receipt },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      className="min-h-screen flex bg-rye-bg"
    >
      <AnimatePresence>
        {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      </AnimatePresence>

      {/* Sidebar */}
      <div className="w-64 border-r border-rye-border flex flex-col p-6 glass">
        <div className="flex items-center gap-3 mb-12">
          <div className="p-2 rounded-xl bg-rye-accent shadow-[0_0_20px_rgba(79,158,248,0.3)]">
            <RefreshCw className="text-white" size={20} />
          </div>
          <span className="font-display font-bold text-xl tracking-tight uppercase">RYE APP</span>
        </div>

        <nav className="space-y-2 flex-1">
          <div className="px-3 py-2 text-xs font-bold text-rye-text-muted uppercase tracking-[0.2em] mb-2">Main Menu</div>
          {navItems.map((item) => (
            <button 
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-300 ${
                activeTab === item.id 
                ? 'bg-rye-accent bg-opacity-20 text-rye-accent border border-rye-accent/30 shadow-[0_4px_20px_rgba(79,158,248,0.15)]' 
                : 'text-rye-text-secondary hover:bg-rye-surface-2 hover:text-rye-text-primary border border-transparent'
              }`}
            >
              <item.icon size={18} /> <span className="font-medium">{item.label}</span>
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
        {/* Header */}
        <header className="h-16 border-b border-rye-border px-8 flex items-center justify-between glass z-10">
          <div className="flex items-center gap-2">
             <Sparkles className="text-rye-accent" size={18} />
             <span className="text-sm font-bold tracking-wide uppercase bg-gradient-to-r from-white to-rye-text-muted bg-clip-text text-transparent">Rye Dashboard v1.0.2</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full bg-rye-surface-2 border border-rye-border min-w-[140px]">
               <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
               <span className="truncate">{syncing ? `${syncStep} (${syncProgress}%)` : 'Synced with QBO Cloud'}</span>
            </div>
            <button onClick={triggerSync} disabled={isOffline || syncing} className="btn-primary py-2 text-sm shadow-[0_4px_15px_rgba(79,158,248,0.3)]">
              <RefreshCw size={14} /> Global Sync
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-8 bg-rye-bg custom-scrollbar relative">
          <div className="max-w-7xl mx-auto">
            <AnimatePresence mode="wait">
              {activeTab === 'dashboard' && (
                <motion.div 
                  key="dashboard" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                >
                  <div className="flex justify-between items-end mb-8">
                    <div>
                      <h2 className="text-3xl font-bold font-display mb-1">Command Center</h2>
                      <p className="text-rye-text-secondary">System healthy. Bidirectional data stream is stable.</p>
                    </div>
                    <div className="flex gap-3">
                       <button onClick={fetchAllData} className="btn-secondary py-2 text-sm px-4">
                         <RefreshCw size={14} className={loadingStats ? 'animate-spin' : ''} /> Refresh All
                       </button>
                       <button onClick={() => { setActiveTab('customers'); setIsCustomerModalOpen(true); }} className="btn-secondary py-2 text-sm">
                         <UserPlus size={14} /> Add Customer
                       </button>
                       <button onClick={() => { setActiveTab('invoices'); setIsInvoiceModalOpen(true); }} className="btn-primary py-2 text-sm">
                         <Plus size={14} /> New Invoice
                       </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <StatCard loading={loadingStats} title="Total Receivable" value={formatCurrency(stats.totalReceivable)} change={0} icon={DollarSign} color="#4f9ef8" />
                    <StatCard loading={loadingStats} title="Total Payable" value={formatCurrency(stats.totalPayable)} change={0} icon={Receipt} color="#fbbf24" />
                    <StatCard loading={loadingStats} title="Cash on Hand" value={formatCurrency(stats.cashOnHand)} change={0} icon={CreditCard} color="#34d399" />
                    <StatCard loading={loadingStats} title="Sync Health" value="100%" change={0} icon={RefreshCw} color="#a78bfa" />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                    <div className="lg:col-span-2 glass-card h-[400px]">
                      <div className="flex justify-between items-center mb-6">
                        <h3 className="font-bold text-lg">Revenue Stream (Real-time)</h3>
                      </div>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={stats.revenueData}>
                            <defs>
                              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4f9ef8" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#4f9ef8" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#252830" vertical={false} />
                            <XAxis dataKey="name" stroke="#4a5568" fontSize={12} />
                            <YAxis stroke="#4a5568" fontSize={12} tickFormatter={(v) => `$${v}`} tickCount={6} />
                            <Tooltip contentStyle={{ backgroundColor: '#111318', borderColor: '#252830' }} />
                            <Area type="monotone" dataKey="value" stroke="#4f9ef8" strokeWidth={3} fill="url(#colorValue)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                    <div className="glass-card">
                      <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><Clock size={20} className="text-rye-accent" /> System Audit Log</h3>
                      <div className="space-y-4 max-h-[300px] overflow-y-auto custom-scrollbar pr-2">
                         {history.length === 0 ? (
                           <div className="py-10 text-center text-rye-text-muted italic text-sm">No recent activity detected.</div>
                         ) : history.map((item, i) => (
                           <motion.div 
                            initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                            key={i} className="flex gap-3 p-3 rounded-xl bg-rye-surface-2 border border-rye-border/50"
                           >
                              <CheckCircle2 size={16} className={item.status === 'SUCCESS' || item.status === 'COMPLETED' ? 'text-rye-success' : 'text-rye-warning'} shrink-0 />
                              <div>
                                <div className="text-sm font-medium">{item.jobType}</div>
                                <div className="text-[10px] text-rye-text-muted font-mono">{new Date(item.startedAt).toLocaleString()}</div>
                              </div>
                           </motion.div>
                         ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'invoices' && (
                <motion.div 
                  key="invoices" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                >
                  <div className="flex justify-end mb-4">
                    <button onClick={() => setIsInvoiceModalOpen(true)} className="btn-primary py-2 text-sm shadow-[0_0_20px_rgba(79,158,248,0.2)]">
                      <Plus size={14} /> Create New Invoice
                    </button>
                  </div>
                  <QboDataTable 
                    title="QuickBooks Invoices"
                    data={invoices}
                    loading={loadingData}
                    onRefresh={() => fetchData('invoices')}
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    columns={[
                      { key: 'DocNumber', label: 'Inv #' },
                      { key: 'CustomerRef', label: 'Customer', render: (row: any) => row.CustomerRef.name },
                      { key: 'TxnDate', label: 'Date' },
                      { key: 'DueDate', label: 'Due Date', render: (row: any) => row.DueDate || 'N/A' },
                      { key: 'TotalAmt', label: 'Amount', render: (row: any) => formatCurrency(row.TotalAmt) },
                      { key: 'Balance', label: 'Balance', render: (row: any) => (
                        <span className={`font-bold ${row.Balance > 0 ? 'text-rye-warning' : 'text-rye-success'}`}>
                          {formatCurrency(row.Balance)}
                        </span>
                      )},
                    ]}
                  />
                </motion.div>
              )}

              {activeTab === 'bills' && (
                <motion.div 
                  key="bills" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                >
                  <div className="flex justify-end mb-4">
                    <button onClick={() => setIsBillModalOpen(true)} className="btn-primary py-2 text-sm shadow-[0_0_20px_rgba(79,158,248,0.2)]">
                      <Plus size={14} /> Create New Bill
                    </button>
                  </div>
                  <QboDataTable 
                    title="QuickBooks Bills"
                    data={bills}
                    loading={loadingData}
                    onRefresh={() => fetchData('bills')}
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    columns={[
                      { key: 'DocNumber', label: 'Bill #' },
                      { key: 'VendorRef', label: 'Vendor', render: (row: any) => row.VendorRef.name },
                      { key: 'DueDate', label: 'Due Date' },
                      { key: 'TotalAmt', label: 'Total', render: (row: any) => formatCurrency(row.TotalAmt) },
                      { key: 'Balance', label: 'Remaining', render: (row: any) => formatCurrency(row.Balance) },
                    ]}
                  />
                </motion.div>
              )}

              {activeTab === 'customers' && (
                <motion.div 
                  key="customers" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                >
                  <div className="flex justify-end mb-4">
                    <button onClick={() => setIsCustomerModalOpen(true)} className="btn-primary py-2 text-sm shadow-[0_0_20px_rgba(79,158,248,0.2)]">
                      <UserPlus size={14} /> Add New Customer
                    </button>
                  </div>
                  <QboDataTable 
                    title="Master Customer List"
                    data={customers}
                    loading={loadingData}
                    onRefresh={() => fetchData('customers')}
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    columns={[
                      { key: 'DisplayName', label: 'Name' },
                      { key: 'CompanyName', label: 'Company', render: (row: any) => row.CompanyName || 'N/A' },
                      { key: 'PrimaryEmailAddr', label: 'Email', render: (row: any) => row.PrimaryEmailAddr?.Address || 'N/A' },
                      { key: 'PrimaryPhone', label: 'Phone', render: (row: any) => row.PrimaryPhone?.FreeFormNumber || 'N/A' },
                      { key: 'Balance', label: 'Outstanding', render: (row: any) => (
                        <span className="text-rye-accent font-bold">{formatCurrency(row.Balance)}</span>
                      )},
                    ]}
                  />
                </motion.div>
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
                           <p className="text-xs text-rye-text-muted mt-1">Manage your cloud tunnel and authentication tokens.</p>
                        </div>
                        <div className="px-3 py-1 rounded-full bg-rye-success/10 border border-rye-success/30 text-rye-success text-[10px] font-bold uppercase tracking-wider">Active Connection</div>
                      </div>
                      
                      <div className="p-4 rounded-xl bg-rye-surface-2 border border-rye-border mb-8 flex items-center justify-between">
                         <div className="flex items-center gap-4">
                            <div className="p-3 rounded-lg bg-white">
                               <img src="https://quickbooks.intuit.com/oidam/intuit/ic/en_us/quickbooks/logos/qbo_logo_horizontal.png" alt="QBO" className="h-4" />
                            </div>
                            <div>
                               <div className="text-sm font-bold">QuickBooks Sandbox Environment</div>
                               <div className="text-xs text-rye-text-muted">Connected to Demo Company</div>
                            </div>
                         </div>
                         <button onClick={handleDisconnect} className="text-rye-danger hover:underline text-xs font-bold uppercase tracking-wider flex items-center gap-1">
                           <PowerOff size={14} /> Disconnect
                         </button>
                      </div>

                      <div className="flex gap-4">
                        <button className="btn-secondary py-2 text-xs flex-1">View API Logs</button>
                        <button className="btn-secondary py-2 text-xs flex-1">Reset Sandbox Data</button>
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
              <Modal title="Create New QBO Invoice" onClose={() => setIsInvoiceModalOpen(false)} maxWidth="max-w-2xl">
                <form onSubmit={handleCreateInvoice} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Select Customer</label>
                      <select 
                        required
                        value={newInvoiceCustomerId}
                        onChange={(e) => setNewInvoiceCustomerId(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 px-4 focus:border-rye-accent outline-none"
                      >
                        <option value="">Choose a customer...</option>
                        {customers.map((c: any) => (
                          <option key={c.Id} value={c.Id}>{c.DisplayName}</option>
                        ))}
                      </select>
                      {customers.length === 0 && <p className="text-[10px] text-rye-danger animate-pulse">No customers found. Create one first!</p>}
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Amount ($)</label>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="number" step="0.01" required placeholder="0.00" 
                          value={newInvoiceAmount} onChange={(e) => setNewInvoiceAmount(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Due Date</label>
                      <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="date" required
                          value={newInvoiceDueDate} onChange={(e) => setNewInvoiceDueDate(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Invoice Description</label>
                      <div className="relative">
                        <MessageSquare className="absolute left-4 top-4 text-rye-text-muted" size={18} />
                        <textarea 
                          placeholder="What is this invoice for?" 
                          value={newInvoiceDescription} onChange={(e) => setNewInvoiceDescription(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none min-h-[100px] resize-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 flex gap-3">
                    <button type="button" onClick={() => setIsInvoiceModalOpen(false)} className="btn-secondary flex-1 py-3">Cancel</button>
                    <button disabled={creatingInvoice || !newInvoiceCustomerId} type="submit" className="btn-primary flex-1 py-3 justify-center">
                      {creatingInvoice ? <RefreshCw className="animate-spin" size={18} /> : <><Send size={18} /> Push to Cloud</>}
                    </button>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          {/* New Customer Modal */}
          <AnimatePresence>
            {isCustomerModalOpen && (
              <Modal title="Add New QuickBooks Customer" onClose={() => setIsCustomerModalOpen(false)}>
                <form onSubmit={handleCreateCustomer} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Full Name</label>
                      <div className="relative">
                        <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="text" required placeholder="John Doe" 
                          value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Company Name</label>
                      <div className="relative">
                        <Building className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="text" placeholder="Acme Inc." 
                          value={newCustomerCompany} onChange={(e) => setNewCustomerCompany(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Email Address</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="email" required placeholder="john@example.com" 
                          value={newCustomerEmail} onChange={(e) => setNewCustomerEmail(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Phone Number</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="text" placeholder="+1 (555) 000-0000" 
                          value={newCustomerPhone} onChange={(e) => setNewCustomerPhone(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 flex gap-3">
                    <button type="button" onClick={() => setIsCustomerModalOpen(false)} className="btn-secondary flex-1 py-3">Cancel</button>
                    <button disabled={creatingCustomer || !newCustomerName} type="submit" className="btn-primary flex-1 py-3 justify-center">
                      {creatingCustomer ? <RefreshCw className="animate-spin" size={18} /> : <><UserPlus size={18} /> Create in QBO</>}
                    </button>
                  </div>
                </form>
              </Modal>
            )}
          </AnimatePresence>

          {/* New Bill Modal */}
          <AnimatePresence>
            {isBillModalOpen && (
              <Modal title="Create New QBO Bill" onClose={() => setIsBillModalOpen(false)} maxWidth="max-w-2xl">
                <form onSubmit={handleCreateBill} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Select Vendor</label>
                      <select 
                        required
                        value={newBillVendorId}
                        onChange={(e) => setNewBillVendorId(e.target.value)}
                        className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 px-4 focus:border-rye-accent outline-none"
                      >
                        <option value="">Choose a vendor...</option>
                        {vendors.map((v: any) => (
                          <option key={v.Id} value={v.Id}>{v.DisplayName}</option>
                        ))}
                      </select>
                      {vendors.length === 0 && <p className="text-[10px] text-rye-danger animate-pulse">No vendors found. Make sure you have vendors in QBO!</p>}
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Amount ($)</label>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="number" step="0.01" required placeholder="0.00" 
                          value={newBillAmount} onChange={(e) => setNewBillAmount(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Due Date</label>
                      <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-rye-text-muted" size={18} />
                        <input 
                          type="date" required
                          value={newBillDueDate} onChange={(e) => setNewBillDueDate(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-xs font-bold text-rye-text-muted uppercase tracking-wider">Bill Description / Memo</label>
                      <div className="relative">
                        <MessageSquare className="absolute left-4 top-4 text-rye-text-muted" size={18} />
                        <textarea 
                          placeholder="Internal memo for this bill..." 
                          value={newBillDescription} onChange={(e) => setNewBillDescription(e.target.value)}
                          className="w-full bg-rye-surface-2 border border-rye-border rounded-xl py-3.5 pl-12 pr-4 focus:border-rye-accent outline-none min-h-[100px] resize-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 flex gap-3">
                    <button type="button" onClick={() => setIsBillModalOpen(false)} className="btn-secondary flex-1 py-3">Cancel</button>
                    <button disabled={creatingBill || !newBillVendorId} type="submit" className="btn-primary flex-1 py-3 justify-center">
                      {creatingBill ? <RefreshCw className="animate-spin" size={18} /> : <><Send size={18} /> Create Bill</>}
                    </button>
                  </div>
                </form>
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
    if (params.get('connected') === 'true') return 'DASHBOARD';
    if (localStorage.getItem('rye_token')) return 'CONNECT';
    return 'WELCOME';
  });

  const [initialIsLogin, setInitialIsLogin] = useState(true);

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
    <div className="text-rye-text-primary">
      <AnimatePresence mode="wait">
        {stage === 'WELCOME' && <WelcomeStage key="welcome" onStart={handleStart} />}
        {stage === 'AUTH' && <AuthStage key="auth" initialIsLogin={initialIsLogin} onAuthSuccess={() => setStage('CONNECT')} />}
        {stage === 'CONNECT' && <ConnectStage key="connect" />}
        {stage === 'DASHBOARD' && <DashboardStage key="dashboard" />}
      </AnimatePresence>
    </div>
  );
}
