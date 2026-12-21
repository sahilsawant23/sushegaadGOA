import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard, Download, Printer, Search, CheckCircle2, Clock, Receipt, ArrowLeft, ShoppingBag, Compass, Utensils, Bike, MapPin
} from 'lucide-react';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import {
  PaymentRecord,
  PAYMENT_CATEGORY_META,
  getCategoryLabel,
  downloadPaymentReceiptTxt,
  printPaymentReceiptPdf
} from '../utils/paymentUtils';

const SECTION_TABS = [
  { id: 'all', label: 'All Payments', icon: CreditCard },
  { id: 'marketplace', label: 'Authentic Goan Marketplace', icon: ShoppingBag },
  { id: 'bundle', label: 'Vacation Bundle Builder', icon: Compass },
  { id: 'culinary', label: 'Culinary & Home Dining', icon: Utensils },
  { id: 'tour', label: 'Tours & Experiences', icon: MapPin },
  { id: 'rental', label: 'Scooter & Car Rentals', icon: Bike },
];

const Payments: React.FC = () => {
  const { state: authState } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchMyPayments = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/payments/my`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setPayments(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to fetch payments:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMyPayments();
  }, [authState.isAuthenticated]);

  if (!authState.isAuthenticated && !localStorage.getItem('token')) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 max-w-md w-full text-center shadow-lg">
          <CreditCard className="w-12 h-12 text-blue-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Sign In to View Payments</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
            Log in to see all your Razorpay receipts and order history across Marketplace, Bundles, Culinary Dining, Tours, and Rentals.
          </p>
          <Link
            to="/login"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-xl transition"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const filteredPayments = payments.filter((p) => {
    const matchesSection = activeSection === 'all' || p.category === activeSection;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      (p.title || '').toLowerCase().includes(q) ||
      (p.payment_ref || '').toLowerCase().includes(q) ||
      (p.razorpay_payment_id || '').toLowerCase().includes(q);
    return matchesSection && matchesSearch;
  });

  const totalSpent = payments
    .filter((p) => p.status.toLowerCase() === 'paid' || p.status.toLowerCase() === 'confirmed')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-10 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline mb-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Profile
            </Link>
            <h1 className="text-3xl font-black text-gray-900 dark:text-white">My Payments &amp; Receipts</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Complete Razorpay transaction history and downloadable receipts across all Sushegaad GOA services.
            </p>
          </div>

          <div className="flex gap-4">
            <div className="bg-white dark:bg-gray-800 px-5 py-3 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Total Paid</div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                ₹{totalSpent.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 px-5 py-3 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Transactions</div>
              <div className="text-xl font-black text-gray-900 dark:text-white">{payments.length}</div>
            </div>
          </div>
        </div>

        {/* Section Tabs & Search */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-200 dark:border-gray-700 mb-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const count = tab.id === 'all' ? payments.length : payments.filter((p) => p.category === tab.id).length;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSection(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                    activeSection === tab.id
                      ? 'bg-blue-600 text-white shadow'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeSection === tab.id ? 'bg-white/20 text-white' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item name, receipt reference (MKT-..., BND-..., CUL-...), or Razorpay payment ID..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Payment Records */}
        {loading ? (
          <div className="py-16 text-center text-gray-500 dark:text-gray-400">Loading your payments...</div>
        ) : filteredPayments.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-12 text-center shadow-sm border border-gray-200 dark:border-gray-700">
            <Receipt className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">No Payments Found</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Completed purchases from Marketplace, Bundle Builder, Culinary Dining, Tours, and Rentals will appear here with downloadable receipts.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/marketplace" className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl">Visit Marketplace</Link>
              <Link to="/bundle-builder" className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl">Build a Bundle</Link>
              <Link to="/culinary-experiences" className="px-4 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl">Culinary Dining</Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPayments.map((payment) => {
              const meta = PAYMENT_CATEGORY_META[payment.category] || PAYMENT_CATEGORY_META.other;
              const isPaid = ['paid', 'confirmed'].includes((payment.status || '').toLowerCase());
              const details = payment.details || {};
              return (
                <div
                  key={payment.payment_ref}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${meta.badgeClass}`}>
                        {getCategoryLabel(payment.category)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        }`}
                      >
                        {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                        {payment.status}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(payment.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">{payment.title}</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-gray-600 dark:text-gray-300 pt-1">
                      <div>
                        <span className="text-gray-400 block">Receipt Ref</span>
                        <span className="font-mono font-bold">{payment.payment_ref}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block">Razorpay Payment ID</span>
                        <span className="font-mono font-bold">{payment.razorpay_payment_id || 'Pending'}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block">Razorpay Order ID</span>
                        <span className="font-mono font-bold">{payment.razorpay_order_id || 'N/A'}</span>
                      </div>
                    </div>

                    {(details.address || details.startDate || details.timeSlot || details.hub || details.notes) && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/60 p-3 rounded-xl mt-2 space-y-1">
                        {details.startDate && <div><strong>Date:</strong> {details.startDate}{details.timeSlot ? ` • ${details.timeSlot}` : ''}</div>}
                        {details.guests && <div><strong>Guests:</strong> {details.guests}</div>}
                        {details.days && <div><strong>Duration:</strong> {details.days} Days {details.discountAmount ? `(Saved ₹${details.discountAmount})` : ''}</div>}
                        {details.address && <div><strong>Delivery Address:</strong> {details.address}</div>}
                        {details.hub && <div><strong>Pickup Hub:</strong> {details.hub}</div>}
                        {details.notes && <div><strong>Notes:</strong> {details.notes}</div>}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 border-t lg:border-t-0 lg:border-l border-gray-100 dark:border-gray-700 pt-4 lg:pt-0 lg:pl-6 shrink-0">
                    <div className="text-left lg:text-right">
                      <span className="text-xs text-gray-400 block">Amount Paid</span>
                      <span className="text-2xl font-black text-gray-900 dark:text-white">
                        ₹{Number(payment.amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => downloadPaymentReceiptTxt(payment)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 text-xs font-bold transition"
                      >
                        <Download className="w-3.5 h-3.5" /> Receipt (.txt)
                      </button>
                      <button
                        onClick={() => printPaymentReceiptPdf(payment)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                      >
                        <Printer className="w-3.5 h-3.5" /> PDF Receipt
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Payments;
