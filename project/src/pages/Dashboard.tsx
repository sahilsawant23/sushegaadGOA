import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, Heart, MapPin, Settings as SettingsIcon, User, Clock, AlertCircle,
  CheckCircle, ChevronRight, Menu, X, Power, Sparkles, Star, Phone, MessageSquare,
  Trash2, Share2, Camera, Lock, Globe, Download, Info, Users, Eye, EyeOff,
  CreditCard, Printer, Compass
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../config';
import {
  PaymentRecord,
  PAYMENT_CATEGORY_META,
  getCategoryLabel,
  downloadPaymentReceiptTxt,
  printPaymentReceiptPdf
} from '../utils/paymentUtils';

interface RecentActivityItem {
  id: string;
  type: 'booking' | 'wishlist';
  title: string;
  date: Date;
  dateLabel: string;
  icon: React.FC<React.SVGProps<SVGSVGElement>>;
}

const Dashboard: React.FC = () => {
  const { state, signOut, fetchUserProfile } = useAuth();
  const { state: wishlistState, getWishlistByType, removeFromWishlist } = useWishlist();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'payments' | 'wishlist' | 'profile' | 'settings'>('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Data States
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentSection, setPaymentSection] = useState<string>('all');
  const [activities, setActivities] = useState<RecentActivityItem[]>([]);

  // Filter States for Bookings
  const [bookingFilter, setBookingFilter] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');

  // Modal States
  const [selectedBooking, setSelectedBooking] = useState<any | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<any | null>(null);

  // Profile Form States
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    bio: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Settings States
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [settings, setSettings] = useState({
    notifications: {
      emailBookingConfirmation: true,
      emailPromotions: false,
      smsReminders: true,
      pushNotifications: true
    },
    preferences: {
      language: 'en',
      currency: 'INR',
      timezone: 'Asia/Kolkata'
    }
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Wishlist sub-tab
  const [wishlistTab, setWishlistTab] = useState<'tours' | 'beaches' | 'nightlife' | 'places'>('tours');

  useEffect(() => {
    if (state.isLoading) return;
    if (!localStorage.getItem('token') && !state.isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }
    const role = state.profile?.role;
    if (state.isAdmin || role === 'admin') {
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    if (role === 'guide') {
      navigate('/guide/dashboard', { replace: true });
      return;
    }
    if (role === 'rental') {
      navigate('/rental/dashboard', { replace: true });
      return;
    }
    if (role === 'vendor') {
      navigate('/shack/dashboard', { replace: true });
      return;
    }
    fetchDashboardData(false);
    const interval = setInterval(() => fetchDashboardData(true), 6000);
    const onFocus = () => fetchDashboardData(true);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [state.user, state.isAdmin, state.profile?.role, state.isLoading, state.isAuthenticated]);

  const fetchDashboardData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      // Fetch tour bookings, vehicle rental bookings, and payment history in parallel
      const [res, rentalRes, payRes] = await Promise.all([
        fetch(`${API_BASE_URL}/bookings`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/rentals/my-bookings`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
        fetch(`${API_BASE_URL}/payments/my`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null)
      ]);

      if (payRes && payRes.ok) {
        const payData = await payRes.json();
        if (Array.isArray(payData)) {
          setPayments(payData);
        }
      }

      let loadedBookings: any[] = [];
      if (res.ok) {
        const data = await res.json();
        loadedBookings = data.map((b: any) => ({
          id: `BK${b.id}`,
          dbId: b.id,
          tour: {
            id: b.tour_id,
            title: b.tour_title,
            images: [b.image_url || 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&q=80&w=1000'],
            location: b.location || 'Goa',
            duration: b.duration_hours ? `${b.duration_hours} hours` : '4 hours',
            description: b.tour_description || 'Experience the beauty of Goa with this amazing tour.'
          },
          date: new Date(b.booking_date),
          guests: b.guests || 1,
          totalPrice: parseFloat(b.total_price),
          status: b.status || 'confirmed',
          bookingDate: new Date(b.created_at),
          guide: b.guide_id ? { name: b.guide_name, contact: b.guide_contact } : null
        }));
      }

      if (rentalRes && rentalRes.ok) {
        const rentalData = await rentalRes.json();
        if (Array.isArray(rentalData)) {
          const mappedRentals = rentalData.map((r: any) => ({
            id: r.booking_id || `RENT-${r.id}`,
            dbId: `rental-${r.id || r.booking_id}`,
            isRental: true,
            tour: {
              id: r.vehicle_name || 'Goa Rental',
              title: `${r.vehicle_name || 'Vehicle Rental'} (${String(r.category || 'Rental').toUpperCase()})`,
              images: ['https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&q=80&w=800'],
              location: r.pickup_hub || 'Goa Hub',
              duration: `${r.rental_days || 1} Days`,
              description: `Self-drive vehicle pickup at ${r.pickup_hub || 'Goa Hub'}`
            },
            date: new Date(String(r.pickup_date || '').split(' at ')[0] || r.created_at),
            guests: 1,
            totalPrice: Number(r.total_amount || 0),
            status: String(r.status || 'confirmed').toLowerCase(),
            bookingDate: new Date(r.created_at || Date.now()),
            guide: null
          }));
          loadedBookings = [...mappedRentals, ...loadedBookings];
        }
      }

      setBookings(loadedBookings);

      // Initialize Profile Form
      if (state.profile) {
        setProfileForm({
          name: state.profile.full_name || '',
          email: state.user?.email || '',
          phone: state.profile.phone || '',
          location: state.profile.location || '',
          bio: state.profile.bio || ''
        });
      }

      // Build Activities Feed
      const bookingActivities: RecentActivityItem[] = loadedBookings.map((b: any) => ({
        id: `booking-${b.dbId}`,
        type: 'booking',
        title: `Booked ${b.tour.title}`,
        date: b.bookingDate,
        dateLabel: '',
        icon: Calendar,
      }));

      const wishlistActivities: RecentActivityItem[] = wishlistState.items.map((item) => ({
        id: `wishlist-${item.id}`,
        type: 'wishlist',
        title: `Added ${item.data.title || item.data.name} to wishlist`,
        date: new Date(item.addedAt),
        dateLabel: '',
        icon: Heart,
      }));

      const allActivities = [...bookingActivities, ...wishlistActivities]
        .sort((a, b) => b.date.getTime() - a.date.getTime());

      const now = new Date();
      const formattedActivities = allActivities.map(activity => {
        const diffInSeconds = Math.floor((now.getTime() - activity.date.getTime()) / 1000);
        let label = '';
        if (diffInSeconds < 60) label = 'Just now';
        else if (diffInSeconds < 3600) label = `${Math.floor(diffInSeconds / 60)} mins ago`;
        else if (diffInSeconds < 86400) label = `${Math.floor(diffInSeconds / 3600)} hours ago`;
        else if (diffInSeconds < 604800) label = `${Math.floor(diffInSeconds / 86400)} days ago`;
        else label = activity.date.toLocaleDateString();

        return { ...activity, dateLabel: label };
      });

      setActivities(formattedActivities.slice(0, 5));

    } catch (e) {
      console.error(e);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  // Sync profile form when profile loads
  useEffect(() => {
    if (state.profile) {
      setProfileForm({
        name: state.profile.full_name || '',
        email: state.user?.email || '',
        phone: state.profile.phone || '',
        location: state.profile.location || '',
        bio: state.profile.bio || ''
      });
    }
  }, [state.profile, state.user]);

  const calculateProfileCompletion = () => {
    if (!state.profile) return 0;
    const p = state.profile;
    let score = 0;
    const total = 5;
    if (p.full_name) score++;
    if (state.user?.email) score++;
    if (p.phone) score++;
    if (p.location) score++;
    if (p.bio && p.bio.trim().length > 10) score++;
    return Math.round((score / total) * 100);
  };

  const handleCancelBooking = async () => {
    if (!bookingToCancel) return;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/bookings/${bookingToCancel.dbId}/cancel`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        toast.success('Booking cancelled successfully');
        setBookings(prev => prev.map(b =>
          b.id === bookingToCancel.id ? { ...b, status: 'cancelled' } : b
        ));
      } else {
        const data = await res.json();
        toast.error(data.message || 'Failed to cancel booking');
      }
    } catch (error) {
      console.error('Cancel error:', error);
      toast.error('An error occurred while cancelling');
    } finally {
      setBookingToCancel(null);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: profileForm.name,
          email: profileForm.email,
          phone: profileForm.phone,
          location: profileForm.location,
          bio: profileForm.bio
        })
      });

      const data = await res.json();

      if (res.ok) {
        toast.success('Profile updated successfully!');
        setIsEditingProfile(false);
        if (token) fetchUserProfile(token);
      } else {
        toast.error(data.message || 'Update failed');
      }
    } catch (error) {
      toast.error('Failed to update profile');
      console.error(error);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    const toastId = toast.loading('Uploading profile picture...');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/profile/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        toast.success('Profile picture updated!', { id: toastId });
        if (token) fetchUserProfile(token);
      } else {
        throw new Error('Upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload image', { id: toastId });
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || passwordForm.newPassword.length < 6) {
      toast.error('Please enter your current password and a new password (min 6 characters)');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/profile/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update password');
      toast.success('Password updated successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      toast.error(err.message || 'Could not update password');
    }
  };

  const shareItem = (item: any) => {
    const title = item.title || item.name;
    if (navigator.share) {
      navigator.share({
        title: title,
        text: item.description,
        url: window.location.origin
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(`${window.location.origin}`);
      toast.success('Link copied to clipboard');
    }
  };

  const downloadBookingVoucher = (booking: any) => {
    const content = [
      'SUSHEGAAD GOA — BOOKING VOUCHER',
      '==========================================',
      `Booking ID   : ${booking.id}`,
      `Experience   : ${booking.tour.title}`,
      `Location     : ${booking.tour.location}`,
      `Tour Date    : ${booking.date.toLocaleDateString('en-IN')}`,
      `Duration     : ${booking.tour.duration}`,
      `Guests       : ${booking.guests}`,
      `Total Paid   : INR ${Number(booking.totalPrice || 0).toLocaleString('en-IN')}`,
      `Status       : ${String(booking.status || 'confirmed').toUpperCase()}`,
      booking.guide ? `Guide        : ${booking.guide.name} (${booking.guide.contact})` : 'Guide        : Being assigned shortly',
      `Booked On    : ${booking.bookingDate.toLocaleDateString('en-IN')}`,
      '==========================================',
      'Support: support@sushegaadgoa.com | Panaji, Goa'
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.id}-voucher.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Booking voucher downloaded');
  };

  const getWishlistCountCorrect = (tabId: string) => {
    if (tabId === 'tours') return getWishlistByType('tour').length;
    if (tabId === 'beaches') return getWishlistByType('beach').length;
    if (tabId === 'nightlife') return getWishlistByType('nightlife').length;
    if (tabId === 'places') {
      return getWishlistByType('hotel').length +
             getWishlistByType('restaurant').length +
             getWishlistByType('cafe').length +
             getWishlistByType('club').length;
    }
    return 0;
  };

  const getWishlistItems = () => {
    if (wishlistTab === 'tours') return getWishlistByType('tour');
    if (wishlistTab === 'beaches') return getWishlistByType('beach');
    if (wishlistTab === 'nightlife') return getWishlistByType('nightlife');
    if (wishlistTab === 'places') {
      return [
        ...getWishlistByType('hotel'),
        ...getWishlistByType('restaurant'),
        ...getWishlistByType('cafe'),
        ...getWishlistByType('club')
      ];
    }
    return [];
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingBookings = bookings.filter(b => {
    const d = new Date(b.date);
    d.setHours(0, 0, 0, 0);
    return d >= today && b.status !== 'cancelled';
  });

  const pastBookings = bookings.filter(b => {
    const d = new Date(b.date);
    d.setHours(0, 0, 0, 0);
    return d < today && b.status !== 'cancelled';
  });

  const cancelledBookings = bookings.filter(b => b.status === 'cancelled');

  const getFilteredBookings = () => {
    if (bookingFilter === 'upcoming') return upcomingBookings;
    if (bookingFilter === 'past') return pastBookings;
    return cancelledBookings;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
        <div className="relative w-14 h-14">
          <div className="absolute inset-0 border-4 border-blue-200 dark:border-blue-900 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
        <p className="mt-4 text-slate-600 dark:text-slate-300 font-medium">Loading your Goa travel hub...</p>
      </div>
    );
  }

  const profile = state.profile || {};
  const profileCompletion = calculateProfileCompletion();

  const menuItems = [
    { id: 'overview' as const, icon: Clock, label: 'Overview' },
    { id: 'bookings' as const, icon: Calendar, label: 'My Bookings' },
    { id: 'payments' as const, icon: CreditCard, label: 'Payments & Receipts' },
    { id: 'wishlist' as const, icon: Heart, label: 'Wishlist' },
    { id: 'profile' as const, icon: User, label: 'Edit Profile' },
    { id: 'settings' as const, icon: SettingsIcon, label: 'Settings' }
  ];

  const activeMenuLabel = menuItems.find(m => m.id === activeTab)?.label || 'Overview';

  const SidebarItem = ({ id, icon: Icon, label }: any) => {
    const isSelected = activeTab === id;
    return (
      <button
        onClick={() => { setActiveTab(id); setMenuOpen(false); }}
        className={`relative w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
          isSelected
            ? 'bg-blue-600 text-white shadow-sm'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400'
        }`}
      >
        <span className="flex items-center space-x-3">
          <Icon size={18} className={isSelected ? 'text-white' : 'text-slate-400 dark:text-slate-500'} />
          <span>{label}</span>
        </span>
        {id === 'bookings' && bookings.length > 0 && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'}`}>
            {bookings.length}
          </span>
        )}
        {id === 'payments' && payments.length > 0 && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'}`}>
            {payments.length}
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
            <div className="h-10 w-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-base overflow-hidden">
              {profile.profile_picture ? (
                <img src={profile.profile_picture} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                <span>{profile.full_name ? profile.full_name.charAt(0).toUpperCase() : 'U'}</span>
              )}
            </div>
            <div>
              <h1 className="font-bold text-slate-900 dark:text-white text-sm">{profile.full_name || 'Traveler Hub'}</h1>
              <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">{activeMenuLabel}</p>
            </div>
          </div>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 transition-colors"
            aria-label="Toggle dashboard menu"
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
                  onClick={async () => { await signOut(); navigate('/login'); }}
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
              <div className="h-12 w-12 rounded-full bg-white/20 border-2 border-white/60 text-white flex items-center justify-center font-bold text-lg overflow-hidden shrink-0">
                {profile.profile_picture ? (
                  <img src={profile.profile_picture} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <span>{profile.full_name ? profile.full_name.charAt(0).toUpperCase() : 'U'}</span>
                )}
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-white truncate text-base leading-tight" title={profile.full_name}>
                  {profile.full_name || 'Goa Traveler'}
                </h2>
                <span className="inline-block mt-1 text-[11px] bg-white/20 text-blue-50 px-2 py-0.5 rounded-full font-semibold tracking-wide">
                  Sushegaad Explorer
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
                to="/tours"
                className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                <Compass size={15} className="text-blue-600 dark:text-blue-400" />
                <span>Browse Goa Tours</span>
              </Link>
              <button
                onClick={async () => { await signOut(); navigate('/login'); }}
                className="w-full flex items-center justify-center space-x-2 py-2 px-4 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <Power size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="lg:col-span-9 space-y-6">
            {/* Section Title Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 px-6 py-4 shadow-sm">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{activeMenuLabel}</span>
                  <Sparkles size={18} className="text-blue-600 dark:text-blue-400" />
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage your Sushegaad GOA trips, Razorpay receipts, saved places, and account settings.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/bookings"
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Full Bookings View
                </Link>
                <Link
                  to="/payments"
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-sm"
                >
                  All Receipts →
                </Link>
              </div>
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
                {/* Greeting & Completion Banner */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 relative overflow-hidden rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 text-white shadow-md border border-blue-500/20">
                    <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 opacity-15 pointer-events-none">
                      <Sparkles size={200} />
                    </div>
                    <div className="relative z-10 flex flex-col justify-between h-full space-y-5">
                      <div>
                        <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/15 text-blue-50 px-3 py-1 rounded-full mb-3">
                          Welcome Back to Goa
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight text-white">
                          Hello, {profile.full_name || state.user?.email || 'Explorer'}!
                        </h2>
                        <p className="text-blue-50 text-sm mt-2 max-w-lg leading-relaxed">
                          Your next Goan adventure is waiting. Track confirmed tours, download payment receipts, or build a custom trip itinerary.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <Link
                          to="/tours"
                          className="px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 text-xs sm:text-sm font-bold rounded-xl transition duration-200 shadow-sm"
                        >
                          Book A Tour
                        </Link>
                        <Link
                          to="/destinations"
                          className="px-5 py-2.5 bg-blue-900/35 hover:bg-blue-900/55 text-white text-xs sm:text-sm font-bold rounded-xl transition duration-200 border border-white/30"
                        >
                          Explore Places
                        </Link>
                        <Link
                          to="/ai-planner"
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition duration-200 shadow-sm"
                        >
                          AI Trip Planner
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Profile Progress Widget */}
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">Profile Completion</span>
                        <span className="text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded-full">{profileCompletion}%</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${profileCompletion}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut' }}
                          className="bg-gradient-to-r from-blue-600 to-cyan-500 h-full rounded-full"
                        />
                      </div>
                    </div>
                    <div className="mt-4">
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {profileCompletion < 100
                          ? 'Completing your phone, location, and bio helps guides coordinate pickup and tour vouchers faster.'
                          : 'Your explorer profile is 100% complete and ready for instant bookings.'}
                      </p>
                      {profileCompletion < 100 && (
                        <button
                          onClick={() => setActiveTab('profile')}
                          className="mt-3 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                        >
                          <span>Complete Details</span>
                          <ChevronRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Stats Metric Panel */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="text-left bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm hover:border-blue-400 transition duration-200"
                  >
                    <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                      <Calendar size={22} />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Bookings</p>
                      <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{upcomingBookings.length}</h4>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('wishlist')}
                    className="text-left bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm hover:border-rose-400 transition duration-200"
                  >
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                      <Heart size={22} />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Wishlisted</p>
                      <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{wishlistState.items.length} Items</h4>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setActiveTab('bookings'); setBookingFilter('past'); }}
                    className="text-left bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm hover:border-emerald-400 transition duration-200"
                  >
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle size={22} />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Completed Trips</p>
                      <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{pastBookings.length}</h4>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="text-left bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center space-x-4 shadow-sm hover:border-amber-400 transition duration-200"
                  >
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                      <CreditCard size={22} />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Payments</p>
                      <h4 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{payments.length || bookings.length}</h4>
                    </div>
                  </button>
                </div>

                {/* Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left Column (Activities) */}
                  <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <Clock size={16} className="text-blue-600 dark:text-blue-400" />
                        <span>Recent Activity Log</span>
                      </h3>
                      {bookings.length > 0 && (
                        <button
                          onClick={() => setActiveTab('bookings')}
                          className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          View All →
                        </button>
                      )}
                    </div>
                    <div className="space-y-3">
                      {activities.length > 0 ? (
                        activities.map((activity) => (
                          <div key={activity.id} className="flex items-center space-x-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                            <div className="bg-blue-50 dark:bg-blue-950/50 p-2.5 rounded-lg text-blue-600 dark:text-blue-400">
                              <activity.icon className="h-5 w-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{activity.title}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activity.dateLabel}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">No recent activity logged yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Right Column (Quick Actions) */}
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <Compass size={16} className="text-blue-600 dark:text-blue-400" />
                      <span>Quick Goan Shortcuts</span>
                    </h3>
                    <div className="space-y-2.5">
                      <button
                        onClick={() => navigate('/tours')}
                        className="w-full flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 rounded-xl transition duration-200 text-left font-bold text-xs text-slate-800 dark:text-slate-100"
                      >
                        <span className="flex items-center gap-3">
                          <MapPin size={17} className="text-blue-600 dark:text-blue-400" />
                          Explore Popular Tours
                        </span>
                        <ChevronRight size={15} className="text-slate-400" />
                      </button>
                      <button
                        onClick={() => navigate('/marketplace')}
                        className="w-full flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 rounded-xl transition duration-200 text-left font-bold text-xs text-slate-800 dark:text-slate-100"
                      >
                        <span className="flex items-center gap-3">
                          <Sparkles size={17} className="text-amber-500" />
                          Authentic Goan Marketplace
                        </span>
                        <ChevronRight size={15} className="text-slate-400" />
                      </button>
                      <button
                        onClick={() => navigate('/events')}
                        className="w-full flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 rounded-xl transition duration-200 text-left font-bold text-xs text-slate-800 dark:text-slate-100"
                      >
                        <span className="flex items-center gap-3">
                          <Calendar size={17} className="text-emerald-600 dark:text-emerald-400" />
                          Live Goa Events
                        </span>
                        <ChevronRight size={15} className="text-slate-400" />
                      </button>
                      <button
                        onClick={() => navigate('/contact')}
                        className="w-full flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 rounded-xl transition duration-200 text-left font-bold text-xs text-slate-800 dark:text-slate-100"
                      >
                        <span className="flex items-center gap-3">
                          <SettingsIcon size={17} className="text-blue-600 dark:text-blue-400" />
                          Support Desk
                        </span>
                        <ChevronRight size={15} className="text-slate-400" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'bookings' && (
              <motion.div
                key="bookings"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                {/* Bookings Sub-tabs */}
                <div className="inline-flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 rounded-xl shadow-sm max-w-full overflow-x-auto">
                  <button
                    onClick={() => setBookingFilter('upcoming')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 ${
                      bookingFilter === 'upcoming'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>Upcoming</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      bookingFilter === 'upcoming'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {upcomingBookings.length}
                    </span>
                  </button>
                  <button
                    onClick={() => setBookingFilter('past')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 ${
                      bookingFilter === 'past'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>Past</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      bookingFilter === 'past'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {pastBookings.length}
                    </span>
                  </button>
                  <button
                    onClick={() => setBookingFilter('cancelled')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 ${
                      bookingFilter === 'cancelled'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>Cancelled</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      bookingFilter === 'cancelled'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {cancelledBookings.length}
                    </span>
                  </button>
                </div>

                {/* Booking Cards Grid */}
                <div className="grid grid-cols-1 gap-5">
                  {getFilteredBookings().length > 0 ? (
                    getFilteredBookings().map((booking) => (
                      <div
                        key={booking.id}
                        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 flex flex-col lg:flex-row gap-6 hover:shadow-md transition duration-200"
                      >
                        <img
                          src={booking.tour.images[0]}
                          alt={booking.tour.title}
                          className="w-full lg:w-48 h-40 object-cover rounded-xl"
                        />
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between flex-wrap gap-3">
                              <div>
                                <h4 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">{booking.tour.title}</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mt-1 uppercase">Booking ID: {booking.id}</p>
                              </div>
                              <div className="text-right">
                                <span className="text-xl font-black text-blue-600 dark:text-blue-400">₹{booking.totalPrice.toLocaleString('en-IN')}</span>
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mt-0.5">Paid Total</p>
                              </div>
                            </div>

                            {/* Details Grid */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1"><Calendar size={12} /> Date</p>
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{booking.date.toLocaleDateString('en-IN')}</p>
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1"><Users size={12} /> Guests</p>
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{booking.guests} {booking.guests === 1 ? 'Person' : 'People'}</p>
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1"><Clock size={12} /> Duration</p>
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{booking.tour.duration}</p>
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1"><MapPin size={12} /> Location</p>
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{booking.tour.location}</p>
                              </div>
                            </div>
                          </div>

                          <div className="border-t border-slate-100 dark:border-slate-700 mt-5 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Booked on {booking.bookingDate.toLocaleDateString('en-IN')}</span>
                            <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
                              <button
                                onClick={() => downloadBookingVoucher(booking)}
                                className="flex-1 sm:flex-none px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1.5"
                              >
                                <Download size={14} />
                                <span>Voucher</span>
                              </button>
                              <button
                                onClick={() => setSelectedBooking(booking)}
                                className="flex-1 sm:flex-none px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1.5"
                              >
                                <Info size={14} className="text-blue-600 dark:text-blue-400" />
                                <span>Details</span>
                              </button>

                              {bookingFilter === 'upcoming' && (booking.status === 'confirmed' || booking.status === 'assigned') && (
                                <button
                                  onClick={() => setBookingToCancel(booking)}
                                  className="flex-1 sm:flex-none px-4 py-2 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1.5"
                                >
                                  <X size={14} />
                                  <span>Cancel Tour</span>
                                </button>
                              )}

                              {bookingFilter === 'past' && booking.status === 'completed' && (
                                <button
                                  onClick={() => navigate('/tours')}
                                  className="flex-1 sm:flex-none px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1.5 shadow-sm"
                                >
                                  <span>Book Again</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 shadow-sm">
                      <Calendar className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                      <h4 className="font-bold text-slate-900 dark:text-white text-base">No bookings found</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">There are no bookings matching the selected category. Explore our curated Goa tours!</p>
                      <button onClick={() => navigate('/tours')} className="mt-4 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-sm">Browse Tours</button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'payments' && (
              <motion.div
                key="payments"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'marketplace', label: 'Marketplace' },
                    { id: 'bundle', label: 'Bundle Builder' },
                    { id: 'culinary', label: 'Culinary Dining' },
                    { id: 'tour', label: 'Tours' },
                    { id: 'rental', label: 'Rentals' }
                  ].map((sec) => {
                    const count = sec.id === 'all' ? payments.length : payments.filter(p => p.category === sec.id).length;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setPaymentSection(sec.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                          paymentSection === sec.id
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {sec.label} ({count})
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const visible = payments.filter(p => paymentSection === 'all' || p.category === paymentSection);
                  if (visible.length === 0) {
                    return (
                      <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 shadow-sm">
                        <CreditCard className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                        <h4 className="font-bold text-slate-900 dark:text-white text-base">No payments in this category</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                          Completed Razorpay orders from Tours, Marketplace, Bundles, Culinary Dining, and Rentals appear here.
                        </p>
                        <Link to="/payments" className="inline-block mt-4 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition">
                          Open Payments Page
                        </Link>
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-4">
                      {visible.map((p) => {
                        const meta = PAYMENT_CATEGORY_META[p.category] || PAYMENT_CATEGORY_META.other;
                        return (
                          <div
                            key={p.payment_ref}
                            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.badgeClass}`}>
                                  {getCategoryLabel(p.category)}
                                </span>
                                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{p.payment_ref}</span>
                                <span className="text-xs text-slate-400">{new Date(p.created_at).toLocaleDateString('en-IN')}</span>
                              </div>
                              <h4 className="font-extrabold text-slate-900 dark:text-white text-base">{p.title}</h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Razorpay ID: <span className="font-mono text-slate-700 dark:text-slate-300">{p.razorpay_payment_id || 'Pending'}</span> • Status: <strong className="text-emerald-600 dark:text-emerald-400 capitalize">{p.status}</strong>
                              </p>
                            </div>
                            <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0">
                              <span className="text-xl font-black text-blue-600 dark:text-blue-400">
                                ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                              </span>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => downloadPaymentReceiptTxt(p)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                                >
                                  <Download size={13} /> .txt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => printPaymentReceiptPdf(p)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                                >
                                  <Printer size={13} /> PDF
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </motion.div>
            )}

            {activeTab === 'wishlist' && (
              <motion.div
                key="wishlist"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                {/* Wishlist sub-tabs */}
                <div className="inline-flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 rounded-xl shadow-sm max-w-full overflow-x-auto">
                  {(['tours', 'beaches', 'nightlife', 'places'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setWishlistTab(tab)}
                      className={`px-4 py-2 rounded-lg text-xs font-bold capitalize transition-all flex items-center space-x-2 whitespace-nowrap ${
                        wishlistTab === tab
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>{tab === 'places' ? 'Hotels & Dining' : tab}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        wishlistTab === tab
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {getWishlistCountCorrect(tab)}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Wishlist Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {getWishlistItems().length > 0 ? (
                    getWishlistItems().map((item) => (
                      <div
                        key={item.id}
                        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden flex flex-col justify-between group hover:shadow-md transition duration-200"
                      >
                        <div className="relative overflow-hidden">
                          <img
                            src={item.images?.[0] || item.image || 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&q=80&w=1000'}
                            alt={item.title || item.name}
                            className="w-full h-44 object-cover group-hover:scale-105 transition duration-300"
                          />
                          <div className="absolute top-3 right-3 flex space-x-2 z-10">
                            <button
                              onClick={() => shareItem(item)}
                              className="p-2 bg-white/95 dark:bg-slate-900/95 rounded-full hover:scale-105 active:scale-95 transition shadow"
                            >
                              <Share2 size={14} className="text-slate-700 dark:text-slate-200" />
                            </button>
                            <button
                              onClick={() => removeFromWishlist(item.id, item.type as any)}
                              className="p-2 bg-white/95 dark:bg-slate-900/95 rounded-full hover:scale-105 active:scale-95 transition shadow"
                            >
                              <Trash2 size={14} className="text-rose-600 dark:text-rose-400" />
                            </button>
                          </div>
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div>
                            <h4 className="font-extrabold text-slate-900 dark:text-white text-base leading-snug line-clamp-1">{item.title || item.name}</h4>
                            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-2 leading-relaxed">{item.description}</p>

                            <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-700">
                              <div className="flex items-center space-x-1">
                                <Star size={14} className="text-amber-400 fill-current" />
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.rating || '4.5'}</span>
                                <span className="text-xs text-slate-500">({item.reviewCount || 12})</span>
                              </div>

                              {item.price !== undefined ? (
                                <span className="text-sm font-black text-blue-600 dark:text-blue-400">₹{item.price.toLocaleString('en-IN')}</span>
                              ) : item.crowdLevel ? (
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">{item.crowdLevel}</span>
                              ) : (
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">{item.priceRange || 'Medium'}</span>
                              )}
                            </div>
                          </div>

                          <Link
                            to={item.type === 'tour' ? `/tours/${item.id}` : item.type === 'beach' ? `/destination/beach/${item.id}` : `/nightlife/${item.id}`}
                            className="w-full py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 text-slate-800 dark:text-slate-100 text-center text-xs font-bold rounded-xl transition duration-150 block"
                          >
                            Explore Details
                          </Link>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 shadow-sm">
                      <Heart className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                      <h4 className="font-bold text-slate-900 dark:text-white text-base">Wishlist is empty</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">Save your favorite Goa tours, beaches, and dining spots to plan your itinerary.</p>
                      <button onClick={() => navigate('/tours')} className="mt-4 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-sm">Search Tours</button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'profile' && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 lg:grid-cols-3 gap-6"
              >
                {/* Avatar Column */}
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 text-center space-y-4">
                  <div className="relative w-28 h-28 mx-auto group">
                    <div className="w-full h-full rounded-full bg-blue-50 dark:bg-slate-700 flex items-center justify-center font-black text-3xl text-blue-600 dark:text-blue-400 shadow-inner overflow-hidden border-4 border-blue-100 dark:border-slate-600">
                      {profile.profile_picture ? (
                        <img src={profile.profile_picture} alt="Profile" className="h-full w-full object-cover" />
                      ) : (
                        <span>{profileForm.name ? profileForm.name.charAt(0).toUpperCase() : 'U'}</span>
                      )}
                    </div>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-0 right-0 p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full hover:scale-105 active:scale-95 shadow transition"
                    >
                      <Camera size={14} />
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleAvatarChange}
                      className="hidden"
                      accept="image/*"
                    />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-900 dark:text-white text-base leading-snug">{profileForm.name || 'Traveler'}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">{profileForm.email}</p>
                  </div>
                  <hr className="border-slate-100 dark:border-slate-700" />
                  <div className="text-left space-y-2.5 text-xs">
                    <p className="flex justify-between font-semibold"><span className="text-slate-500 dark:text-slate-400">Account Type:</span> <span className="text-blue-600 dark:text-blue-400">Sushegaad Explorer</span></p>
                    <p className="flex justify-between font-semibold"><span className="text-slate-500 dark:text-slate-400">Profile Status:</span> <span className="text-emerald-600 dark:text-emerald-400">Active</span></p>
                  </div>
                </div>

                {/* Edit Fields Column */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <User size={16} className="text-blue-600 dark:text-blue-400" />
                      <span>Explorer Profile Info</span>
                    </h3>
                    <button
                      onClick={() => setIsEditingProfile(!isEditingProfile)}
                      className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition duration-150 ${
                        isEditingProfile
                          ? 'border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                          : 'border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30'
                      }`}
                    >
                      {isEditingProfile ? 'Cancel' : 'Edit Profile'}
                    </button>
                  </div>

                  <form onSubmit={handleProfileUpdate} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Full Name</label>
                        <input
                          type="text"
                          value={profileForm.name}
                          onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                          disabled={!isEditingProfile}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold disabled:opacity-75"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Email Address</label>
                        <input
                          type="email"
                          value={profileForm.email}
                          disabled={true}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 outline-none text-xs font-semibold cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Phone Number</label>
                        <input
                          type="text"
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                          disabled={!isEditingProfile}
                          placeholder="Not provided"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold disabled:opacity-75"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Location / City</label>
                        <input
                          type="text"
                          value={profileForm.location}
                          onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                          disabled={!isEditingProfile}
                          placeholder="e.g., Panaji, Goa"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold disabled:opacity-75"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Traveler Bio</label>
                      <textarea
                        value={profileForm.bio}
                        onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                        disabled={!isEditingProfile}
                        placeholder="Tell us about yourself..."
                        rows={4}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold disabled:opacity-75"
                      />
                    </div>
                    {isEditingProfile && (
                      <div className="flex justify-end pt-2">
                        <button
                          type="submit"
                          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition duration-150"
                        >
                          Save Profile Changes
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 lg:grid-cols-3 gap-6"
              >
                {/* Account Preferences */}
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 space-y-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Globe size={16} className="text-blue-600 dark:text-blue-400" />
                    <span>Preferences</span>
                  </h3>
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Language</label>
                      <select
                        value={settings.preferences.language}
                        onChange={(e) => setSettings({ ...settings, preferences: { ...settings.preferences, language: e.target.value } })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none text-xs font-semibold"
                      >
                        <option value="en">English (US)</option>
                        <option value="hi">Hindi (IN)</option>
                        <option value="kok">Konkani (Goa)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Currency</label>
                      <select
                        value={settings.preferences.currency}
                        onChange={(e) => setSettings({ ...settings, preferences: { ...settings.preferences, currency: e.target.value } })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none text-xs font-semibold"
                      >
                        <option value="INR">Indian Rupee (₹)</option>
                        <option value="USD">US Dollar ($)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Password / Security Column */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2 mb-5">
                    <Lock size={16} className="text-blue-600 dark:text-blue-400" />
                    <span>Update Security Password</span>
                  </h3>
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Current Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={14} />
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                          className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold"
                          placeholder="Current password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                        >
                          {showCurrentPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">New Password</label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={14} />
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            value={passwordForm.newPassword}
                            onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                            className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold"
                            placeholder="New password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                          >
                            {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Confirm Password</label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={14} />
                          <input
                            type="password"
                            value={passwordForm.confirmPassword}
                            onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-xs font-semibold"
                            placeholder="Confirm password"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition duration-150"
                      >
                        Update Account Password
                      </button>
                    </div>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Booking Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl relative border border-slate-200 dark:border-slate-700"
          >
            <button
              onClick={() => setSelectedBooking(null)}
              className="absolute top-4 right-4 p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              <X size={18} />
            </button>

            <div className="space-y-5">
              <div>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                  selectedBooking.status === 'completed' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' :
                  selectedBooking.status === 'assigned' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' :
                  selectedBooking.status === 'cancelled' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' :
                  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}>
                  {selectedBooking.status}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-2 leading-snug">{selectedBooking.tour.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase mt-0.5">Booking ID: {selectedBooking.id}</p>
              </div>

              <img
                src={selectedBooking.tour.images[0]}
                alt={selectedBooking.tour.title}
                className="w-full h-44 object-cover rounded-xl"
              />

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Date &amp; Time</p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{selectedBooking.date.toLocaleDateString('en-IN')} at 9:00 AM</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Number of Guests</p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{selectedBooking.guests} Persons</p>
                </div>
              </div>

              {selectedBooking.guide ? (
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Assigned Local Guide</p>
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">{selectedBooking.guide.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Contact: {selectedBooking.guide.contact}</p>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`tel:${selectedBooking.guide.contact}`}
                        className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl hover:scale-105 transition"
                      >
                        <Phone size={14} />
                      </a>
                      <a
                        href={`https://wa.me/${selectedBooking.guide.contact.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl hover:scale-105 transition"
                      >
                        <MessageSquare size={14} />
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Local Guide is being assigned shortly.</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">You will receive a notification with contact details.</p>
                </div>
              )}

              <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Total Booking Price:</span>
                <span className="text-lg font-black text-blue-600 dark:text-blue-400">₹{selectedBooking.totalPrice.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => downloadBookingVoucher(selectedBooking)}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-center text-xs font-bold transition shadow-sm"
                >
                  Download Voucher
                </button>
                <button
                  onClick={() => setSelectedBooking(null)}
                  className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  Close Details
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Cancel Booking Dialog */}
      {bookingToCancel && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4 border border-slate-200 dark:border-slate-700"
          >
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-full w-fit mx-auto">
              <AlertCircle size={28} />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-lg">Cancel Active Booking?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Are you sure you want to cancel your booking for <strong className="text-slate-800 dark:text-slate-200">{bookingToCancel.tour.title}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleCancelBooking}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition"
              >
                Yes, Cancel Tour
              </button>
              <button
                onClick={() => setBookingToCancel(null)}
                className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold rounded-xl transition"
              >
                Go Back
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
