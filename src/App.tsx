import React, { useState, useEffect, cloneElement, ReactElement, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  UserPlus, 
  Search, 
  BarChart3, 
  LogOut, 
  ChevronRight, 
  Calendar, 
  Phone, 
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Edit2,
  Lock,
  Settings,
  Dumbbell,
  Trophy,
  Activity,
  Zap,
  KeyRound,
  Wifi,
  WifiOff
} from 'lucide-react';
import { format, differenceInDays, isAfter, parseISO, addMonths, addDays } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { User, Stats } from './types';
import { api } from './services/api';
import { offlineStorage } from './services/offline-storage';
import { syncService } from './services/sync-service';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Utility function to safely parse date strings
function safeParseISO(dateString: string | null | undefined): Date {
  if (!dateString) {
    // Return a default date if dateString is null, undefined, or empty
    return new Date(0); // Unix epoch as fallback
  }
  try {
    return parseISO(dateString);
  } catch (error) {
    // If parsing fails, return a default date
    return new Date(0);
  }
}

// --- Components ---

const ProgressBar = ({ expiryDate, durationDays }: { expiryDate: string | null | undefined, durationDays: number }) => {
  const now = new Date();
  const expiry = safeParseISO(expiryDate);
  const daysLeft = differenceInDays(expiry, now);
  
  const percentage = Math.max(0, Math.min(100, (daysLeft / (durationDays || 30)) * 100));
  
  let colorClass = "bg-emerald-500";
  if (daysLeft <= 3) colorClass = "bg-red-500";
  else if (daysLeft <= 10) colorClass = "bg-amber-500";

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-1 text-xs font-medium">
        <span className={cn(
          "px-2 py-0.5 rounded-full",
          daysLeft > 0 ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
        )}>
          {expiryDate ? (daysLeft > 0 ? `${daysLeft} days left` : "Expired") : "No expiry date"}
        </span>
        <span className="text-zinc-500">{Math.round(percentage)}%</span>
      </div>
      <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          className={cn("h-full rounded-full transition-colors duration-500", colorClass)}
        />
      </div>
    </div>
  );
};

// --- Views ---

const UserSearchView = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = await api.searchUser(name, phone);
      setResult(user);
    } catch (err) {
      setError('No user found with these details.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto">
      <div className="mb-8 text-center">
        <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Search className="text-emerald-600 w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-zinc-900">Check Status</h1>
        <p className="text-zinc-500">Enter your details to see your subscription</p>
      </div>

      <form onSubmit={handleSearch} className="space-y-4 mb-8">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">Full Name</label>
          <input 
            type="text" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
            placeholder="e.g. John Doe"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">Phone Number</label>
          <input 
            type="tel" 
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
            placeholder="e.g. 9876543210"
            required
          />
        </div>
        <button 
          disabled={loading}
          className="w-full bg-zinc-900 text-white py-4 rounded-xl font-semibold hover:bg-zinc-800 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {loading ? 'Searching...' : 'Check Status'}
        </button>
      </form>

      <AnimatePresence mode="wait">
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-700"
          >
            <AlertCircle className="w-5 h-5" />
            <p className="text-sm font-medium">{error}</p>
          </motion.div>
        )}

        {result && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-sm"
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-bold text-zinc-900">{result.name}</h3>
                <p className="text-zinc-500 text-sm">{result.phone}</p>
              </div>
            <div className={cn(
              "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
              result.subscriptionExpiry && isAfter(safeParseISO(result.subscriptionExpiry), new Date()) 
                ? "bg-emerald-100 text-emerald-700" 
                : "bg-red-100 text-red-700"
            )}>
              {result.subscriptionExpiry && isAfter(safeParseISO(result.subscriptionExpiry), new Date()) ? "Active" : "Expired"}
            </div>
            </div>

        <div className="space-y-4">
          <ProgressBar expiryDate={result.subscriptionExpiry} durationDays={result.subscriptionDurationDays} />
          
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-50">
            <div>
              <p className="text-xs text-zinc-400 uppercase font-bold tracking-widest mb-1">Expiry Date</p>
              <p className="font-semibold text-zinc-800">{result.subscriptionExpiry ? format(safeParseISO(result.subscriptionExpiry), 'MMM dd, yyyy') : 'Not set'}</p>
            </div>
            <div>
              <p className="text-xs text-zinc-400 uppercase font-bold tracking-widest mb-1">Last Paid</p>
              <p className="font-semibold text-zinc-800">{result.lastPaymentDate ? format(safeParseISO(result.lastPaymentDate), 'MMM dd, yyyy') : 'Not set'}</p>
            </div>
          </div>
        </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AdminDashboard = ({ stats }: { stats: Stats | null }) => {
  return (
    <div className="p-6 space-y-6">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Revenue</h1>
          <p className="text-zinc-500 text-sm">Gym performance overview</p>
        </div>
        <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center">
          <BarChart3 className="w-5 h-5 text-zinc-600" />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4">
        <motion.div 
          whileHover={{ y: -2 }}
          className="bg-emerald-600 p-6 rounded-3xl text-white shadow-lg shadow-emerald-200"
        >
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-white/20 rounded-xl">
              <DollarSign className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-lg">Monthly</span>
          </div>
          <p className="text-emerald-100 text-sm font-medium mb-1">Current Month Revenue</p>
          <h2 className="text-3xl font-bold">Rs.{stats?.monthlyRevenue.toLocaleString() || '0'}</h2>
        </motion.div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm">
            <div className="p-2 bg-amber-50 rounded-xl w-fit mb-3">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Outstanding</p>
            <h3 className="text-xl font-bold text-zinc-900">Rs.{stats?.outstanding.toLocaleString() || '0'}</h3>
          </div>
          <div className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm">
            <div className="p-2 bg-blue-50 rounded-xl w-fit mb-3">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Yearly Total</p>
            <h3 className="text-xl font-bold text-zinc-900">Rs.{stats?.yearlyRevenue.toLocaleString() || '0'}</h3>
          </div>
        </div>
      </div>

      <div className="bg-zinc-900 p-6 rounded-3xl text-white">
        <h3 className="font-bold mb-2">Quick Tip</h3>
        <p className="text-zinc-400 text-sm leading-relaxed">
          Keep track of outstanding fees to maintain a healthy cash flow. Remind users 3 days before expiry.
        </p>
      </div>
    </div>
  );
};

const UserListView = ({ users, onEdit, onDelete }: { users: User[], onEdit: (u: User) => void, onDelete: (id: string) => void }) => {
  const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid' | 'expiring'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  const filteredUsers = users.filter(u => {
    const now = new Date();
    const expiry = safeParseISO(u.subscriptionExpiry);
    const isActive = isAfter(expiry, now);
    const daysLeft = differenceInDays(expiry, now);
    
    // Search filter
    const matchesSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          u.phone.includes(searchQuery);
    
    if (!matchesSearch) return false;

    if (filter === 'paid') return isActive;
    if (filter === 'unpaid') return !isActive;
    if (filter === 'expiring') return isActive && daysLeft <= 10;
    return true;
  });

  const expiringUsers = filteredUsers.filter(u => {
    const expiry = safeParseISO(u.subscriptionExpiry);
    const daysLeft = differenceInDays(expiry, new Date());
    return isAfter(expiry, new Date()) && daysLeft <= 10;
  });

  const expiredUsers = filteredUsers.filter(u => !isAfter(safeParseISO(u.subscriptionExpiry), new Date()));
  
  const activeUsers = filteredUsers.filter(u => {
    const expiry = safeParseISO(u.subscriptionExpiry);
    const daysLeft = differenceInDays(expiry, new Date());
    return isAfter(expiry, new Date()) && daysLeft > 10;
  });

  const renderUserList = (list: User[], title: string, icon: ReactElement) => {
    if (list.length === 0) return null;
    return (
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4 px-1">
          {cloneElement(icon, { className: "w-4 h-4 text-zinc-400" })}
          <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">{title} ({list.length})</h2>
        </div>
        <div className="space-y-4">
          {list.map((user) => (
            <motion.div 
              layout
              key={user.id}
              className="bg-white p-5 rounded-2xl border border-zinc-100 shadow-sm"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center font-bold text-zinc-600">
                    {user.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-zinc-900">{user.name}</h3>
                    <p className="text-zinc-500 text-xs flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {user.phone}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => onEdit(user)} 
                    className="p-2.5 bg-zinc-50 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-all"
                    title="Edit Member"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => onDelete(user.id)} 
                    className="p-2.5 bg-red-50 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-xl transition-all"
                    title="Delete Member"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <ProgressBar expiryDate={user.subscriptionExpiry} durationDays={user.subscriptionDurationDays} />
              
              <div className="mt-4 pt-4 border-t border-zinc-50 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Monthly Fee</span>
                  <span className="font-bold text-zinc-900">Rs.{user.monthlyFee}</span>
                </div>
                {user.admissionFee && Number(user.admissionFee) > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Admission Fee</span>
                    <span className="font-bold text-emerald-600">Rs.{user.admissionFee}</span>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 pb-24">
      <div className="sticky top-0 z-10 bg-zinc-50/80 backdrop-blur-md pt-2 pb-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-zinc-900">Members</h1>
          <div className="flex bg-zinc-100 p-1 rounded-xl overflow-x-auto no-scrollbar w-full sm:w-auto">
            {(['all', 'paid', 'unpaid', 'expiring'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all whitespace-nowrap",
                  filter === f ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input 
            type="text"
            placeholder="Search by name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white border border-zinc-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filter === 'all' ? (
          <>
            {renderUserList(expiringUsers, "Expiring Soon", <Zap />)}
            {renderUserList(expiredUsers, "Expired / Unpaid", <AlertCircle />)}
            {renderUserList(activeUsers, "Active Members", <CheckCircle2 />)}
            {filteredUsers.length === 0 && (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-zinc-200 mx-auto mb-4" />
                <p className="text-zinc-500">No members found</p>
              </div>
            )}
          </>
        ) : (
          <>
            {filteredUsers.map((user) => (
              <motion.div 
                layout
                key={user.id}
                className="bg-white p-5 rounded-2xl border border-zinc-100 shadow-sm"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center font-bold text-zinc-600">
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-zinc-900">{user.name}</h3>
                      <p className="text-zinc-500 text-xs flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {user.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => onEdit(user)} 
                      className="p-2.5 bg-zinc-50 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-all"
                      title="Edit Member"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => onDelete(user.id)} 
                      className="p-2.5 bg-red-50 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-xl transition-all"
                      title="Delete Member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                
                <ProgressBar expiryDate={user.subscriptionExpiry} durationDays={user.subscriptionDurationDays} />
                
                <div className="mt-4 pt-4 border-t border-zinc-50 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Monthly Fee</span>
                    <span className="font-bold text-zinc-900">Rs.{user.monthlyFee}</span>
                  </div>
                  {user.admissionFee && Number(user.admissionFee) > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Admission Fee</span>
                      <span className="font-bold text-emerald-600">Rs.{user.admissionFee}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
            {filteredUsers.length === 0 && (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-zinc-200 mx-auto mb-4" />
                <p className="text-zinc-500">No members found</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const AddUserView = ({ onSave, initialData }: { onSave: (u: Partial<User>) => void, initialData?: User | null }) => {
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    phone: initialData?.phone || '',
    monthlyFee: initialData?.monthlyFee || 1000,
    admissionFee: initialData?.admissionFee || (initialData ? 0 : 500),
    lastPaymentDate: initialData?.lastPaymentDate ? format(safeParseISO(initialData.lastPaymentDate), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
    subscriptionDurationDays: initialData?.subscriptionDurationDays || 30,
  });
  const [saving, setSaving] = useState(false);

  const isNewUser = !initialData;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const duration = Number(formData.subscriptionDurationDays);
      const paymentDate = safeParseISO(formData.lastPaymentDate);
      const expiry = addDays(paymentDate, duration);
      await onSave({
        ...formData,
        monthlyFee: Number(formData.monthlyFee),
        admissionFee: Number(formData.admissionFee),
        subscriptionDurationDays: duration,
        subscriptionExpiry: expiry.toISOString(),
        lastPaymentDate: paymentDate.toISOString(),
        totalPaid: (initialData ? Number(initialData.totalPaid) : 0) + Number(formData.monthlyFee) + Number(formData.admissionFee),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-zinc-900 mb-6">{initialData ? 'Edit Member' : 'Add New Member'}</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">Full Name</label>
          <input 
            type="text" 
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 outline-none"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">Phone Number</label>
          <input 
            type="tel" 
            value={formData.phone}
            onChange={(e) => setFormData({...formData, phone: e.target.value})}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 outline-none"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Monthly Fee (Rs.)
            </label>
            <input 
              type="number" 
              value={formData.monthlyFee}
              onChange={(e) => setFormData({...formData, monthlyFee: parseInt(e.target.value) || 0})}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Admission Fee (Rs.)
            </label>
            <input 
              type="number" 
              value={formData.admissionFee}
              onChange={(e) => setFormData({...formData, admissionFee: parseInt(e.target.value) || 0})}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 outline-none"
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Duration (Days)</label>
            <input 
              type="number" 
              value={formData.subscriptionDurationDays}
              onChange={(e) => setFormData({...formData, subscriptionDurationDays: parseInt(e.target.value) || 0})}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 outline-none"
              required
              min="1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Payment Date</label>
            <input 
              type="date" 
              value={formData.lastPaymentDate}
              onChange={(e) => setFormData({...formData, lastPaymentDate: e.target.value})}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500 outline-none"
              required
            />
          </div>
        </div>
        <button 
          disabled={saving}
          className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-emerald-100 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? 'Saving...' : (initialData ? 'Update Member' : 'Register Member')}
        </button>
      </form>
    </div>
  );
};

const LoginView = ({ onLogin, onReset }: { onLogin: (u: string, p: string) => Promise<void>, onReset: (c: string, p: string) => Promise<void> }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isResetMode) {
        await onReset(resetCode.trim(), newPassword.trim());
        setIsResetMode(false);
        alert('Password reset successfully! Please login.');
      } else {
        await onLogin(username.trim(), password.trim());
      }
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="mb-8 text-center"
      >
        <div className="relative w-20 h-20 mx-auto mb-6">
          <motion.div 
            animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
            transition={{ repeat: Infinity, duration: 4 }}
            className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center shadow-xl shadow-zinc-200"
          >
            <Dumbbell className="text-white w-10 h-10" />
          </motion.div>
          <motion.div 
            animate={{ y: [0, -5, 0] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="absolute -top-2 -right-2 bg-emerald-500 p-1.5 rounded-lg shadow-lg"
          >
            <Zap className="text-white w-4 h-4" />
          </motion.div>
        </div>
        <h1 className="text-3xl font-black text-zinc-900 tracking-tight">
          {isResetMode ? 'Reset Access' : 'IronTrack Admin'}
        </h1>
        <p className="text-zinc-500 mt-2">
          {isResetMode ? 'Enter reset code from .env' : 'Push your limits, track your gains 🏋️‍♂️'}
        </p>
      </motion.div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {!isResetMode ? (
          <>
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5 ml-1">Username</label>
              <div className="relative">
                <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input 
                  type="text" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 rounded-2xl border border-zinc-100 bg-white focus:ring-2 focus:ring-zinc-900 outline-none transition-all shadow-sm"
                  placeholder="admin"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5 ml-1">Password</label>
              <div className="relative">
                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 rounded-2xl border border-zinc-100 bg-white focus:ring-2 focus:ring-zinc-900 outline-none transition-all shadow-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5 ml-1">Reset Code</label>
              <input 
                type="text" 
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                className="w-full px-4 py-4 rounded-2xl border border-zinc-100 bg-white focus:ring-2 focus:ring-zinc-900 outline-none transition-all shadow-sm"
                placeholder="Check .env file"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5 ml-1">New Password</label>
              <input 
                type="password" 
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-4 rounded-2xl border border-zinc-100 bg-white focus:ring-2 focus:ring-zinc-900 outline-none transition-all shadow-sm"
                placeholder="New strong password"
                required
              />
            </div>
          </>
        )}
        
        {error && (
          <motion.p 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-red-500 text-sm font-bold text-center"
          >
            {error}
          </motion.p>
        )}

        <button 
          disabled={loading}
          className="w-full bg-zinc-900 text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-zinc-200 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <Activity className="w-6 h-6 animate-spin" />
          ) : (
            <>
              {isResetMode ? 'Reset Password' : 'Login to Dashboard'}
              <ChevronRight className="w-5 h-5" />
            </>
          )}
        </button>

        <button 
          type="button"
          onClick={() => setIsResetMode(!isResetMode)}
          className="w-full text-zinc-400 text-xs font-bold uppercase tracking-widest mt-2 hover:text-zinc-600 transition-colors"
        >
          {isResetMode ? 'Back to Login' : 'Forgot Password?'}
        </button>
      </form>
    </div>
  );
};

const SettingsView = ({ onUpdate }: { onUpdate: (u: string, p: string) => Promise<void> }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    try {
      await onUpdate(username.trim(), password.trim());
      setSuccess(true);
    } catch (err) {
      alert('Failed to update credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto">
      <h1 className="text-2xl font-bold text-zinc-900 mb-6">Admin Settings</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">New Username</label>
          <input 
            type="text" 
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-zinc-500 outline-none"
            required
            placeholder="e.g. gym_admin"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">New Password</label>
          <input 
            type="password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-zinc-500 outline-none"
            required
            placeholder="e.g. strong_password"
          />
        </div>
        {success && <p className="text-emerald-600 text-sm font-medium">Credentials updated successfully!</p>}
        <button 
          disabled={loading}
          className="w-full bg-zinc-900 text-white py-4 rounded-xl font-bold disabled:opacity-50"
        >
          {loading ? 'Updating...' : 'Update Credentials'}
        </button>
      </form>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [isAdmin, setIsAdmin] = useState(() => localStorage.getItem('isAdmin') === 'true');
  const [isAuthenticated, setIsAuthenticated] = useState(() => localStorage.getItem('isAuthenticated') === 'true');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'add' | 'search' | 'settings'>(() => (localStorage.getItem('activeTab') as any) || 'search');
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<{
    isOnline: boolean;
    lastSyncTime?: string;
    pendingOperations: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Initialize offline storage
  useEffect(() => {
    const initOfflineStorage = async () => {
      try {
        await offlineStorage.init();
        console.log('Offline storage initialized');
        setIsLoading(false);
      } catch (error) {
        console.error('Error initializing offline storage:', error);
        showToast('Error initializing offline storage', 'error');
        setIsLoading(false);
      }
    };

    initOfflineStorage();
  }, []);

  // Update online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Update sync status periodically
  useEffect(() => {
    const updateSyncStatus = async () => {
      if (isAuthenticated) {
        const status = await syncService.getSyncStatus();
        setSyncStatus(status);
      }
    };

    updateSyncStatus();
    const interval = setInterval(updateSyncStatus, 10000); // Update every 10 seconds

    return () => clearInterval(interval);
  }, [isAuthenticated]);

  useEffect(() => {
    localStorage.setItem('isAdmin', isAdmin.toString());
  }, [isAdmin]);

  useEffect(() => {
    localStorage.setItem('isAuthenticated', isAuthenticated.toString());
  }, [isAuthenticated]);

  useEffect(() => {
    localStorage.setItem('activeTab', activeTab);
  }, [activeTab]);

  const fetchData = async () => {
    if (isAuthenticated) {
      const [u, s] = await Promise.all([api.getUsers(), api.getStats()]);
      setUsers(u);
      setStats(s);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAuthenticated]);

  const handleLogin = async (u: string, p: string) => {
    await api.login(u, p);
    setIsAuthenticated(true);
    setActiveTab('dashboard');
  };

  const handleReset = async (c: string, p: string) => {
    await api.resetPassword(c, p);
  };

  const handleLogout = () => {
    setIsAdmin(false);
    setIsAuthenticated(false);
    setActiveTab('search');
  };

  const handleUpdateAdmin = async (u: string, p: string) => {
    await api.updateAdmin(u, p);
  };

  const handleAddUser = async (userData: Partial<User>) => {
    try {
      if (editingUser) {
        await api.updateUser(editingUser.id, userData);
        showToast('Member updated successfully to the db');
      } else {
        await api.addUser(userData);
        showToast('New member saved to the db');
      }
      setEditingUser(null);
      setActiveTab('users');
      fetchData();
    } catch (err) {
      showToast('Failed to save to the db', 'error');
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (confirm('Are you sure you want to delete this member?')) {
      await api.deleteUser(id);
      fetchData();
    }
  };

  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setActiveTab('add');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <div className="text-center">
          <Dumbbell className="w-12 h-12 text-zinc-900 mx-auto animate-spin" />
          <p className="mt-4 text-zinc-600">Initializing offline storage...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 pb-20">
      {/* Connection status indicator */}
      <div className="fixed top-4 right-4 z-[90] flex items-center gap-2 bg-white px-3 py-2 rounded-full shadow-md text-xs font-medium">
        {isOnline ? (
          <Wifi className="w-4 h-4 text-emerald-600" />
        ) : (
          <WifiOff className="w-4 h-4 text-amber-600" />
        )}
        <span>{isOnline ? 'Online' : 'Offline'}</span>
        {syncStatus && syncStatus.pendingOperations > 0 && (
          <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded-full text-xs">
            {syncStatus.pendingOperations} pending
          </span>
        )}
      </div>
      
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 20 }}
            exit={{ opacity: 0, y: -50 }}
            className={cn(
              "fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl shadow-xl font-bold text-sm flex items-center gap-2",
              toast.type === 'success' ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
            )}
          >
            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!isAdmin && activeTab === 'search' ? (
          <motion.div 
            key="search"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <UserSearchView />
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2">
              <button 
                onClick={() => setIsAdmin(true)}
                className="text-xs font-bold text-zinc-400 uppercase tracking-widest hover:text-zinc-600 transition-colors"
              >
                Admin Login
              </button>
            </div>
          </motion.div>
        ) : !isAuthenticated ? (
          <motion.div 
            key="login"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-md mx-auto pt-12"
          >
            <LoginView onLogin={handleLogin} onReset={handleReset} />
            <div className="text-center mt-4">
              <button 
                onClick={() => setIsAdmin(false)}
                className="text-zinc-400 text-sm font-medium"
              >
                Back to Search
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="admin"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="min-h-screen"
          >
            {/* Desktop: sidebar + content */}
            <div className="hidden lg:flex min-h-screen">
              {/* Sidebar */}
              <aside className="w-64 bg-white border-r border-zinc-100 flex flex-col fixed h-screen">
                {/* Logo section */}
                <div className="p-6 border-b border-zinc-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center">
                      <Dumbbell className="text-white w-5 h-5" />
                    </div>
                    <span className="text-xl font-black text-zinc-900 tracking-tight">IronTrack</span>
                  </div>
                </div>

                {/* Nav items */}
                <nav className="flex-1 p-4 space-y-1">
                  <SidebarNavItem
                    active={activeTab === 'dashboard'}
                    onClick={() => { setActiveTab('dashboard'); setEditingUser(null); }}
                    icon={<BarChart3 />}
                    label="Stats"
                  />
                  <SidebarNavItem
                    active={activeTab === 'users'}
                    onClick={() => { setActiveTab('users'); setEditingUser(null); }}
                    icon={<Users />}
                    label="Members"
                  />
                  <SidebarNavItem
                    active={activeTab === 'add'}
                    onClick={() => setActiveTab('add')}
                    icon={<UserPlus />}
                    label="Add"
                  />
                  <SidebarNavItem
                    active={activeTab === 'settings'}
                    onClick={() => { setActiveTab('settings'); setEditingUser(null); }}
                    icon={<Settings />}
                    label="Settings"
                  />
                </nav>

                {/* Exit button at bottom */}
                <div className="p-4 border-t border-zinc-100">
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50 transition-all"
                  >
                    <LogOut className="w-5 h-5" />
                    <span className="text-sm font-bold">Exit</span>
                  </button>
                </div>
              </aside>

              {/* Main content */}
              <main className="flex-1 overflow-auto ml-64">
                <div className="max-w-6xl mx-auto p-6">
                  {activeTab === 'dashboard' && <AdminDashboard stats={stats} />}
                  {activeTab === 'users' && <UserListView users={users} onEdit={handleEditUser} onDelete={handleDeleteUser} />}
                  {activeTab === 'add' && <AddUserView onSave={handleAddUser} initialData={editingUser} />}
                  {activeTab === 'search' && <UserSearchView />}
                  {activeTab === 'settings' && <SettingsView onUpdate={handleUpdateAdmin} />}
                </div>
              </main>
            </div>

            {/* Mobile: existing layout */}
            <div className="lg:hidden max-w-md mx-auto pb-20">
              {activeTab === 'dashboard' && <AdminDashboard stats={stats} />}
              {activeTab === 'users' && <UserListView users={users} onEdit={handleEditUser} onDelete={handleDeleteUser} />}
              {activeTab === 'add' && <AddUserView onSave={handleAddUser} initialData={editingUser} />}
              {activeTab === 'search' && <UserSearchView />}
              {activeTab === 'settings' && <SettingsView onUpdate={handleUpdateAdmin} />}

              {/* Bottom Navigation */}
              <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-100 px-6 py-3 flex justify-between items-center z-50">
                <NavButton 
                  active={activeTab === 'dashboard'} 
                  onClick={() => { setActiveTab('dashboard'); setEditingUser(null); }} 
                  icon={<BarChart3 />} 
                  label="Stats" 
                />
                <NavButton 
                  active={activeTab === 'users'} 
                  onClick={() => { setActiveTab('users'); setEditingUser(null); }} 
                  icon={<Users />} 
                  label="Members" 
                />
                <NavButton 
                  active={activeTab === 'add'} 
                  onClick={() => setActiveTab('add')} 
                  icon={<UserPlus />} 
                  label="Add" 
                />
                <NavButton 
                  active={activeTab === 'settings'} 
                  onClick={() => { setActiveTab('settings'); setEditingUser(null); }} 
                  icon={<Settings />} 
                  label="Settings" 
                />
                <button 
                  onClick={handleLogout}
                  className="flex flex-col items-center gap-1 text-zinc-400"
                >
                  <LogOut className="w-6 h-6" />
                  <span className="text-[10px] font-bold uppercase">Exit</span>
                </button>
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: ReactElement, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 transition-all",
        active ? "text-emerald-600" : "text-zinc-400"
      )}
    >
      <div className={cn(
        "p-1 rounded-lg transition-all",
        active ? "bg-emerald-50" : "bg-transparent"
      )}>
        {cloneElement(icon, { className: "w-6 h-6" } as any)}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
    </button>
  );
}

function SidebarNavItem({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: ReactElement, label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 w-full px-4 py-3 rounded-xl transition-all",
        active 
          ? "bg-emerald-50 text-emerald-600" 
          : "text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50"
      )}
    >
      {cloneElement(icon, { className: "w-5 h-5" } as any)}
      <span className="text-sm font-bold">{label}</span>
    </button>
  );
}
