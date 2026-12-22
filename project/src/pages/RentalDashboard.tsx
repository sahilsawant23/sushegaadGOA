import React, { useState, useEffect } from 'react';
import {
  Bike, Car, DollarSign, Calendar, Clock, ToggleLeft, ToggleRight,
  Plus, X, Power, Sparkles, Menu, CheckCircle, MapPin, Navigation, Phone, User, ShieldAlert, Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { API_BASE_URL } from '../config';
import { PICKUP_HUBS } from '../data/rentalsData';

interface ManagedVehicle {
  id: string;
  name: string;
  categoryLabel: string;
  dailyPrice: number;
  hub: string;
  transmission: string;
  fuelType: string;
  seatingCapacity: number;
  status: 'Available' | 'Rented Out' | 'Maintenance';
  image: string;
}

const RentalDashboard: React.FC = () => {
  const { state, signOut } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'overview' | 'fleet' | 'bookings' | 'hubs' | 'payouts'>('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'confirmed' | 'active' | 'completed' | 'cancelled'>('all');

  const [fleet, setFleet] = useState<ManagedVehicle[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [loadingFleet, setLoadingFleet] = useState(true);

  const [resubmitApp, setResubmitApp] = useState<any | null>(null);
  const [resubmitForm, setResubmitForm] = useState({ title: '', location: '', priceRange: '', description: '' });
  const [resubmitSubmitting, setResubmitSubmitting] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newVehicle, setNewVehicle] = useState({
    name: '',
    categoryLabel: '4x4 Jeep / SUV',
    dailyPrice: '2500',
    hub: PICKUP_HUBS[0].name,
    transmission: 'Manual',
    fuelType: 'Petrol',
    seatingCapacity: '4'
  });

  useEffect(() => {
    if (state.isLoading) return;
    if (!localStorage.getItem('token') && !state.isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }
    const role = state.profile?.role;
    if (role && role !== 'rental') {
      const redirectMap: Record<string, string> = {
        admin: '/admin/dashboard',
        guide: '/guide/dashboard',
        vendor: '/shack/dashboard',
        user: '/dashboard'
      };
      navigate(redirectMap[role] || '/login', { replace: true });
      return;
    }
    if (role === 'rental') {
      fetchRealtimeRentalData(false);
      const interval = setInterval(() => fetchRealtimeRentalData(true), 5000);
      const onFocus = () => fetchRealtimeRentalData(true);
      window.addEventListener('focus', onFocus);
      return () => {
        clearInterval(interval);
        window.removeEventListener('focus', onFocus);
      };
    }
  }, [state.isLoading, state.isAuthenticated, state.profile?.role]);

  const fetchRealtimeRentalData = async (silent = false) => {
    if (!silent) {
      setLoadingBookings(true);
      setLoadingFleet(true);
    }
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [bookRes, fleetRes, appRes] = await Promise.all([
        fetch(`${API_BASE_URL}/rentals/partner-bookings`, { headers }),
        fetch(`${API_BASE_URL}/rentals/vehicles?mine=true`, { headers }),
        fetch(`${API_BASE_URL}/vendors/my-applications`, { headers })
      ]);
      if (bookRes.ok) {
        const data = await bookRes.json();
        setBookings(Array.isArray(data) ? data : []);
      }
      if (fleetRes.ok) {
        const vData = await fleetRes.json();
        if (Array.isArray(vData)) setFleet(vData);
      }
      if (appRes.ok) {
        const aData = await appRes.json();
        if (Array.isArray(aData)) setApplications(aData);
      }
    } catch (e) {
      console.error('Failed to load real-time rental data:', e);
    } finally {
      if (!silent) {
        setLoadingBookings(false);
        setLoadingFleet(false);
      }
    }
  };

  const handleBookingStatus = async (bookingId: string, status: string) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/rentals/partner-bookings/${bookingId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        setBookings(prev =>
          prev.map(b => (b.booking_id === bookingId || String(b.id) === String(bookingId) ? { ...b, status } : b))
        );
        toast.success(`Rental booking marked as ${status}`);
      } else {
        toast.error('Failed to update rental status');
      }
    } catch {
      toast.error('Error updating booking status');
    }
  };

  const cycleVehicleStatus = async (id: string) => {
    const target = fleet.find(v => v.id === id);
    if (!target) return;
    const order: ManagedVehicle['status'][] = ['Available', 'Rented Out', 'Maintenance'];
    const next = order[(order.indexOf(target.status) + 1) % order.length];
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/rentals/vehicles/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status: next })
      });
      if (res.ok) {
        setFleet(prev => prev.map(v => (v.id === id ? { ...v, status: next } : v)));
        toast.success(`${target.name} marked as ${next} (live on website)`);
      }
    } catch {
      toast.error('Failed to update vehicle status');
    }
  };

  const handleDeleteVehicle = async (id: string, name: string) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/rentals/vehicles/${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        setFleet(prev => prev.filter(v => v.id !== id));
        toast.success(`Removed ${name} from fleet`);
      }
    } catch {
      toast.error('Failed to delete vehicle');
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVehicle.name.trim()) {
      toast.error('Please enter vehicle model name');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/rentals/vehicles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: newVehicle.name.trim(),
          category: newVehicle.categoryLabel,
          categoryLabel: newVehicle.categoryLabel,
          dailyPrice: Number(newVehicle.dailyPrice) || 1000,
          hub: newVehicle.hub,
          transmission: newVehicle.transmission,
          fuelType: newVehicle.fuelType,
          seatingCapacity: Number(newVehicle.seatingCapacity) || 2
        })
      });
      const data = await res.json();
      if (res.ok && data.vehicle) {
        setFleet(prev => [data.vehicle, ...prev]);
        toast.success(`Added ${data.vehicle.name} — now live on /rentals for all users!`);
        setNewVehicle({
          name: '',
          categoryLabel: '4x4 Jeep / SUV',
          dailyPrice: '2500',
          hub: PICKUP_HUBS[0].name,
          transmission: 'Manual',
          fuelType: 'Petrol',
          seatingCapacity: '4'
        });
        setIsAddModalOpen(false);
      } else {
        toast.error(data.message || 'Failed to add vehicle');
      }
    } catch {
      toast.error('Network error adding vehicle');
    }
  };

  const partnerName = state.profile?.full_name || 'Goa Fleet Rental Partner';
  const totalRevenue = bookings
    .filter(b => (b.status || '').toLowerCase() !== 'cancelled')
    .reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0);
  const availableCount = fleet.filter(v => v.status === 'Available').length;

  if (state.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 text-slate-600 dark:text-slate-300 font-medium">
        Loading Car &amp; Bike Rental Hub...
      </div>
    );
  }

  if (!state.profile || state.profile.role !== 'rental') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6 text-center">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg max-w-md w-full border border-slate-200 dark:border-slate-700 space-y-4">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Rental Partner Access Only</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">Please sign in with a valid Car &amp; Bike Rental Partner account.</p>
          <button onClick={() => navigate('/login')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl transition">
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const menuItems = [
    { id: 'overview' as const, icon: Clock, label: 'Overview' },
    { id: 'fleet' as const, icon: Car, label: 'Car & Bike Fleet' },
    { id: 'bookings' as const, icon: Calendar, label: 'Rental Bookings' },
    { id: 'hubs' as const, icon: MapPin, label: 'Pickup Hubs' },
    { id: 'payouts' as const, icon: DollarSign, label: 'Revenue & Payouts' }
  ];

  const activeMenuLabel = menuItems.find(m => m.id === activeTab)?.label || 'Overview';

  const filteredBookings = bookings.filter(b =>
    bookingFilter === 'all' ? true : (b.status || '').toLowerCase() === bookingFilter
  );

  const SidebarItem = ({ id, icon: Icon, label }: any) => {
    const isSelected = activeTab === id;
    return (
      <button
        onClick={() => {
          setActiveTab(id);
          setMenuOpen(false);
        }}
        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 ${
          isSelected
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300'
        }`}
      >
        <Icon size={16} className={isSelected ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'} />
        <span>{label}</span>
        {id === 'fleet' && (
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'}`}>
            {fleet.length}
          </span>
        )}
        {id === 'bookings' && bookings.length > 0 && (
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'}`}>
            {bookings.length}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* Deep Asphalt & Emerald Fleet Dispatch Bar */}
        <header className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 shadow-lg border-b-4 border-emerald-500">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="h-12 w-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center shrink-0">
                <Car size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-extrabold text-white text-lg sm:text-xl truncate" title={partnerName}>
                    {partnerName}
                  </h1>
                  <span className="text-[11px] bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    Rental Partner
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Fleet Dispatch: <span className="font-bold text-white">{activeMenuLabel}</span> • {fleet.length} Vehicles • {bookings.length} Bookings
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/rentals"
                className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-white/15 transition"
              >
                <Bike size={15} className="text-emerald-400" />
                <span>Public Rentals Page</span>
              </Link>
              <button
                onClick={async () => { await signOut(); navigate('/login'); }}
                className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 text-xs font-bold transition"
              >
                <Power size={15} />
                <span>Sign Out</span>
              </button>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="lg:hidden p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition"
                aria-label="Toggle rental menu"
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Dispatch Menu */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-md p-3 flex flex-wrap gap-2"
            >
              {menuItems.map((item) => (
                <SidebarItem key={item.id} id={item.id} icon={item.icon} label={item.label} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Horizontal Dispatch Console Tabs */}
        <nav className="hidden lg:flex flex-wrap items-center gap-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
          {menuItems.map((item) => (
            <SidebarItem key={item.id} id={item.id} icon={item.icon} label={item.label} />
          ))}
        </nav>

        {/* Full-Width Dispatch Workspace */}
        <div className="w-full space-y-6">
            {/* Section Title Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 px-6 py-4 shadow-sm">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Rental Partner Dashboard — {activeMenuLabel}</span>
                  <Sparkles size={18} className="text-blue-600 dark:text-blue-400" />
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage self-drive cars, Thar SUVs, scooters, airport pickup hubs, and your rental fleet bookings.
                </p>
              </div>
              <button
                disabled={applications.length > 0 && !applications.some((a) => a.status === 'Active')}
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow-sm"
              >
                <Plus size={16} />
                <span>{applications.length > 0 && !applications.some((a) => a.status === 'Active') ? 'Verification Required' : 'Add Vehicle'}</span>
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
                  {/* Welcome Hero Banner */}
                  <div className="relative overflow-hidden rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 text-white shadow-md border border-blue-500/20">
                    <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 opacity-15 pointer-events-none">
                      <Car size={200} />
                    </div>
                    <div className="relative z-10 flex flex-col justify-between space-y-4">
                      <div>
                        <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/15 text-blue-50 px-3 py-1 rounded-full mb-3">
                          Goa Self-Drive Fleet Operations
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight text-white">
                          Hello, {partnerName}!
                        </h2>
                        <p className="text-blue-50 text-sm mt-2 max-w-2xl leading-relaxed">
                          Track live customer handovers across MOPA Airport, Dabolim Airport, Calangute, and Panaji hubs, update fleet availability, and manage rental revenue.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <button
                          onClick={() => setIsAddModalOpen(true)}
                          className="px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 text-xs sm:text-sm font-bold rounded-xl transition shadow-sm"
                        >
                          + Add Vehicle to Fleet
                        </button>
                        <button
                          onClick={() => setActiveTab('fleet')}
                          className="px-5 py-2.5 bg-blue-900/35 hover:bg-blue-900/55 text-white text-xs sm:text-sm font-bold rounded-xl transition border border-white/30"
                        >
                          Manage Fleet ({availableCount} Ready)
                        </button>
                        <button
                          onClick={() => setActiveTab('bookings')}
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition shadow-sm"
                        >
                          View Dispatch Queue ({bookings.length})
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Stats Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm">
                      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                        <Car size={22} />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Fleet Ready</p>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{availableCount} / {fleet.length} Vehicles</h4>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm">
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                        <Calendar size={22} />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Rentals</p>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{bookings.length} Bookings</h4>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm">
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                        <DollarSign size={22} />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Rental Revenue</p>
                        <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">₹{totalRevenue.toLocaleString('en-IN')}</h4>
                      </div>
                    </div>
                  </div>

                  {/* Partner Business Verification Status */}
                  {applications.length > 0 && (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        Transport Partner Application &amp; Verification Status
                      </h3>
                      <div className="space-y-2.5">
                        {applications.map((app) => (
                          <div key={app.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase">{app.type} • {app.taluka || app.location}</span>
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white">{app.title}</h4>
                              {app.status === 'Rejected' && app.rejection_reason && (
                                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">Admin note: {app.rejection_reason}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                                app.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : app.status === 'Rejected'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}>
                                {app.status === 'Active'
                                  ? `Accepted & Live (${app.verification_tier || 'Platform Verified'})`
                                  : app.status === 'Rejected'
                                  ? 'Rejected — Needs Review Fix'
                                  : 'Application Submitted — Awaiting Admin Approval'}
                              </span>
                              {app.status === 'Rejected' && (
                                <button
                                  onClick={() => {
                                    setResubmitApp(app);
                                    setResubmitForm({
                                      title: app.title || '',
                                      location: app.location || '',
                                      priceRange: app.price_range || '',
                                      description: app.description || '',
                                    });
                                  }}
                                  className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                                >
                                  Fix & Resubmit Application
                                </button>
                              )}
                              {app.status === 'Active' && (
                                <Link to="/rentals" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
                                  View on Rentals →
                                </Link>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Fleet Preview */}
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        Active Fleet Status
                      </h3>
                      <button
                        onClick={() => setActiveTab('fleet')}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Full Fleet →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {fleet.slice(0, 4).map((v) => (
                        <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                          <div>
                            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                              {v.categoryLabel} • {v.hub}
                            </span>
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-0.5">{v.name}</h4>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white">₹{v.dailyPrice}/day</span>
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                              v.status === 'Available' ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300' :
                              v.status === 'Rented Out' ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300' :
                              'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            }`}>
                              {v.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'fleet' && (
                <motion.div
                  key="fleet"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  {loadingFleet ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-10 text-center border border-slate-200 dark:border-slate-700 text-sm text-slate-500">
                      Loading live vehicle fleet from database...
                    </div>
                  ) : fleet.length === 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-10 text-center border border-slate-200 dark:border-slate-700 space-y-3">
                      <Car className="w-12 h-12 text-blue-600 dark:text-blue-400 mx-auto" />
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No Partner Vehicles Added Yet</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        Add a car, Thar SUV, or scooter — it will appear immediately on the public Rentals page for travelers to book.
                      </p>
                      <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition"
                      >
                        + Add First Vehicle
                      </button>
                    </div>
                  ) : (
                    fleet.map((v) => (
                      <div
                        key={v.id}
                        className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center space-x-4">
                          <img src={v.image} alt={v.name} className="w-24 h-18 object-cover rounded-xl shrink-0" />
                          <div>
                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                              {v.categoryLabel} • {v.hub}
                            </span>
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">{v.name}</h3>
                            <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                              <span>Rate: <strong className="text-slate-800 dark:text-slate-200">₹{v.dailyPrice}/day</strong></span>
                              <span>{v.transmission}</span>
                              <span>{v.fuelType}</span>
                              <span>{v.seatingCapacity} Seats</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3">
                          <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                            v.status === 'Available' ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300' :
                            v.status === 'Rented Out' ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300' :
                            'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                          }`}>
                            {v.status}
                          </span>
                          <button
                            onClick={() => cycleVehicleStatus(v.id)}
                            className="p-2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition"
                            title="Cycle availability status"
                          >
                            {v.status === 'Available' ? (
                              <ToggleRight className="w-8 h-8 text-emerald-600" />
                            ) : (
                              <ToggleLeft className="w-8 h-8 text-slate-400" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteVehicle(v.id, v.name)}
                            className="p-2 text-slate-400 hover:text-rose-600 transition"
                            title="Remove vehicle"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
                  className="space-y-5"
                >
                  <div className="inline-flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 rounded-xl shadow-sm overflow-x-auto max-w-full">
                    {(['all', 'confirmed', 'active', 'completed', 'cancelled'] as const).map(f => (
                      <button
                        key={f}
                        onClick={() => setBookingFilter(f)}
                        className={`px-4 py-2 rounded-lg text-xs font-bold capitalize transition ${
                          bookingFilter === f
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                  {loadingBookings ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-10 text-center border border-slate-200 dark:border-slate-700">
                      <p className="text-sm text-slate-500">Loading rental dispatch queue...</p>
                    </div>
                  ) : filteredBookings.length === 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-10 text-center border border-slate-200 dark:border-slate-700">
                      <Bike className="w-12 h-12 text-blue-600 dark:text-blue-400 mx-auto mb-3" />
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No rental bookings in this filter</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Customer vehicle rentals booked from `/rentals` appear here automatically with DL &amp; hub details.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredBookings.map((b) => (
                        <div key={b.booking_id || b.id} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <span className="text-xs font-mono text-blue-600 dark:text-blue-400 font-bold">{b.booking_id || `#${b.id}`}</span>
                              <h4 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">{b.vehicle_name}</h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1"><User size={12} /> {b.customer_name}</span>
                                <span className="flex items-center gap-1"><Phone size={12} /> {b.customer_phone}</span>
                                <span className="flex items-center gap-1"><MapPin size={12} /> {b.pickup_hub}</span>
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="text-lg font-black text-blue-600 dark:text-blue-400">₹{Number(b.total_amount || 0).toLocaleString('en-IN')}</span>
                              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 capitalize">Status: {b.status || 'Confirmed'}</p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700 text-xs">
                            <span className="text-slate-500 dark:text-slate-400">
                              Pickup: <strong className="text-slate-800 dark:text-slate-200">{b.pickup_date}</strong> → Dropoff: <strong className="text-slate-800 dark:text-slate-200">{b.dropoff_date}</strong>
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {['Active', 'Completed', 'Cancelled'].map((nextStatus) => (
                                <button
                                  key={nextStatus}
                                  onClick={() => handleBookingStatus(b.booking_id || String(b.id), nextStatus)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 font-bold transition"
                                >
                                  Mark {nextStatus}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === 'hubs' && (
                <motion.div
                  key="hubs"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  {PICKUP_HUBS.map((hub) => (
                    <div key={hub.id} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 px-2.5 py-0.5 rounded-full">
                          {hub.region}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{hub.operatingHours}</span>
                      </div>
                      <h4 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                        <Navigation size={15} className="text-blue-600" />
                        {hub.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{hub.landmark}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{hub.address}</p>
                    </div>
                  ))}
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
                    Rental Fleet Revenue Summary
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Confirmed Rental Volume</p>
                      <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">₹{totalRevenue.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Settlement Status</p>
                      <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-2">
                        <CheckCircle size={20} /> Razorpay Linked
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
        </div>

        {/* Add Vehicle Modal */}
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
                Add Car or Bike to Fleet
              </h3>

              <form onSubmit={handleAddVehicle} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Vehicle Name / Model *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mahindra Thar 4x4 Convertible / Honda Activa 6G"
                    value={newVehicle.name}
                    onChange={(e) => setNewVehicle({ ...newVehicle, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Category *</label>
                    <select
                      value={newVehicle.categoryLabel}
                      onChange={(e) => setNewVehicle({ ...newVehicle, categoryLabel: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                    >
                      <option value="4x4 Jeep / SUV">4x4 Jeep / SUV</option>
                      <option value="Self-Drive Car">Self-Drive Car</option>
                      <option value="Scooter">Scooter</option>
                      <option value="Cruiser Bike">Cruiser Bike</option>
                      <option value="Electric">Electric EV</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Daily Rate (₹) *</label>
                    <input
                      type="number"
                      required
                      min={200}
                      value={newVehicle.dailyPrice}
                      onChange={(e) => setNewVehicle({ ...newVehicle, dailyPrice: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Assigned Pickup Hub *</label>
                  <select
                    value={newVehicle.hub}
                    onChange={(e) => setNewVehicle({ ...newVehicle, hub: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                  >
                    {PICKUP_HUBS.map(h => (
                      <option key={h.id} value={h.name}>{h.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition text-sm mt-2"
                >
                  Save Vehicle to Fleet
                </button>
              </form>
            </div>
          </div>
        )}

        {resubmitApp && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Fix & Resubmit Application</h3>
                <button
                  onClick={() => setResubmitApp(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-bold text-sm"
                >
                  Close
                </button>
              </div>
              {resubmitApp.rejection_reason && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Admin Feedback: {resubmitApp.rejection_reason}
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setResubmitSubmitting(true);
                  try {
                    const token = localStorage.getItem('token');
                    const res = await fetch(`${API_BASE_URL}/vendors/listings/${resubmitApp.id}/resubmit`, {
                      method: 'PUT',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                      },
                      body: JSON.stringify({
                        title: resubmitForm.title,
                        location: resubmitForm.location,
                        priceRange: resubmitForm.priceRange,
                        description: resubmitForm.description,
                      }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      toast.error(data.message || 'Failed to resubmit application');
                      return;
                    }
                    toast.success('Application resubmitted for Admin review!');
                    setResubmitApp(null);
                    fetchRealtimeRentalData();
                  } catch {
                    toast.error('Network error resubmitting application');
                  } finally {
                    setResubmitSubmitting(false);
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Business / Hub Name</label>
                  <input
                    required
                    type="text"
                    value={resubmitForm.title}
                    onChange={(e) => setResubmitForm({ ...resubmitForm, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Pickup Hub / Location</label>
                    <input
                      required
                      type="text"
                      value={resubmitForm.location}
                      onChange={(e) => setResubmitForm({ ...resubmitForm, location: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Price Range (INR)</label>
                    <input
                      type="text"
                      placeholder="e.g. ₹400 - ₹1500/day"
                      value={resubmitForm.priceRange}
                      onChange={(e) => setResubmitForm({ ...resubmitForm, priceRange: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Updated Fleet & Document Notes</label>
                  <textarea
                    required
                    rows={3}
                    value={resubmitForm.description}
                    onChange={(e) => setResubmitForm({ ...resubmitForm, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={resubmitSubmitting}
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 rounded-xl shadow-md transition text-sm disabled:opacity-60"
                >
                  {resubmitSubmitting ? 'Resubmitting...' : 'Resubmit for Admin Review'}
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default RentalDashboard;
