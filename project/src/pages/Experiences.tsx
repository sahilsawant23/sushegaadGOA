import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, MapPin, ShieldCheck, MessageSquare, Flag, Search, Sparkles } from 'lucide-react';
import { API_BASE_URL, getImageUrl } from '../config';
import { GOA_TALUKAS, VERIFICATION_TIER_META } from '../data/goaTalukas';
import EnquiryModal from '../components/common/EnquiryModal';
import ReportModal from '../components/common/ReportModal';
import SEO from '../components/common/SEO';

const Experiences: React.FC = () => {
  const [hosts, setHosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [taluka, setTaluka] = useState('All');
  const [womenLedOnly, setWomenLedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [enquiryExp, setEnquiryExp] = useState<any | null>(null);
  const [reportExp, setReportExp] = useState<any | null>(null);

  useEffect(() => {
    const loadExperiences = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/experiences`);
        if (res.ok) {
          const data = await res.json();
          setHosts(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error('Failed to fetch rural experiences:', e);
      } finally {
        setLoading(false);
      }
    };
    loadExperiences();
  }, []);

  const filtered = hosts.filter((item) => {
    const matchesTaluka =
      taluka === 'All' || String(item.taluka || item.location || '').toLowerCase().includes(taluka.toLowerCase());
    const matchesWomen = !womenLedOnly || Boolean(item.women_led);
    const matchesSearch =
      !search.trim() ||
      [item.title, item.type, item.location, item.taluka, item.description, item.owner_name].some((v) =>
        String(v || '').toLowerCase().includes(search.toLowerCase())
      );
    return matchesTaluka && matchesWomen && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-16 transition-colors">
      <SEO
        title="Village, Farm & Rural Goan Experiences — Sushegaad GOA"
        description="Book or enquire directly with local Goan farmers, cashew & spice plantations, village cooks, craft workshops, and traditional fishing hosts."
      />

      <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800 text-white py-14 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <Sprout className="h-3.5 w-3.5" />
              Village Walks • Agro-Tourism • Traditional Crafts
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">
              Village &amp; Rural Goan Experiences
            </h1>
            <p className="text-emerald-100 text-sm sm:text-base">
              Connect directly with real Goan spice farmers, craft workshops, village storytellers, and coastal fishermen.
            </p>
          </div>
          <Link
            to="/vendor/register"
            className="px-6 py-3.5 bg-white text-emerald-900 hover:bg-emerald-50 font-bold rounded-xl shadow-lg text-sm shrink-0 text-center"
          >
            Host a Village Experience — Free
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 space-y-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search spice farms, cashew harvest, pottery, fishing..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <select
            aria-label="Filter experiences by taluka"
            value={taluka}
            onChange={(e) => setTaluka(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="All">All 12 Talukas</option>
            {GOA_TALUKAS.map((t) => (
              <option key={t.name} value={t.name}>{t.name} ({t.district})</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setWomenLedOnly(!womenLedOnly)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
              womenLedOnly
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Women-Led / SHG</span>
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">Loading verified rural &amp; village experiences...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center space-y-3">
            <Sprout className="h-12 w-12 text-emerald-500 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No Approved Village Experience Hosts Yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Only verified real hosts appear here. Farmers, potters, weavers, and village cooperatives can register in 2 minutes for free. You can also explore <Link to="/culinary-experiences" className="text-blue-600 font-semibold underline">Culinary &amp; Home Dining</Link> or <Link to="/guides" className="text-blue-600 font-semibold underline">Verified Local Guides</Link>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((exp) => {
              const tierMeta = VERIFICATION_TIER_META[exp.verification_tier] || VERIFICATION_TIER_META['Platform Verified'];
              return (
                <div key={exp.id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm flex flex-col justify-between">
                  <div>
                    <img
                      src={exp.image_url ? getImageUrl(exp.image_url) : 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&q=80&w=800'}
                      alt={exp.title}
                      className="h-44 w-full object-cover"
                    />
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          title={tierMeta.tooltip}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.badgeClass}`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          <span>{tierMeta.label}</span>
                        </span>
                        {exp.women_led ? (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold">Women-Led</span>
                        ) : null}
                      </div>
                      <h3 className="font-bold text-lg text-slate-900 dark:text-white">{exp.title}</h3>
                      <p className="text-xs text-slate-500">{exp.type} • Hosted by {exp.owner_name || 'Local Host'}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{exp.description}</p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                        <MapPin className="h-3.5 w-3.5 text-rose-500" />
                        <span>{exp.village || exp.location}{exp.taluka ? ` • ${exp.taluka}` : ''}{exp.price_range ? ` • ${exp.price_range}` : ''}</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEnquiryExp(exp)}
                      className="flex-1 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Enquire / Book Visit</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Report ${exp.title}`}
                      onClick={() => setReportExp(exp)}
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

      {enquiryExp && (
        <EnquiryModal
          isOpen={Boolean(enquiryExp)}
          onClose={() => setEnquiryExp(null)}
          targetType="experience"
          targetId={String(enquiryExp.id)}
          targetName={enquiryExp.title}
        />
      )}

      {reportExp && (
        <ReportModal
          isOpen={Boolean(reportExp)}
          onClose={() => setReportExp(null)}
          targetType="experience"
          targetId={String(reportExp.id)}
          targetName={reportExp.title}
        />
      )}
    </div>
  );
};

export default Experiences;
