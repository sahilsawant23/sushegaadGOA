import React, { useState, useEffect } from 'react';
import { CULINARY_EXPERIENCES } from '../data/culinaryData';
import { CulinaryExperience } from '../types';
import { Utensils, Star, MapPin, CheckCircle2, X, Loader, Download, Printer, MessageSquare, Flag } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { API_BASE_URL, getImageUrl } from '../config';
import EnquiryModal from '../components/common/EnquiryModal';
import ReportModal from '../components/common/ReportModal';
import {
  launchUnifiedRazorpayCheckout,
  downloadPaymentReceiptTxt,
  printPaymentReceiptPdf,
  PaymentRecord
} from '../utils/paymentUtils';

const CulinaryExperiences: React.FC = () => {
  const { state: authState } = useAuth();
  const [experiences, setExperiences] = useState<CulinaryExperience[]>(CULINARY_EXPERIENCES);
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [selectedExp, setSelectedExp] = useState<CulinaryExperience | null>(null);
  const [enquiryExp, setEnquiryExp] = useState<CulinaryExperience | null>(null);
  const [reportExp, setReportExp] = useState<CulinaryExperience | null>(null);
  const [guests, setGuests] = useState(2);
  const [mealDate, setMealDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('Lunch (1:00 PM)');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isPaying, setIsPaying] = useState(false);
  const [confirmedPayment, setConfirmedPayment] = useState<PaymentRecord | null>(null);

  useEffect(() => {
    const fetchApprovedPartners = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/vendors/listings?status=Active`);
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows)) {
            const partnerExps: CulinaryExperience[] = rows
              .filter((r: any) => {
                const t = String(r.type || '').toLowerCase();
                return (
                  (t.includes('restaurant') || t.includes('dining') || t.includes('bakery') || t.includes('culinary') || t.includes('eatery') || t.includes('kitchen')) &&
                  !t.includes('shack') &&
                  !t.includes('farm') &&
                  !t.includes('spice') &&
                  !t.includes('homestay')
                );
              })
              .map((r: any) => ({
                id: `partner-${r.id}`,
                title: r.title,
                hostName: r.owner_name || r.ownerName || 'Verified Shack Partner',
                location: r.location || 'Goa',
                type: 'Home Dine' as const,
                pricePerPerson: 1200,
                duration: '2.5 Hours',
                dietary: 'Multi-course Seafood' as const,
                rating: Number(r.rating || 4.9),
                reviewCount: Number(r.active_bookings || 18),
                image: r.image_url ? getImageUrl(r.image_url) : 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&q=80&w=900',
                description: r.description || `Platform-reviewed ${r.type} at ${r.location}. Connect directly or book authentic Goan dining & hospitality.`,
                highlights: [
                  r.capacity_inventory || r.capacityOrInventory || 'Beachfront Seating & Sunbeds',
                  `License Verified: ${r.license_number || r.licenseNumber || 'Goa Tourism'}`,
                  'Instant Razorpay Confirmation'
                ]
              }));
            setExperiences([...partnerExps, ...CULINARY_EXPERIENCES]);
          }
        }
      } catch { }
    };

    fetchApprovedPartners();
    const timer = setInterval(fetchApprovedPartners, 6000);
    window.addEventListener('focus', fetchApprovedPartners);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', fetchApprovedPartners);
    };
  }, []);

  useEffect(() => {
    if (authState.profile) {
      setCustomerName(prev => prev || authState.profile.full_name || '');
      setCustomerEmail(prev => prev || authState.profile.email || '');
      setCustomerPhone(prev => prev || authState.profile.phone || '');
    } else if (authState.user?.email) {
      setCustomerEmail(prev => prev || authState.user.email);
    }
  }, [authState.profile, authState.user]);

  const filters = ['All', 'Home Dine', 'Cooking Masterclass', 'Spice Plantation Lunch'];

  const filteredExps = experiences.filter((e) =>
    selectedFilter === 'All' ? true : e.type === selectedFilter
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-orange-600 via-rose-600 to-red-700 text-white p-8 md:p-12 mb-10 shadow-xl">
          <div className="relative z-10 max-w-3xl">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold uppercase tracking-wider mb-4">
              <Utensils className="w-3.5 h-3.5" />
              <span>Authentic Local Food Culture</span>
            </span>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-4">
              Goan Culinary & Home Dining
            </h1>
            <p className="text-rose-100 text-base md:text-lg mb-6">
              Dine inside 200-year-old ancestral Goan homes, learn secret spice recipes (*Xacuti, Vindaloo, Sol Kadi*) from Goan grandmothers, and experience traditional farm feasts.
            </p>

            <div className="flex flex-wrap gap-2">
              {filters.map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFilter(f)}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold transition ${selectedFilter === f
                    ? 'bg-white text-rose-900 shadow-md'
                    : 'bg-black/20 text-white hover:bg-black/30'
                    }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Experience Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {filteredExps.map((exp) => (
            <div
              key={exp.id}
              className="group bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="relative h-56 overflow-hidden">
                  <img
                    src={exp.image}
                    alt={exp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 bg-black/60 backdrop-blur text-white text-xs font-bold px-3 py-1 rounded-xl">
                    {exp.type}
                  </div>
                  <div className="absolute bottom-3 left-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur text-slate-900 dark:text-white text-xs font-bold px-3 py-1 rounded-xl flex items-center space-x-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{exp.rating} ({exp.reviewCount})</span>
                  </div>
                </div>

                <div className="p-6">
                  <div className="flex items-center space-x-2 text-xs text-rose-600 dark:text-rose-400 font-bold mb-2">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{exp.location} • Hosted by {exp.hostName}</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2 leading-snug">
                    {exp.title}
                  </h3>

                  <p className="text-slate-600 dark:text-slate-400 text-xs line-clamp-3 mb-4">
                    {exp.description}
                  </p>

                  <div className="space-y-1.5 mb-4">
                    {exp.highlights.slice(0, 3).map((h, i) => (
                      <div key={i} className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="line-clamp-1">{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-6 pt-3 border-t border-slate-100 dark:border-slate-800/80 mt-auto flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-400 block font-medium">Per Person</span>
                  <span className="text-xl font-black text-slate-900 dark:text-white">
                    ₹{exp.pricePerPerson.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Send enquiry to ${exp.hostName}`}
                    onClick={() => setEnquiryExp(exp)}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-500 hover:text-rose-600 transition"
                    title="Send Direct Enquiry"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Report ${exp.title}`}
                    onClick={() => setReportExp(exp)}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 transition"
                    title="Report Listing"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setSelectedExp(exp)}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-3 rounded-2xl shadow-md transition"
                  >
                    Reserve
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Culinary Reservation & Razorpay Modal */}
        {selectedExp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto relative">
              <button
                onClick={() => setSelectedExp(null)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-1">{selectedExp.title}</h3>
              <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mb-4">
                {selectedExp.location} • Hosted by {selectedExp.hostName}
              </p>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim() || !mealDate) {
                    toast.error('Please fill in date, name, email, and phone.');
                    return;
                  }
                  const total = selectedExp.pricePerPerson * guests;
                  setIsPaying(true);
                  try {
                    await launchUnifiedRazorpayCheckout({
                      category: 'culinary',
                      title: `${selectedExp.title} (${guests} Guests)`,
                      amount: total,
                      description: `Culinary Slot: ${selectedExp.title}`,
                      themeColor: '#e11d48',
                      customer: {
                        name: customerName.trim(),
                        email: customerEmail.trim(),
                        phone: customerPhone.trim(),
                      },
                      details: {
                        experienceId: selectedExp.id,
                        hostName: selectedExp.hostName,
                        location: selectedExp.location,
                        startDate: mealDate,
                        timeSlot,
                        guests,
                        pricePerPerson: selectedExp.pricePerPerson,
                        notes: notes.trim(),
                      },
                      onSuccess: (record) => {
                        setIsPaying(false);
                        setSelectedExp(null);
                        setConfirmedPayment(record);
                        toast.success('Meal slot booked & payment verified!');
                      },
                      onError: (msg) => {
                        setIsPaying(false);
                        toast.error(msg);
                      },
                      onDismiss: () => setIsPaying(false),
                    });
                  } catch (err: any) {
                    setIsPaying(false);
                    toast.error(err?.message || 'Unable to launch Razorpay');
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Meal Date *</label>
                    <input
                      type="date"
                      required
                      value={mealDate}
                      onChange={(e) => setMealDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Guests *</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={guests}
                      onChange={(e) => setGuests(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Preferred Time Slot</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="Morning (10:30 AM)">Morning (10:30 AM)</option>
                    <option value="Lunch (1:00 PM)">Lunch (1:00 PM)</option>
                    <option value="Sunset High-Tea (5:00 PM)">Sunset High-Tea (5:00 PM)</option>
                    <option value="Dinner (7:30 PM)">Dinner (7:30 PM)</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Email *"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone / WhatsApp *"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Dietary preferences (Veg / Seafood / Allergies)..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
                <div className="flex justify-between items-center bg-rose-50 dark:bg-rose-950/30 p-3 rounded-xl text-sm font-bold text-rose-900 dark:text-rose-200">
                  <span>Total ({guests} × ₹{selectedExp.pricePerPerson})</span>
                  <span className="text-lg font-black">₹{(selectedExp.pricePerPerson * guests).toLocaleString('en-IN')}</span>
                </div>
                <button
                  type="submit"
                  disabled={isPaying}
                  className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-70 text-white font-bold py-3 rounded-2xl shadow-lg flex items-center justify-center gap-2 transition"
                >
                  {isPaying ? <><Loader className="w-4 h-4 animate-spin" /> Initializing Razorpay...</> : `Pay ₹${(selectedExp.pricePerPerson * guests).toLocaleString('en-IN')} via Razorpay`}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Culinary Receipt Modal */}
        {confirmedPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emerald-200 dark:border-emerald-900/50 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">Meal Slot Confirmed!</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                Your Razorpay payment was verified and your Goan culinary host is notified.
              </p>
              <div className="bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-4 text-left text-xs space-y-1.5 mb-5 border border-slate-200/70 dark:border-slate-700">
                <div className="flex justify-between"><span className="text-slate-500">Receipt Ref</span><strong className="text-slate-900 dark:text-white">{confirmedPayment.payment_ref}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Razorpay Payment ID</span><strong className="text-slate-900 dark:text-white">{confirmedPayment.razorpay_payment_id}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Amount Paid</span><strong className="text-emerald-600">₹{Number(confirmedPayment.amount).toLocaleString('en-IN')}</strong></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                <button
                  onClick={() => downloadPaymentReceiptTxt(confirmedPayment)}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 transition"
                >
                  <Download className="w-3.5 h-3.5" /> Receipt (.txt)
                </button>
                <button
                  onClick={() => printPaymentReceiptPdf(confirmedPayment)}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition"
                >
                  <Printer className="w-3.5 h-3.5" /> Save PDF Receipt
                </button>
              </div>
              <div className="flex gap-2">
                <Link to="/payments" className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                  View Payment History
                </Link>
                <button onClick={() => setConfirmedPayment(null)} className="flex-1 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold">
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {enquiryExp && (
          <EnquiryModal
            isOpen={Boolean(enquiryExp)}
            onClose={() => setEnquiryExp(null)}
            targetType="shack"
            targetId={enquiryExp.id.replace(/^partner-/, '')}
            targetName={enquiryExp.title}
          />
        )}

        {reportExp && (
          <ReportModal
            isOpen={Boolean(reportExp)}
            onClose={() => setReportExp(null)}
            targetType="culinary"
            targetId={reportExp.id.replace(/^partner-/, '')}
            targetName={reportExp.title}
          />
        )}

      </div>
    </div>
  );
};

export default CulinaryExperiences;
