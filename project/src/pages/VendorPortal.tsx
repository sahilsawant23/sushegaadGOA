import React, { useState, useEffect } from 'react';
import { VendorListing } from '../types';
import {
  Store, DollarSign, Calendar, TrendingUp, Clock, ToggleLeft, ToggleRight,
  Plus, X, Power, Utensils, Sparkles, Menu, CheckCircle, Compass, ShieldAlert, User
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { API_BASE_URL } from '../config';

const VendorPortal: React.FC = () => {
  const { state, signOut } = useAuth();
  const navigate = useNavigate();

  const [listings, setListings] = useState<VendorListing[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [totalRevenue, setTotalRevenue] = useState<number>(0);
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'listings' | 'bookings' | 'payouts'>('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<string>('Beach Shack');
  const [newLocation, setNewLocation] = useState('');
  const [newLicense, setNewLicense] = useState('');
  const [newCapacity, setNewCapacity] = useState('40 Tables & Sunbeds');

  const fetchRealtimeSummary = async (silent = false) => {
    if (!silent) setLoadingData(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/vendors/dashboard-summary`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const serverListings: VendorListing[] = (Array.isArray(data.listings) ? data.listings : [])
          .filter((v: any) => !String(v.type || '').toLowerCase().includes('rental'))
          .map((v: any) => ({
            id: String(v.id),
            title: v.title,
            type: v.type,
            location: v.location,
            activeBookings: Number(v.active_bookings || v.activeBookings || 0),
            revenueThisMonth: Number(v.revenue_this_month || v.revenueThisMonth || 0),
            rating: Number(v.rating || 5.0),
            status: (v.status || 'Pending Review') as VendorListing['status']
          }));
        setListings(serverListings);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setTotalRevenue(Number(data.totalRevenue || 0));
        setTotalOrders(Number(data.totalOrders || 0));
      }
    } catch (e) {
      console.error('Failed to load shack dashboard summary:', e);
    } finally {
      if (!silent) setLoadingData(false);
    }
  };

  useEffect(() => {
    if (state.isLoading) return;
    if (!localStorage.getItem('token') && !state.isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }
    const role = state.profile?.role;
    if (role && role !== 'vendor') {
      const redirectMap: Record<string, string> = {
        admin: '/admin/dashboard',
        guide: '/guide/dashboard',
        rental: '/rental/dashboard',
        user: '/dashboard'
      };
      navigate(redirectMap[role] || '/login', { replace: true });
      return;
    }

    if (role === 'vendor') {
      fetchRealtimeSummary(false);
      const timer = setInterval(() => fetchRealtimeSummary(true), 5000);
      const onFocus = () => fetchRealtimeSummary(true);
      window.addEventListener('focus', onFocus);
      return () => {
        clearInterval(timer);
        window.removeEventListener('focus', onFocus);
      };
    }
  }, [state.isLoading, state.isAuthenticated, state.profile?.role]);

  const partnerDisplayName =
    state.profile?.full_name || 'Goa Beach Shack & Dining Partner';

  const toggleStatus = async (item: VendorListing) => {
    if (item.status === 'Pending Review') {
      toast.error('This listing is waiting for Admin approval before going live.');
      return;
    }
    const nextStatus: VendorListing['status'] = item.status === 'Active' ? 'Seasonal Pause' : 'Active';
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/vendors/listings/${item.id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        setListings((prev) => prev.map((l) => (l.id === item.id ? { ...l, status: nextStatus } : l)));
        toast.success(`Updated ${item.title} to ${nextStatus}`);
      } else {
        const d = await res.json();
        toast.error(d.message || 'Could not update status');
      }
    } catch {
      toast.error('Failed to update listing status');
    }
  };

  const handleAddListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newLocation.trim()) {
      toast.error('Please enter shack/restaurant name and location');
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/vendors/listings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          type: newType,
          location: newLocation.trim(),
          ownerName: state.profile?.full_name || 'Goa Shack Partner',
          email: state.user?.email || 'vendor@shackgoa.com',
          phone: state.profile?.phone || '+91 9823445566',
          licenseNumber: newLicense.trim() || 'GOA-FSSAI-2026',
          capacityOrInventory: newCapacity.trim() || '40 Beach Tables & Sunbeds'
        })
      });
      if (res.ok) {
        toast.success(`Submitted "${newTitle}" to Admin — once approved, it goes live on the website automatically!`);
        setNewTitle('');
        setNewLocation('');
        setNewLicense('');
        setIsAddModalOpen(false);
        fetchRealtimeSummary(true);
      } else {
        toast.error('Failed to submit listing');
      }
    } catch {
      toast.error('Network error submitting listing');
    }
  };

  const activeCount = listings.filter((l) => l.status === 'Active').length;
  const pendingCount = listings.filter((l) => l.status === 'Pending Review').length;

  if (state.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 text-slate-600 dark:text-slate-300 font-medium">
        Loading Shack &amp; Restaurant Hub...
      </div>
    );
  }

  if (!state.profile || state.profile.role !== 'vendor') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6 text-center">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg max-w-md w-full border border-slate-200 dark:border-slate-700 space-y-4">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Shack &amp; Restaurant Access Only</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">Please sign in with a valid Shack / Restaurant Partner account.</p>
          <button onClick={() => navigate('/login')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl transition">
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const menuItems = [
    { id: 'overview' as const, icon: Clock, label: 'Overview' },
    { id: 'listings' as const, icon: Store, label: 'Shacks & Restaurants' },
    { id: 'bookings' as const, icon: Utensils, label: 'Table & Dining Orders' },
    { id: 'payouts' as const, icon: DollarSign, label: 'Payouts & Revenue' }
  ];

  const activeMenuLabel = menuItems.find((m) => m.id === activeTab)?.label || 'Overview';

  const SidebarItem = ({ id, icon: Icon, label }: any) => {
    const isSelected = activeTab === id;
    return (
      <button
        onClick={() => {
          setActiveTab(id);
          setMenuOpen(false);
        }}
        className={`relative w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
          isSelected
          ? 'bg-blue-600 text-white shadow-sm'
          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-blue-600 dark:hover:text-blue-400'
        }`}
      >
        <span className="flex items-center space-x-3">
          <Icon size={18} className={isSelected ? 'text-white' : 'text-slate-400 dark:text-slate-500'} />
          <span>{label}</span>
        </span>
        {id === 'listings' && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'}`}>
            {listings.length}
          </span>
        )}
        {id === 'bookings' && totalOrders > 0 && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'}`}>
            {totalOrders}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-slate-900 dark:text-slate-100 py-8 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Mobile Tab Switcher */}
        <div className="lg:hidden mb-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-base">
              <Utensils size={18} />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 dark:text-white text-sm">{partnerDisplayName}</h1>
              <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">{activeMenuLabel}</p>
            </div>
          </div>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 transition-colors"
            aria-label="Toggle shack menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden mb-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-md"
            >
              <nav className="p-3 space-y-1">
                {menuItems.map((item) => (
                  <SidebarItem key={item.id} id={item.id} icon={item.icon} label={item.label} />
                ))}
                <hr className="my-2 border-slate-200 dark:border-slate-700" />
                <button
                  onClick={() => { signOut(); navigate('/login'); }}
                  className="w-full flex items-center space-x-3 px-4 py-2.5 rounded-xl text-rose-600 dark:text-rose-400 text-sm font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Power size={18} />
                  <span>Sign Out</span>
                </button>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Sidebar Card */}
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-blue-600 to-blue-700 text-white flex items-center space-x-3.5">
              <div className="h-12 w-12 rounded-full bg-white/20 border-2 border-white/60 text-white flex items-center justify-center font-bold shrink-0">
                <Utensils size={20} />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-white truncate text-base leading-tight" title={partnerDisplayName}>
                  {partnerDisplayName}
                </h2>
                <span className="inline-block mt-1 text-[11px] bg-white/20 text-blue-50 px-2 py-0.5 rounded-full font-semibold tracking-wide">
                  Shack &amp; Restaurant Hub
                </span>
              </div>
            </div>

            <nav className="p-3 space-y-1.5">
              {menuItems.map((item) => (
                <SidebarItem key={item.id} id={item.id} icon={item.icon} label={item.label} />
              ))}
            </nav>

            <div className="p-3 border-t border-slate-200 dark:border-slate-700 space-y-2 bg-slate-50/70 dark:bg-slate-900/40">
              <Link
                to="/culinary-experiences"
                className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                <Compass size={15} className="text-blue-600 dark:text-blue-400" />
                <span>Public Dining &amp; Shacks</span>
              </Link>
              <button
                onClick={() => { signOut(); navigate('/login'); }}
                className="w-full flex items-center justify-center space-x-2 py-2 px-4 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <Power size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="lg:col-span-9 space-y-6">
            {/* Section Header Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 px-6 py-4 shadow-sm">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{activeMenuLabel}</span>
                  <Sparkles size={18} className="text-blue-600 dark:text-blue-400" />
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Real-time Beach Shack &amp; Restaurant management synced directly with TiDB and Admin approvals.
                </p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow-sm"
              >
                <Plus size={16} />
                <span>Add Shack / Restaurant</span>
              </button>
            </div>

            <AnimatePresence mode="wait">
              {activeTab === 'overview' && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  {/* Partner Welcome Hero Banner */}
                  <div className="relative overflow-hidden rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 text-white shadow-md border border-blue-500/20">
                    <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 opacity-15 pointer-events-none">
                      <Utensils size={200} />
                    </div>
                    <div className="relative z-10 flex flex-col justify-between space-y-4">
                      <div>
                        <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/15 text-blue-50 px-3 py-1 rounded-full mb-3">
                          Live Shack &amp; Dining Operations
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight text-white">
                          Hello, {partnerDisplayName}!
                        </h2>
                        <p className="text-blue-50 text-sm mt-2 max-w-2xl leading-relaxed">
                          Submit your beach shacks or restaurants for Admin approval. As soon as Admin approves, they go live on the public website automatically.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <button
                          onClick={() => setIsAddModalOpen(true)}
                          className="px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 text-xs sm:text-sm font-bold rounded-xl transition shadow-sm"
                        >
                          + Add Shack or Restaurant
                        </button>
                        <button
                          onClick={() => setActiveTab('listings')}
                          className="px-5 py-2.5 bg-blue-900/35 hover:bg-blue-900/55 text-white text-xs sm:text-sm font-bold rounded-xl transition border border-white/30"
                        >
                          My Venues ({activeCount} Live / {pendingCount} Pending)
                        </button>
                        <button
                          onClick={() => setActiveTab('bookings')}
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition shadow-sm"
                        >
                          Dining Orders ({totalOrders})
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Real Stats Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm">
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                        <DollarSign size={22} />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Real Dining Revenue</p>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">₹{totalRevenue.toLocaleString('en-IN')}</h4>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm">
                      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                        <Calendar size={22} />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Live Table Orders</p>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{totalOrders} Orders</h4>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm">
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                        <TrendingUp size={22} />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Live Venues</p>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{activeCount} Active / {pendingCount} Pending</h4>
                      </div>
                    </div>
                  </div>

                  {/* Quick Listings Preview */}
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        Registered Shacks &amp; Restaurants (Real-Time Status)
                      </h3>
                      <button
                        onClick={() => setActiveTab('listings')}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        View All →
                      </button>
                    </div>
                    {loadingData ? (
                      <p className="text-sm text-slate-500 py-4 text-center">Loading live listings...</p>
                    ) : listings.length === 0 ? (
                      <p className="text-sm text-slate-500 py-6 text-center">No shacks or restaurants submitted yet. Click &ldquo;+ Add Shack or Restaurant&rdquo; to publish one.</p>
                    ) : (
                      <div className="space-y-3">
                        {listings.slice(0, 4).map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60"
                          >
                            <div>
                              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                                {item.type} • {item.location}
                              </span>
                              <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-0.5">{item.title}</h4>
                            </div>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                item.status === 'Active'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                  : item.status === 'Pending Review'
                                  ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {item.status === 'Active' ? 'Approved & Live' : item.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {activeTab === 'listings' && (
                <motion.div
                  key="listings"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  {listings.length === 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-10 border border-slate-200 dark:border-slate-700 text-center space-y-3">
                      <Store className="w-12 h-12 text-blue-600 dark:text-blue-400 mx-auto" />
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No Shacks or Restaurants Yet</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        Submit your Beach Shack or Restaurant here. Once approved by Admin, it automatically goes live on Sushegaad GOA!
                      </p>
                      <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl"
                      >
                        + Add Shack / Restaurant
                      </button>
                    </div>
                  ) : (
                    listings.map((item) => (
                      <div
                        key={item.id}
                        className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="flex items-center space-x-4">
                          <div className="p-3.5 bg-blue-50 dark:bg-blue-950/50 rounded-xl text-blue-600 dark:text-blue-400">
                            {item.type.includes('Restaurant') ? <Utensils className="w-6 h-6" /> : <Store className="w-6 h-6" />}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                              {item.type} • {item.location}
                            </span>
                            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                              {item.title}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {item.status === 'Active'
                                ? 'Live on website — customers can reserve & pay right now.'
                                : item.status === 'Pending Review'
                                ? 'Waiting for Admin approval before showing on the website.'
                                : 'Temporarily paused from public listings.'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-4">
                          <span
                            className={`text-xs font-bold px-3 py-1 rounded-full ${
                              item.status === 'Active'
                                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : item.status === 'Pending Review'
                                ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {item.status === 'Pending Review' ? 'Pending Admin Approval' : item.status}
                          </span>

                          {item.status !== 'Pending Review' && (
                            <button
                              onClick={() => toggleStatus(item)}
                              className="p-2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition"
                              title="Toggle venue open/paused status"
                            >
                              {item.status === 'Active' ? (
                                <ToggleRight className="w-8 h-8 text-emerald-600" />
                              ) : (
                                <ToggleLeft className="w-8 h-8 text-slate-400" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </motion.div>
              )}

              {activeTab === 'bookings' && (
                <motion.div
                  key="bookings"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  {orders.length === 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 border border-slate-200 dark:border-slate-700 text-center shadow-sm">
                      <CheckCircle className="w-12 h-12 text-blue-600 dark:text-blue-400 mx-auto mb-3" />
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No Dining or Shack Reservations Yet</h3>
                      <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto mt-1">
                        Whenever guests reserve a table, sunbed, or dining experience on the website, their Razorpay-verified booking will appear here in real time.
                      </p>
                    </div>
                  ) : (
                    orders.map((o) => (
                      <div key={o.payment_ref} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-xs font-mono text-blue-600 dark:text-blue-400 font-bold">{o.payment_ref}</span>
                          <h4 className="font-extrabold text-slate-900 dark:text-white text-base">{o.title}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                            <span className="flex items-center gap-1"><User size={12} /> {o.customer_name}</span>
                            <span>• {o.customer_email}</span>
                            {o.details?.mealDate && <span>• Date: <strong>{o.details.mealDate}</strong></span>}
                            {o.details?.guests && <span>• Guests: <strong>{o.details.guests}</strong></span>}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                            ₹{Number(o.amount || 0).toLocaleString('en-IN')}
                          </span>
                          <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                            {o.status} • {new Date(o.created_at).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </motion.div>
              )}

              {activeTab === 'payouts' && (
                <motion.div
                  key="payouts"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Live Shack &amp; Restaurant Payout Summary
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Total Confirmed Revenue</p>
                      <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">₹{totalRevenue.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Total Completed Orders</p>
                      <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{totalOrders} Orders</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Add Shack / Restaurant Modal */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-4">
                Submit Beach Shack or Restaurant
              </h3>

              <form onSubmit={handleAddListing} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Venue Name / Shack Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Brittos Baga Beach / Thalassa Sunset Grill"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Venue Type *</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Beach Shack">Beach Shack</option>
                    <option value="Goan Restaurant / Cafe">Goan Restaurant / Cafe</option>
                    <option value="Beach Club & Sunbeds">Beach Club &amp; Sunbeds</option>
                    <option value="Water Sports & Beach Deck">Water Sports &amp; Beach Deck</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Beach / Location in Goa *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Anjuna Beach / Baga / Palolem"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">FSSAI / Tourism License</label>
                    <input
                      type="text"
                      placeholder="GOA-FSSAI-2026"
                      value={newLicense}
                      onChange={(e) => setNewLicense(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Seating / Capacity</label>
                    <input
                      type="text"
                      placeholder="40 Tables"
                      value={newCapacity}
                      onChange={(e) => setNewCapacity(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition text-sm mt-2"
                >
                  Submit for Admin Approval
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default VendorPortal;
