import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Home, MapPin, ShieldCheck, MessageSquare, Flag, Search, Users } from 'lucide-react';
import { API_BASE_URL, getImageUrl } from '../config';
import { GOA_TALUKAS, VERIFICATION_TIER_META } from '../data/goaTalukas';
import EnquiryModal from '../components/common/EnquiryModal';
import ReportModal from '../components/common/ReportModal';
import SEO from '../components/common/SEO';

const Homestays: React.FC = () => {
  const [homestays, setHomestays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [taluka, setTaluka] = useState('All');
  const [search, setSearch] = useState('');
  const [enquiryHost, setEnquiryHost] = useState<any | null>(null);
  const [reportHost, setReportHost] = useState<any | null>(null);

  useEffect(() => {
    const loadHomestays = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/homestays`);
        if (res.ok) {
          const data = await res.json();
          setHomestays(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error('Failed to fetch homestays:', e);
      } finally {
        setLoading(false);
      }
    };
    loadHomestays();
  }, []);

  const filtered = homestays.filter((h) => {
    const matchesTaluka =
      taluka === 'All' || String(h.taluka || h.location || '').toLowerCase().includes(taluka.toLowerCase());
    const matchesSearch =
      !search.trim() ||
      [h.title, h.location, h.village, h.taluka, h.description, h.owner_name].some((v) =>
        String(v || '').toLowerCase().includes(search.toLowerCase())
      );
    return matchesTaluka && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-16 transition-colors">
      <SEO
        title="Goan Family Homestays & Village Stays — Sushegaad GOA"
        description="Stay directly with Goan families across coastal and hinterland villages. Send booking enquiries directly to verified local homestay hosts."
      />

      <div className="bg-gradient-to-r from-teal-700 via-emerald-700 to-blue-800 text-white py-14 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <Home className="h-3.5 w-3.5" />
              Family-Owned Stays &amp; Rural Hospitality
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">
              Stay with Local Goan Families
            </h1>
            <p className="text-emerald-100 text-sm sm:text-base">
              Keep tourism income inside Goan households. Discover family guesthouses and village stays in Divar, Chorao, Sattari, Quepem, and Canacona.
            </p>
          </div>
          <Link
            to="/vendor/register"
            className="px-6 py-3.5 bg-white text-emerald-900 hover:bg-emerald-50 font-bold rounded-xl shadow-lg text-sm shrink-0 text-center"
          >
            Register Your Homestay — Free
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 space-y-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search village, homestay name, host..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <select
            aria-label="Filter homestays by taluka"
            value={taluka}
            onChange={(e) => setTaluka(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="All">All 12 Talukas</option>
            {GOA_TALUKAS.map((t) => (
              <option key={t.name} value={t.name}>{t.name} ({t.district})</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">Loading verified Goan homestays...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center space-y-3">
            <Home className="h-12 w-12 text-emerald-500 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No Approved Homestays Listed Yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              We only display real host-submitted and moderator-reviewed homestays—never fabricated stays. Are you a Goan family host? Add your homestay for free and receive direct enquiries.
            </p>
            <Link
              to="/vendor/register"
              className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold"
            >
              List Your Family Homestay
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((h) => {
              const tierMeta = VERIFICATION_TIER_META[h.verification_tier] || VERIFICATION_TIER_META['Platform Verified'];
              return (
                <div key={h.id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm flex flex-col justify-between">
                  <div>
                    <img
                      src={h.image_url ? getImageUrl(h.image_url) : 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&q=80&w=800'}
                      alt={h.title}
                      className="h-48 w-full object-cover"
                    />
                    <div className="p-5 space-y-2.5">
                      <span
                        title={tierMeta.tooltip}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.badgeClass}`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        <span>{tierMeta.label}</span>
                      </span>
                      <h3 className="font-bold text-lg text-slate-900 dark:text-white">{h.title}</h3>
                      <p className="text-xs text-slate-500">Host: {h.owner_name || 'Goan Family Host'} • {h.ownership_type || 'Family-Owned'}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{h.description || 'Authentic family homestay experience in Goa.'}</p>
                      <div className="text-xs text-slate-500 space-y-1 pt-1">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-rose-500" />
                          <span>{h.village || h.location}{h.taluka ? ` • ${h.taluka}` : ''}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-blue-500" />
                          <span>{h.capacity_inventory || 'Family Rooms'}{h.price_range ? ` • ${h.price_range}` : ''}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEnquiryHost(h)}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Request Stay / Enquire</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Report ${h.title}`}
                      onClick={() => setReportHost(h)}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500"
                    >
                      <Flag className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {enquiryHost && (
        <EnquiryModal
          isOpen={Boolean(enquiryHost)}
          onClose={() => setEnquiryHost(null)}
          targetType="homestay"
          targetId={String(enquiryHost.id)}
          targetName={enquiryHost.title}
        />
      )}

      {reportHost && (
        <ReportModal
          isOpen={Boolean(reportHost)}
          onClose={() => setReportHost(null)}
          targetType="homestay"
          targetId={String(reportHost.id)}
          targetName={reportHost.title}
        />
      )}
    </div>
  );
};

export default Homestays;
