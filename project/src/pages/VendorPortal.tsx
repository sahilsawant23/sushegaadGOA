import React, { useState, useEffect } from 'react';
import { VendorListing } from '../types';
import {
  Store, DollarSign, Calendar, TrendingUp, Clock, ToggleLeft, ToggleRight,
  Plus, X, Power, Utensils, Menu, CheckCircle, Compass, ShieldAlert, User,
  MessageSquare, Edit3, Package, Upload
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { API_BASE_URL } from '../config';
import { GOA_TALUKAS } from '../data/goaTalukas';

const VendorPortal: React.FC = () => {
  const { state, signOut } = useAuth();
  const navigate = useNavigate();

  const [listings, setListings] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [sellerOrders, setSellerOrders] = useState<any[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [totalRevenue, setTotalRevenue] = useState<number>(0);
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'listings' | 'enquiries' | 'products' | 'bookings' | 'payouts'>('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<any | null>(null);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<string>('Beach Shack');
  const [newLocation, setNewLocation] = useState('');
  const [newTaluka, setNewTaluka] = useState('Bardez');
  const [newPriceRange, setNewPriceRange] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newLicense, setNewLicense] = useState('');
  const [newCapacity, setNewCapacity] = useState('40 Tables & Sunbeds');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [newProduct, setNewProduct] = useState({
    title: '',
    artisanName: '',
    taluka: 'Bardez',
    originVillage: '',
    category: 'Handicrafts',
    price: '750',
    stock: '20',
    story: '',
    womenLed: false,
    image: ''
  });

  const fetchRealtimeSummary = async (silent = false) => {
    if (!silent) setLoadingData(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const [res, sellerOrdersRes] = await Promise.all([
        fetch(`${API_BASE_URL}/vendors/dashboard-summary`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/marketplace/seller-orders`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      if (sellerOrdersRes.ok) {
        const soData = await sellerOrdersRes.json();
        setSellerOrders(Array.isArray(soData) ? soData : []);
      }
      if (res.ok) {
        const data = await res.json();
        const serverListings = (Array.isArray(data.listings) ? data.listings : [])
          .filter((v: any) => !String(v.type || '').toLowerCase().includes('rental'))
          .map((v: any) => ({
            id: String(v.id),
            title: v.title,
            type: v.type,
            location: v.location,
            taluka: v.taluka || '',
            description: v.description || '',
            priceRange: v.price_range || v.priceRange || '',
            imageUrl: v.image_url || v.imageUrl || '',
            capacityOrInventory: v.capacity_inventory || v.capacityOrInventory || '',
            activeBookings: Number(v.active_bookings || v.activeBookings || 0),
            revenueThisMonth: Number(v.revenue_this_month || v.revenueThisMonth || 0),
            rating: Number(v.rating || 5.0),
            status: (v.status || 'Pending Review') as VendorListing['status'],
            verificationTier: v.verification_tier || 'Pending Verification',
            rejectionReason: v.rejection_reason || ''
          }));
        setListings(serverListings);
        setProducts(Array.isArray(data.products) ? data.products : []);
        setEnquiries(Array.isArray(data.enquiries) ? data.enquiries : []);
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
    state.profile?.full_name || 'Local Business Partner';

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

  const handlePhotoUpload = async (file: File, target: 'listing' | 'edit' | 'product') => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Upload failed');
      if (target === 'listing') setNewImageUrl(data.url);
      else if (target === 'edit' && editingListing) setEditingListing({ ...editingListing, imageUrl: data.url });
      else setNewProduct((p) => ({ ...p, image: data.url }));
      toast.success('Photo uploaded!');
    } catch (err: any) {
      toast.error(err.message || 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newLocation.trim()) {
      toast.error('Please enter business name and location');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/vendors/listings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: newTitle.trim(),
          type: newType,
          location: newLocation.trim(),
          taluka: newTaluka,
          priceRange: newPriceRange.trim() || undefined,
          description: newDescription.trim() || undefined,
          imageUrl: newImageUrl || undefined,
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
        setNewPriceRange('');
        setNewDescription('');
        setNewImageUrl('');
        setIsAddModalOpen(false);
        fetchRealtimeSummary(true);
      } else {
        toast.error('Failed to submit listing');
      }
    } catch {
      toast.error('Network error submitting listing');
    }
  };

  const handleSaveEditListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;
    const isResubmit = editingListing.status === 'Rejected';
    try {
      const token = localStorage.getItem('token');
      const endpoint = isResubmit
        ? `${API_BASE_URL}/vendors/listings/${editingListing.id}/resubmit`
        : `${API_BASE_URL}/vendors/listings/${editingListing.id}`;
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: editingListing.title,
          location: editingListing.location,
          taluka: editingListing.taluka,
          priceRange: editingListing.priceRange,
          description: editingListing.description,
          capacityOrInventory: editingListing.capacityOrInventory,
          imageUrl: editingListing.imageUrl
        })
      });
      if (res.ok) {
        toast.success(
          isResubmit
            ? 'Fixes saved & resubmitted for Administrator review!'
            : 'Updated listing details!'
        );
        setEditingListing(null);
        fetchRealtimeSummary(true);
      } else {
        const d = await res.json();
        toast.error(d.message || 'Failed to save changes');
      }
    } catch {
      toast.error('Network error updating listing');
    }
  };

  const handleEnquiryStatus = async (enquiryId: number, status: string) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/enquiries/${enquiryId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        toast.success(`Enquiry marked ${status}`);
        setEnquiries((prev) => prev.map((e) => (e.id === enquiryId ? { ...e, status } : e)));
      }
    } catch {
      toast.error('Failed to update enquiry');
    }
  };

  const handleSellerOrderStatus = async (orderRef: string, fulfillmentStatus: string) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/marketplace/seller-orders/${encodeURIComponent(orderRef)}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ fulfillmentStatus })
      });
      if (res.ok) {
        toast.success(`Order ${orderRef} marked ${fulfillmentStatus}`);
        setSellerOrders((prev) =>
          prev.map((o) => (o.order_ref === orderRef ? { ...o, fulfillment_status: fulfillmentStatus } : o))
        );
      } else {
        toast.error('Failed to update order status');
      }
    } catch {
      toast.error('Network error updating order status');
    }
  };

  const handleSaveProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/marketplace/products/${encodeURIComponent(editingProduct.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: editingProduct.title,
          price: Number(editingProduct.price),
          stock: Number(editingProduct.stock),
          story: editingProduct.story,
          taluka: editingProduct.taluka,
          originVillage: editingProduct.origin_village
        })
      });
      if (res.ok) {
        toast.success('Product updated');
        setEditingProduct(null);
        fetchRealtimeSummary(true);
      } else {
        toast.error('Failed to update product');
      }
    } catch {
      toast.error('Network error updating product');
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.title.trim() || !newProduct.price) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/marketplace/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          ...newProduct,
          artisanName: newProduct.artisanName.trim() || state.profile?.full_name || 'Goan Artisan',
          price: Number(newProduct.price),
          stock: Number(newProduct.stock) || 10
        })
      });
      if (res.ok) {
        toast.success('Craft / food product submitted for Admin approval!');
        setIsProductModalOpen(false);
        setNewProduct({
          title: '', artisanName: '', taluka: 'Bardez', originVillage: '',
          category: 'Handicrafts', price: '750', stock: '20', story: '', womenLed: false, image: ''
        });
        fetchRealtimeSummary(true);
      } else {
        toast.error('Could not submit product');
      }
    } catch {
      toast.error('Network error submitting product');
    }
  };

  const activeCount = listings.filter((l) => l.status === 'Active').length;
  const pendingCount = listings.filter((l) => l.status === 'Pending Review').length;
  const isPendingVerification = listings.length > 0 && activeCount === 0;

  const listingTypesText = listings.map((l) => String(l.type || '').toLowerCase()).join(' | ');
  const hasArtisan = listingTypesText.includes('artisan') || listingTypesText.includes('handicraft') || products.length > 0;
  const hasDiningOrShack =
    listings.length === 0 ||
    listingTypesText.includes('shack') ||
    listingTypesText.includes('restaurant') ||
    listingTypesText.includes('dining') ||
    listingTypesText.includes('club') ||
    orders.length > 0;
  const hasHomestay = listingTypesText.includes('homestay');
  const hasExperienceOrFarm = listingTypesText.includes('farm') || listingTypesText.includes('experience') || listingTypesText.includes('water');

  const listingTabLabel = hasHomestay && !hasDiningOrShack
    ? 'My Homestays'
    : hasArtisan && !hasDiningOrShack
      ? 'Artisan Studio Profile'
      : hasExperienceOrFarm && !hasDiningOrShack
        ? 'My Experiences'
        : 'Business Listings';

  if (state.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 text-slate-600 dark:text-slate-300 font-medium">
        Loading Local Business Dashboard...
      </div>
    );
  }

  if (!state.profile || state.profile.role !== 'vendor') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6 text-center">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg max-w-md w-full border border-slate-200 dark:border-slate-700 space-y-4">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Local Business Partner Access Only</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">Please sign in with a valid Local Business Partner account.</p>
          <button onClick={() => navigate('/login')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl transition">
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const menuItems = [
    { id: 'overview' as const, icon: Clock, label: 'Overview' },
    { id: 'listings' as const, icon: Store, label: listingTabLabel },
    { id: 'enquiries' as const, icon: MessageSquare, label: 'Customer Enquiries' },
    ...(hasArtisan ? [{ id: 'products' as const, icon: Package, label: 'Products & Orders' }] : []),
    ...(hasDiningOrShack ? [{ id: 'bookings' as const, icon: Utensils, label: 'Dining Reservations' }] : []),
    ...(hasDiningOrShack ? [{ id: 'payouts' as const, icon: DollarSign, label: 'Revenue Summary' }] : [])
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
        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 ${isSelected
          ? 'bg-orange-600 text-white shadow-sm'
          : 'text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 hover:border-orange-400 hover:text-orange-700 dark:hover:text-orange-300'
          }`}
      >
        <Icon size={16} className={isSelected ? 'text-white' : 'text-orange-500 dark:text-orange-400'} />
        <span>{label}</span>
        {id === 'listings' && (
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300'}`}>
            {listings.length}
          </span>
        )}
        {id === 'bookings' && totalOrders > 0 && (
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'}`}>
            {totalOrders}
          </span>
        )}
        {id === 'enquiries' && enquiries.length > 0 && (
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'}`}>
            {enquiries.length}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* Warm Konkan Terracotta Studio Header */}
        <header className="rounded-2xl bg-gradient-to-r from-orange-700 via-amber-700 to-rose-700 text-white p-5 sm:p-6 shadow-md border border-orange-500/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="h-12 w-12 rounded-2xl bg-white/20 border border-white/50 text-white flex items-center justify-center shrink-0">
                <Store size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-extrabold text-white text-lg sm:text-xl truncate" title={partnerDisplayName}>
                    {partnerDisplayName}
                  </h1>
                  <span className="text-[11px] bg-white/20 text-amber-50 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    Local Business Partner
                  </span>
                </div>
                <p className="text-xs text-amber-100 mt-1">
                  Studio Section: <span className="font-bold text-white">{activeMenuLabel}</span> • Manage listings, tourist enquiries, and Goan offerings
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/discover"
                className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white border border-white/25 transition"
              >
                <Compass size={15} />
                <span>Discover Local Goa</span>
              </Link>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-white text-orange-700 hover:bg-orange-50 text-xs font-bold px-4 py-2 rounded-xl transition shadow-sm"
              >
                <Plus size={15} />
                <span>Add Business Listing</span>
              </button>
              <button
                onClick={() => { signOut(); navigate('/login'); }}
                className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-rose-950/35 hover:bg-rose-950/55 text-rose-100 border border-rose-300/30 text-xs font-bold transition"
              >
                <Power size={15} />
                <span>Sign Out</span>
              </button>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="lg:hidden p-2 rounded-xl bg-white/15 text-white hover:bg-white/25 transition"
                aria-label="Toggle business menu"
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden bg-white dark:bg-slate-800 rounded-2xl border border-stone-200 dark:border-slate-700 overflow-hidden shadow-md p-3 flex flex-wrap gap-2"
            >
              {menuItems.map((item) => (
                <SidebarItem key={item.id} id={item.id} icon={item.icon} label={item.label} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Horizontal Studio Mode Bar */}
        <nav className="hidden lg:flex flex-wrap items-center gap-2.5 bg-white/90 dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 p-3 shadow-sm">
          {menuItems.map((item) => (
            <SidebarItem key={item.id} id={item.id} icon={item.icon} label={item.label} />
          ))}
        </nav>

        {/* Main Full-Width Studio Content */}
        <div className="w-full space-y-6">
          {isPendingVerification && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
              <span>
                <strong>Application Awaiting Administrator Approval:</strong> Your business submission is currently under review. Public availability toggling and Marketplace publishing unlock once an Administrator approves your profile.
              </span>
            </div>
          )}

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
                <div className="relative overflow-hidden rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-orange-700 via-amber-600 to-rose-600 text-white shadow-md border border-orange-500/20">
                  <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 opacity-15 pointer-events-none">
                    <Utensils size={200} />
                  </div>
                  <div className="relative z-10 flex flex-col justify-between space-y-4">
                    <div>
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/15 text-amber-50 px-3 py-1 rounded-full mb-3">
                        Local Business Partner Studio
                      </span>
                      <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight text-white">
                          Hello, {partnerDisplayName}!
                        </h2>
                        <p className="text-blue-50 text-sm mt-2 max-w-2xl leading-relaxed">
                          Manage your local Goan business profile, track Admin verification status, and respond directly to tourist enquiries.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <button
                          onClick={() => setIsAddModalOpen(true)}
                          className="px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 text-xs sm:text-sm font-bold rounded-xl transition shadow-sm"
                        >
                          + Add Business Listing
                        </button>
                        <button
                          onClick={() => setActiveTab('listings')}
                          className="px-5 py-2.5 bg-blue-900/35 hover:bg-blue-900/55 text-white text-xs sm:text-sm font-bold rounded-xl transition border border-white/30"
                        >
                          {listingTabLabel} ({activeCount} Live / {pendingCount} Pending)
                        </button>
                        {hasDiningOrShack && (
                          <button
                            onClick={() => setActiveTab('bookings')}
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition shadow-sm"
                          >
                            Dining Reservations ({totalOrders})
                          </button>
                        )}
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
                        Submitted Applications &amp; Verification Status
                      </h3>
                      <button
                        onClick={() => setActiveTab('listings')}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Manage All →
                      </button>
                    </div>
                    {loadingData ? (
                      <p className="text-sm text-slate-500 py-4 text-center">Loading live listings...</p>
                    ) : listings.length === 0 ? (
                      <p className="text-sm text-slate-500 py-6 text-center">No business listings submitted yet. Click &ldquo;+ Add Shack / Restaurant&rdquo; or use Partner Onboarding to submit one.</p>
                    ) : (
                      <div className="space-y-3">
                        {listings.slice(0, 5).map((item) => {
                          const tLower = String(item.type || '').toLowerCase();
                          const liveUrl = tLower.includes('homestay')
                            ? '/homestays'
                            : tLower.includes('artisan')
                              ? '/marketplace'
                              : tLower.includes('farm') || tLower.includes('experience') || tLower.includes('water')
                                ? '/experiences'
                                : tLower.includes('shack') || tLower.includes('restaurant') || tLower.includes('dining')
                                  ? '/culinary-experiences'
                                  : '/discover';
                          return (
                            <div
                              key={item.id}
                              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                                    {item.type} • {item.taluka || item.location}
                                  </span>
                                  <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-0.5">{item.title}</h4>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${item.status === 'Active'
                                        ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                        : item.status === 'Rejected'
                                          ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                          : 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                      }`}
                                  >
                                    {item.status === 'Active'
                                      ? `Verified & Live (${item.verificationTier || 'Platform Verified'})`
                                      : item.status === 'Rejected'
                                        ? 'Rejected by Admin'
                                        : 'Application Submitted — Awaiting Admin Approval'}
                                  </span>
                                  {item.status === 'Active' && (
                                    <Link
                                      to={liveUrl}
                                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                                    >
                                      View Live →
                                    </Link>
                                  )}
                                </div>
                              </div>
                              {item.status === 'Rejected' && (
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <p className="text-xs text-rose-600 dark:text-rose-400">
                                    <strong>Rejection Review Note:</strong> {item.rejectionReason || 'Please review your listing details and resubmit.'}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setEditingListing({ ...item })}
                                    className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition"
                                  >
                                    Fix &amp; Resubmit for Review
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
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
                                ? 'Accepted & Live on website — tourists can view and contact right now.'
                                : item.status === 'Pending Review'
                                  ? 'Submitted — Waiting for Administrator approval before showing on the website.'
                                  : item.status === 'Rejected'
                                    ? `Rejected: ${item.rejectionReason || 'Needs corrections before approval.'}`
                                    : 'Temporarily paused from public listings.'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`text-xs font-bold px-3 py-1 rounded-full ${item.status === 'Active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : item.status === 'Rejected'
                                ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                : item.status === 'Pending Review'
                                  ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                          >
                            {item.status === 'Pending Review'
                              ? 'Pending Admin Approval'
                              : item.status === 'Active'
                              ? 'Accepted & Live'
                              : item.status === 'Rejected'
                              ? 'Rejected'
                              : item.status}
                          </span>

                          {item.status === 'Rejected' ? (
                            <button
                              type="button"
                              onClick={() => setEditingListing({ ...item })}
                              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
                            >
                              Fix &amp; Resubmit
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingListing({ ...item })}
                              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600"
                              title="Edit listing details & photo"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}

                          {(item.status === 'Active' || item.status === 'Seasonal Pause') && (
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

              {activeTab === 'enquiries' && (
                <motion.div
                  key="enquiries"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  {enquiries.length === 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 border border-slate-200 dark:border-slate-700 text-center">
                      <MessageSquare className="w-12 h-12 text-blue-500 mx-auto mb-3" />
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No Customer Enquiries Yet</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                        Direct messages from tourists interested in your venue, homestay, or artisan products appear here immediately.
                      </p>
                    </div>
                  ) : (
                    enquiries.map((enq) => (
                      <div key={enq.id} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase">{enq.target_name}</span>
                            <h4 className="font-bold text-slate-900 dark:text-white text-base">{enq.customer_name} • {enq.guests || 1} Guests</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {enq.customer_email} {enq.customer_phone ? `• ${enq.customer_phone}` : ''} {enq.preferred_date ? `• Date: ${enq.preferred_date}` : ''}
                            </p>
                          </div>
                          <select
                            aria-label={`Update enquiry ${enq.id} status`}
                            value={enq.status}
                            onChange={(e) => handleEnquiryStatus(enq.id, e.target.value)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          >
                            <option value="New">New</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Closed">Closed</option>
                          </select>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl">{enq.message}</p>
                      </div>
                    ))
                  )}
                </motion.div>
              )}

              {activeTab === 'products' && (
                <motion.div
                  key="products"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-600 dark:text-slate-300">List authentic handicrafts, spices, cashews, or baked goods directly on the Goan Marketplace.</p>
                    <button
                      type="button"
                      disabled={isPendingVerification}
                      onClick={() => setIsProductModalOpen(true)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shrink-0"
                    >
                      {isPendingVerification ? 'Verification Required' : '+ Add Craft / Food Product'}
                    </button>
                  </div>
                  {products.length === 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 border border-slate-200 dark:border-slate-700 text-center text-sm text-slate-500">
                      No marketplace products submitted under your account yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {products.map((p) => (
                        <div key={p.id} className="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                          <img src={p.image} alt={p.title} className="h-16 w-16 rounded-xl object-cover shrink-0" />
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{p.title}</h4>
                            <p className="text-xs text-slate-500">₹{Number(p.price).toLocaleString('en-IN')} • {p.taluka} • Stock: {p.stock}</p>
                            <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${p.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              {p.status}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingProduct(p)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold hover:bg-amber-50 dark:hover:bg-amber-950/40 shrink-0"
                          >
                            Edit
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Seller Orders & Settlement Disclosure */}
                  <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                          Artisan Marketplace Orders ({sellerOrders.length})
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Track customer craft orders and update fulfillment stage. Automated split payouts are not yet enabled; settlements are reconciled via bank/UPI after delivery.
                        </p>
                      </div>
                    </div>
                    {sellerOrders.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No customer orders for your products yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {sellerOrders.map((so) => (
                          <div key={so.order_ref} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">{so.order_ref}</span>
                                <h4 className="font-bold text-sm text-slate-900 dark:text-white">{so.customer_name}</h4>
                                <p className="text-xs text-slate-500">{so.shipping_address}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                                  ₹{Number(so.seller_subtotal || 0).toLocaleString('en-IN')}
                                </span>
                                <select
                                  aria-label={`Fulfillment status for ${so.order_ref}`}
                                  value={so.fulfillment_status || 'Confirmed'}
                                  onChange={(e) => handleSellerOrderStatus(so.order_ref, e.target.value)}
                                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                                >
                                  <option value="Confirmed">Confirmed</option>
                                  <option value="Processing">Processing</option>
                                  <option value="Shipped">Shipped</option>
                                  <option value="Delivered">Delivered</option>
                                </select>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500">{so.settlement_note}</p>
                          </div>
                        ))}
                      </div>
                    )}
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
                    Local Business Revenue Summary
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
                Submit Local Business Listing
              </h3>

              <form onSubmit={handleAddListing} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Business Name / Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chorao Heritage Homestay / Brittos Shack"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Business Category *</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Beach Shack">Beach Shack</option>
                    <option value="Restaurant & Dining">Local Eatery / Bakery / Restaurant</option>
                    <option value="Goan Homestay">Goan Homestay</option>
                    <option value="Goan Artisan & Handicrafts">Goan Artisan / SHG</option>
                    <option value="Agro & Spice Farm Experience">Farm &amp; Village Host</option>
                    <option value="Water Sports Operator">Water Sports Operator</option>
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Taluka</label>
                    <select
                      value={newTaluka}
                      onChange={(e) => setNewTaluka(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                    >
                      {GOA_TALUKAS.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Price Range</label>
                    <input
                      type="text"
                      placeholder="₹300 - ₹800"
                      value={newPriceRange}
                      onChange={(e) => setNewPriceRange(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Description &amp; Local Highlights</label>
                  <textarea
                    rows={2}
                    placeholder="Fresh fish curry, local recipes, village hospitality..."
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    <Upload className="w-3.5 h-3.5 text-blue-500" />
                    <span>{uploadingPhoto ? 'Uploading...' : (newImageUrl ? 'Photo Attached' : 'Upload Venue Photo')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePhotoUpload(f, 'listing');
                      }}
                    />
                  </label>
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

        {/* Edit Existing Listing Modal */}
        {editingListing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-slate-200 dark:border-slate-700">
              <button onClick={() => setEditingListing(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-lg font-extrabold mb-4">Edit Business Profile</h3>
              <form onSubmit={handleSaveEditListing} className="space-y-3">
                <input
                  type="text"
                  required
                  value={editingListing.title}
                  onChange={(e) => setEditingListing({ ...editingListing, title: e.target.value })}
                  placeholder="Business Name"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <input
                  type="text"
                  required
                  value={editingListing.location}
                  onChange={(e) => setEditingListing({ ...editingListing, location: e.target.value })}
                  placeholder="Location"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <input
                  type="text"
                  value={editingListing.priceRange || ''}
                  onChange={(e) => setEditingListing({ ...editingListing, priceRange: e.target.value })}
                  placeholder="Price range (e.g. ₹400 - ₹900)"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <textarea
                  rows={2}
                  value={editingListing.description || ''}
                  onChange={(e) => setEditingListing({ ...editingListing, description: e.target.value })}
                  placeholder="Short description..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  <Upload className="w-3.5 h-3.5 text-blue-500" />
                  <span>{editingListing.imageUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePhotoUpload(f, 'edit');
                    }}
                  />
                </label>
                <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-sm">
                  {editingListing.status === 'Rejected' ? 'Save Fixes & Resubmit for Admin Review' : 'Save Changes'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Add Artisan / Craft Product Modal */}
        {isProductModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-slate-200 dark:border-slate-700">
              <button onClick={() => setIsProductModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-lg font-extrabold mb-4">List Local Goan Craft or Food</h3>
              <form onSubmit={handleAddProduct} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Product Name (e.g. Handmade Kunbi Cushion)"
                  value={newProduct.title}
                  onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newProduct.taluka}
                    onChange={(e) => setNewProduct({ ...newProduct, taluka: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    {GOA_TALUKAS.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
                  </select>
                  <input
                    type="text"
                    placeholder="Origin Village"
                    value={newProduct.originVillage}
                    onChange={(e) => setNewProduct({ ...newProduct, originVillage: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    placeholder="Price (INR)"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Stock Qty"
                    value={newProduct.stock}
                    onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Craft story & materials..."
                  value={newProduct.story}
                  onChange={(e) => setNewProduct({ ...newProduct, story: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={newProduct.womenLed}
                    onChange={(e) => setNewProduct({ ...newProduct, womenLed: e.target.checked })}
                  />
                  <span>Made by Women Artisan / SHG Collective</span>
                </label>
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  <Upload className="w-3.5 h-3.5 text-amber-500" />
                  <span>{newProduct.image ? 'Product Photo Ready' : 'Upload Product Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePhotoUpload(f, 'product');
                    }}
                  />
                </label>
                <button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl text-sm">
                  Submit Craft to Marketplace
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Edit Artisan Product Modal */}
        {editingProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-slate-200 dark:border-slate-700">
              <button onClick={() => setEditingProduct(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-lg font-extrabold mb-4">Edit Product: {editingProduct.title}</h3>
              <form onSubmit={handleSaveProductEdit} className="space-y-3">
                <input
                  type="text"
                  required
                  value={editingProduct.title || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={editingProduct.price || 0}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.stock || 0}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  value={editingProduct.story || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, story: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl text-sm">
                  Save Product Changes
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
