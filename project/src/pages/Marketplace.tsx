import React, { useState, useEffect } from 'react';
import { ARTISAN_PRODUCTS } from '../data/marketplaceData';
import { ArtisanProduct } from '../types';
import { ShoppingBag, Star, ShieldCheck, MapPin, Search, Heart, CheckCircle2, Loader, Plus, Minus, Download, Printer, MessageSquare, Flag, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { downloadPaymentReceiptTxt, printPaymentReceiptPdf, PaymentRecord } from '../utils/paymentUtils';
import { GOA_TALUKAS } from '../data/goaTalukas';
import EnquiryModal from '../components/common/EnquiryModal';
import ReportModal from '../components/common/ReportModal';

interface ExtendedProduct extends ArtisanProduct {
  taluka?: string;
  womenLed?: boolean;
  verificationTier?: string;
}

const Marketplace: React.FC = () => {
  const { state: authState } = useAuth();
  const [products, setProducts] = useState<ExtendedProduct[]>(ARTISAN_PRODUCTS);
  const [approvedArtisans, setApprovedArtisans] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedTaluka, setSelectedTaluka] = useState<string>('All');
  const [womenLedOnly, setWomenLedOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [enquiryProduct, setEnquiryProduct] = useState<ExtendedProduct | null>(null);
  const [reportProduct, setReportProduct] = useState<ExtendedProduct | null>(null);
  const [cart, setCart] = useState<{ product: ArtisanProduct; quantity: number }[]>(() => {
    try {
      const saved = localStorage.getItem('goa_marketplace_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [activeStoryProduct, setActiveStoryProduct] = useState<ArtisanProduct | null>(null);

  // Checkout customer details & confirmation state
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<PaymentRecord | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('goa_marketplace_cart', JSON.stringify(cart));
    } catch { }
  }, [cart]);

  useEffect(() => {
    if (authState.profile) {
      setCustomerName(prev => prev || authState.profile.full_name || '');
      setCustomerEmail(prev => prev || authState.profile.email || '');
      setCustomerPhone(prev => prev || authState.profile.phone || '');
    } else if (authState.user?.email) {
      setCustomerEmail(prev => prev || authState.user.email);
    }
  }, [authState.profile, authState.user]);

  useEffect(() => {
    const fetchLiveProducts = async () => {
      try {
        const [res, vendorRes] = await Promise.all([
          fetch(`${API_BASE_URL}/marketplace/products`),
          fetch(`${API_BASE_URL}/vendors/listings?status=Active`)
        ]);
        if (vendorRes.ok) {
          const vRows = await vendorRes.json();
          if (Array.isArray(vRows)) {
            setApprovedArtisans(
              vRows.filter((v: any) => {
                const t = String(v.type || '').toLowerCase();
                return t.includes('artisan') || t.includes('handicraft') || t.includes('shg') || t.includes('potter') || t.includes('weaver');
              })
            );
          }
        }
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows.length > 0) {
            const mapped: ExtendedProduct[] = rows.map((p: any) => ({
              id: String(p.id),
              title: p.title,
              artisanName: p.artisan_name || p.artisanName || 'Local Goan Artisan',
              location: p.location || p.taluka || 'Goa',
              taluka: p.taluka || 'Goa',
              originVillage: p.origin_village || p.originVillage || p.taluka || 'Goa',
              price: Number(p.price || 500),
              rating: Number(p.rating || 4.8),
              reviewCount: Number(p.review_count || 18),
              category: p.category || 'Handicrafts',
              ecoCertified: Boolean(p.eco_certified ?? p.ecoCertified),
              womenLed: Boolean(p.women_led ?? p.womenLed),
              verificationTier: p.verification_tier || 'Platform Verified',
              stock: Number(p.stock || 10),
              image: p.image || 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&q=80&w=800',
              story: p.story || 'Authentic Goan craft made locally.'
            }));
            setProducts(mapped);
          }
        }
      } catch {
        // Fallback to ARTISAN_PRODUCTS
      }
    };
    fetchLiveProducts();
  }, []);

  const categories = ['All', 'Feni & Spirits', 'Cashews & Spices', 'Handicrafts', 'Kunbi Textiles', 'Sweets & Preserves'];

  const filteredProducts = products.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesTaluka =
      selectedTaluka === 'All' ||
      String(item.taluka || item.location || '').toLowerCase().includes(selectedTaluka.toLowerCase());
    const matchesWomen = !womenLedOnly || Boolean(item.womenLed) || item.story.toLowerCase().includes('women');
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.artisanName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.originVillage || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesTaluka && matchesWomen && matchesSearch;
  });

  const addToCart = (product: ArtisanProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { product, quantity: 1 }];
    });
    toast.success(`Added ${product.title} to your cart!`);
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const totalCartPrice = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handleRazorpayCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Your cart is empty.');
      return;
    }
    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim() || !shippingAddress.trim()) {
      toast.error('Please fill in your name, email, phone, and delivery address.');
      return;
    }

    setIsProcessingPayment(true);
    try {
      const token = localStorage.getItem('token');
      const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) authHeaders['Authorization'] = `Bearer ${token}`;

      const purchasedItems = cart.map((c) => ({
        id: c.product.id,
        title: c.product.title,
        price: c.product.price,
        quantity: c.quantity,
        artisanName: c.product.artisanName
      }));

      const checkoutRes = await fetch(`${API_BASE_URL}/marketplace/checkout`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          items: purchasedItems,
          customer: {
            name: customerName.trim(),
            email: customerEmail.trim(),
            phone: customerPhone.trim(),
            address: shippingAddress.trim()
          }
        })
      });

      const orderData = await checkoutRes.json();
      if (!checkoutRes.ok) {
        throw new Error(orderData.message || 'Unable to initialize payment');
      }

      if (typeof (window as any).Razorpay === 'undefined') {
        throw new Error('Razorpay checkout failed to load. Please refresh and try again.');
      }

      const isLiveOrderId = String(orderData.razorpayOrderId || '').startsWith('order_');
      const rzpOptions: any = {
        key: orderData.keyId || (import.meta as any).env?.VITE_RAZORPAY_KEY_ID || 'rzp_test_TDstsI3dZOt2yf',
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Sushegaad GOA Marketplace',
        description: `Authentic Goan Products (${cart.reduce((a, c) => a + c.quantity, 0)} item${cart.length > 1 ? 's' : ''})`,
        ...(isLiveOrderId ? { order_id: orderData.razorpayOrderId } : {}),
        handler: async (paymentRes: any) => {
          try {
            const verifyRes = await fetch(`${API_BASE_URL}/marketplace/verify`, {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({
                orderRef: orderData.orderRef,
                razorpayPaymentId: paymentRes.razorpay_payment_id,
                razorpayOrderId: paymentRes.razorpay_order_id || orderData.razorpayOrderId,
                razorpaySignature: paymentRes.razorpay_signature
              })
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.message || 'Payment verification failed');
            }
            const paidTotal = totalCartPrice;
            setCart([]);
            setIsCartOpen(false);
            setConfirmedOrder({
              payment_ref: orderData.orderRef,
              category: 'marketplace',
              title: purchasedItems.map(i => `${i.title} x${i.quantity}`).join(', '),
              customer_name: customerName.trim(),
              customer_email: customerEmail.trim(),
              customer_phone: customerPhone.trim(),
              details: { items: purchasedItems, address: shippingAddress.trim() },
              amount: paidTotal,
              currency: 'INR',
              razorpay_order_id: orderData.razorpayOrderId,
              razorpay_payment_id: paymentRes.razorpay_payment_id,
              status: 'Paid',
              created_at: new Date().toISOString()
            });
            toast.success('Payment successful! Order confirmed with local artisans.');
          } catch (verifyErr: any) {
            toast.error(verifyErr?.message || 'Payment verification failed');
          }
        },
        prefill: {
          name: customerName.trim(),
          email: customerEmail.trim(),
          contact: customerPhone.trim()
        },
        notes: {
          orderRef: orderData.orderRef,
          address: shippingAddress.trim()
        },
        theme: {
          color: '#d97706'
        },
        modal: {
          ondismiss: () => {
            setIsProcessingPayment(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(rzpOptions);
      rzp.on('payment.failed', (resp: any) => {
        toast.error(resp?.error?.description || 'Payment failed. Please try again.');
        setIsProcessingPayment(false);
      });
      rzp.open();
      setIsProcessingPayment(false);
    } catch (err: any) {
      toast.error(err?.message || 'Checkout failed');
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white p-8 md:p-12 mb-10 shadow-xl">
          <div className="relative z-10 max-w-2xl">
            <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold uppercase tracking-wider mb-4">
              Direct from Local Artisans & Farmers
            </span>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-4">
              Authentic Goan Marketplace
            </h1>
            <p className="text-amber-100 text-base md:text-lg mb-6">
              Support traditional Goan craftsman, weavers, distillers, and organic spice planters. 100% authentic local heritage shipped straight to your doorstep.
            </p>

            <div className="flex flex-wrap gap-4 items-center">
              <button
                onClick={() => setIsCartOpen(true)}
                className="flex items-center space-x-2 bg-white text-amber-900 font-bold px-6 py-3 rounded-2xl shadow-lg hover:bg-amber-50 transition"
              >
                <ShoppingBag className="w-5 h-5 text-amber-600" />
                <span>View Cart ({cart.reduce((a, c) => a + c.quantity, 0)})</span>
              </button>

              <div className="flex items-center space-x-2 text-xs text-amber-100 bg-black/20 backdrop-blur px-4 py-2 rounded-xl border border-white/10">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Eco-Certified & GI-Tagged Products</span>
              </div>
            </div>
          </div>

          <div className="absolute right-0 bottom-0 opacity-15 pointer-events-none transform translate-x-12 translate-y-12">
            <ShoppingBag className="w-96 h-96" />
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col gap-4 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Categories */}
            <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2.5 rounded-2xl text-sm font-semibold whitespace-nowrap transition-all ${selectedCategory === cat
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative min-w-[260px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search cashews, feni, village..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter crafts by Goan taluka"
              value={selectedTaluka}
              onChange={(e) => setSelectedTaluka(e.target.value)}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-white"
            >
              <option value="All">All 12 Talukas</option>
              {GOA_TALUKAS.map((t) => (
                <option key={t.name} value={t.name}>{t.name} ({t.district})</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setWomenLedOnly(!womenLedOnly)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition ${womenLedOnly
                ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-purple-400'
                }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Women-Led &amp; SHG Collectives Only</span>
            </button>

            {!authState.isAuthenticated && (
              <Link
                to="/vendor/register"
                className="ml-auto text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline"
              >
                Partner With Us (Artisan / SHG) →
              </Link>
            )}
          </div>
        </div>

        {/* Verified Local Artisans & SHG Collectives from Partner Onboarding */}
        {approvedArtisans.length > 0 && (
          <div className="mb-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Verified Goan Artisan Studios &amp; SHG Collectives
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Approved local weavers, potters, feni makers &amp; women-led SHGs — connect directly for workshops and bulk orders.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {approvedArtisans.map((art) => (
                <div key={art.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {art.verification_tier || 'Platform Verified'}
                      </span>
                      {Boolean(art.women_led) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                          Women-Led / SHG
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{art.title}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-amber-500" />
                      <span>{art.village || art.location}{art.taluka ? `, ${art.taluka}` : ''}</span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{art.description || art.type}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEnquiryProduct({
                        id: String(art.id),
                        title: art.title,
                        artisanName: art.owner_name || art.title,
                        location: art.location || 'Goa',
                        originVillage: art.village || art.taluka || 'Goa',
                        price: 0,
                        rating: Number(art.rating || 4.8),
                        reviewCount: 0,
                        category: 'Handicrafts',
                        ecoCertified: true,
                        stock: 10,
                        image: art.image_url || '',
                        story: art.description || ''
                      })
                    }
                    className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition"
                  >
                    Enquire Direct with Artisan
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="group bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                {/* Image & Badges */}
                <div className="relative h-56 overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={product.image}
                    alt={product.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                    <span className="px-3 py-1 bg-black/60 backdrop-blur text-white text-xs font-semibold rounded-xl">
                      {product.category}
                    </span>
                    {product.ecoCertified && (
                      <span className="flex items-center space-x-1 px-2.5 py-0.5 bg-emerald-500/90 text-white text-xs font-bold rounded-lg shadow-sm">
                        <ShieldCheck className="w-3 h-3" />
                        <span>{product.verificationTier || 'Platform Verified'}</span>
                      </span>
                    )}
                    {(product.womenLed || product.story.toLowerCase().includes('women')) && (
                      <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 bg-purple-600/90 text-white text-[11px] font-bold rounded-lg shadow-sm">
                        <Sparkles className="w-3 h-3" />
                        <span>Women-Led / SHG</span>
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => setActiveStoryProduct(product)}
                    className="absolute bottom-3 right-3 bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow backdrop-blur hover:bg-amber-600 hover:text-white transition"
                  >
                    Read Artisan Story
                  </button>
                </div>

                {/* Content */}
                <div className="p-5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    <span className="flex items-center space-x-1 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-amber-500" />
                      <span>{product.originVillage}, {product.location}</span>
                    </span>
                    <span className="flex items-center space-x-1 text-amber-500 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500" />
                      <span>{product.rating} ({product.reviewCount})</span>
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white line-clamp-1 mb-1">
                    {product.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 line-clamp-2">
                    Crafted by <strong className="text-slate-800 dark:text-slate-200">{product.artisanName}</strong>. {product.story}
                  </p>
                </div>
              </div>

              {/* Price & Action */}
              <div className="p-5 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-2 mt-auto">
                <div>
                  <span className="text-xs text-slate-400 block font-medium">Direct Price</span>
                  <span className="text-xl font-black text-slate-900 dark:text-white">
                    ₹{product.price.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Send bulk/custom enquiry to ${product.artisanName}`}
                    onClick={() => setEnquiryProduct(product)}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-500 hover:text-amber-600 transition"
                    title="Enquire / Custom Bulk Order"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Report ${product.title}`}
                    onClick={() => setReportProduct(product)}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 transition"
                    title="Report misleading listing"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => addToCart(product)}
                    className="flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold px-3.5 py-2.5 rounded-2xl shadow-md transition"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span className="text-xs sm:text-sm">Add</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Cart Drawer */}
        {isCartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full p-6 flex flex-col justify-between shadow-2xl overflow-y-auto">
              <div>
                <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center space-x-2">
                    <ShoppingBag className="w-6 h-6 text-amber-600" />
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">Your Goan Cart</h2>
                  </div>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="py-4 space-y-3 max-h-[34vh] overflow-y-auto">
                  {cart.length === 0 ? (
                    <p className="text-center text-slate-400 py-10">Your cart is currently empty.</p>
                  ) : (
                    cart.map((item) => (
                      <div
                        key={item.product.id}
                        className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <img
                            src={item.product.image}
                            alt={item.product.title}
                            className="w-12 h-12 object-cover rounded-xl shrink-0"
                          />
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                              {item.product.title}
                            </h4>
                            <span className="text-xs text-amber-600 font-semibold">
                              ₹{item.product.price} × {item.quantity} = ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, -1)}
                            className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold w-4 text-center text-slate-900 dark:text-white">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, 1)}
                            className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            className="text-xs text-rose-500 font-bold hover:underline px-1.5"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {cart.length > 0 && (
                <form onSubmit={handleRazorpayCheckout} className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Delivery Details
                    </h3>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full Name *"
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="Email *"
                        className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Phone *"
                        className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Full Delivery Address & Pincode *"
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div className="flex justify-between items-center pt-1">
                    <span className="text-slate-500 text-sm font-medium">Total Payable</span>
                    <span className="text-2xl font-black text-slate-900 dark:text-white">
                      ₹{totalCartPrice.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={isProcessingPayment}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-bold py-3.5 rounded-2xl shadow-lg transition flex items-center justify-center gap-2"
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" /> Initializing Razorpay...
                      </>
                    ) : (
                      'Pay with Razorpay (UPI / Card / NetBanking)'
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Order Confirmation Modal */}
        {confirmedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emerald-200 dark:border-emerald-900/50 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">
                Order Confirmed!
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                Your Razorpay payment was verified and local Goan artisans have been notified.
              </p>
              <div className="bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-4 text-left text-xs space-y-1.5 mb-4 border border-slate-200/70 dark:border-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Reference</span>
                  <strong className="text-slate-900 dark:text-white">{confirmedOrder.payment_ref}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Razorpay Payment ID</span>
                  <strong className="text-slate-900 dark:text-white">{confirmedOrder.razorpay_payment_id}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <strong className="text-emerald-600">₹{Number(confirmedOrder.amount).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                <button
                  onClick={() => downloadPaymentReceiptTxt(confirmedOrder)}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 transition"
                >
                  <Download className="w-3.5 h-3.5" /> Receipt (.txt)
                </button>
                <button
                  onClick={() => printPaymentReceiptPdf(confirmedOrder)}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition"
                >
                  <Printer className="w-3.5 h-3.5" /> Save PDF Receipt
                </button>
              </div>
              <div className="flex gap-2">
                <Link
                  to="/payments"
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  View Payment History
                </Link>
                <button
                  onClick={() => setConfirmedOrder(null)}
                  className="flex-1 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs py-2.5 rounded-xl transition"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Artisan Story Modal */}
        {activeStoryProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative">
              <button
                onClick={() => setActiveStoryProduct(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white font-bold"
              >
                ✕
              </button>
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-3 bg-amber-100 dark:bg-amber-950/60 rounded-2xl text-amber-600">
                  <Heart className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {activeStoryProduct.artisanName}
                  </h3>
                  <p className="text-xs text-amber-600 font-semibold">
                    {activeStoryProduct.originVillage}, {activeStoryProduct.location}
                  </p>
                </div>
              </div>
              <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-6">
                {activeStoryProduct.story}
              </p>
              <button
                onClick={() => setActiveStoryProduct(null)}
                className="w-full bg-amber-600 text-white font-bold py-3 rounded-2xl"
              >
                Close Story
              </button>
            </div>
          </div>
        )}

        {enquiryProduct && (
          <EnquiryModal
            isOpen={Boolean(enquiryProduct)}
            onClose={() => setEnquiryProduct(null)}
            targetType="product"
            targetId={enquiryProduct.id}
            targetName={`${enquiryProduct.title} (${enquiryProduct.artisanName})`}
          />
        )}

        {reportProduct && (
          <ReportModal
            isOpen={Boolean(reportProduct)}
            onClose={() => setReportProduct(null)}
            targetType="product"
            targetId={reportProduct.id}
            targetName={reportProduct.title}
          />
        )}

      </div>
    </div>
  );
};

export default Marketplace;
