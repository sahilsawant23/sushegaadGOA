import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search, MapPin, ShieldCheck, MessageSquare, Phone, Flag, Sparkles, Clock, Store, Home, Compass, Award, ShoppingBag
} from 'lucide-react';
import { API_BASE_URL, getImageUrl } from '../config';
import { GOA_TALUKAS, OWNERSHIP_TYPES, VERIFICATION_TIER_META } from '../data/goaTalukas';
import EnquiryModal from '../components/common/EnquiryModal';
import ReportModal from '../components/common/ReportModal';
import SEO from '../components/common/SEO';
import { useAuth } from '../context/AuthContext';

interface LocalDiscoveryItem {
  id: string;
  sourceId: string;
  kind: 'business' | 'shack' | 'dining' | 'homestay' | 'experience' | 'guide' | 'artisan' | 'rental' | 'watersports';
  name: string;
  category: string;
  ownerName: string;
  taluka: string;
  village: string;
  location: string;
  description: string;
  priceRange: string;
  imageUrl: string;
  operatingHours: string;
  ownershipType: string;
  womenLed: boolean;
  verificationTier: string;
  phone: string;
  rating: number;
}

const DiscoverLocal: React.FC = () => {
  const { state: authState } = useAuth();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<LocalDiscoveryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState('All');
  const [taluka, setTaluka] = useState('All');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [ownershipType, setOwnershipType] = useState('All');
  const [womenLedOnly, setWomenLedOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [enquiryTarget, setEnquiryTarget] = useState<LocalDiscoveryItem | null>(null);
  const [reportTarget, setReportTarget] = useState<LocalDiscoveryItem | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (region !== 'All') params.set('region', region);
        if (taluka !== 'All') params.set('taluka', taluka);
        if (category !== 'All') params.set('category', category);
        if (ownershipType !== 'All') params.set('ownershipType', ownershipType);
        if (womenLedOnly) params.set('womenLed', 'true');
        if (verifiedOnly) params.set('verifiedOnly', 'true');
        if (search.trim()) params.set('search', search.trim());

        const res = await fetch(`${API_BASE_URL}/discover/local?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error('Failed to load local discovery:', e);
      } finally {
        setLoading(false);
      }
    };
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [region, taluka, category, ownershipType, womenLedOnly, verifiedOnly, search]);

  const getKindIcon = (kind: LocalDiscoveryItem['kind']) => {
    if (kind === 'homestay') return <Home className="h-3.5 w-3.5" />;
    if (kind === 'guide') return <Award className="h-3.5 w-3.5" />;
    if (kind === 'artisan') return <ShoppingBag className="h-3.5 w-3.5" />;
    if (kind === 'experience') return <Compass className="h-3.5 w-3.5" />;
    return <Store className="h-3.5 w-3.5" />;
  };

  const handleOpenEnquiry = (item: LocalDiscoveryItem) => {
    fetch(`${API_BASE_URL}/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'profile_view',
        targetType: item.kind,
        targetId: item.sourceId,
        taluka: item.taluka,
        womenLed: item.womenLed
      })
    }).catch(() => {});
    setEnquiryTarget(item);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-16 transition-colors">
      <SEO
        title="Discover Local Goa — Independent Businesses, Artisans, Homestays & Guides"
        description="Explore verified Goan family businesses, village homestays, local guides, women-led SHGs, and independent artisans across all 12 talukas of Goa."
      />

      <div className="bg-gradient-to-r from-blue-800 via-teal-800 to-emerald-800 text-white py-14 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Fair Organic Visibility • Free for Goan Micro-Businesses
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">
              Discover Local Goa
            </h1>
            <p className="text-blue-100 text-sm sm:text-base">
              Connect directly with local Goan eateries, village homestays, independent guides, artisans, farmers, and women-led collectives across all 12 talukas. Rankings rotate fairly daily—never pay-to-win.
            </p>
          </div>
          {!authState.isAuthenticated && (
            <Link
              to="/vendor/register"
              className="px-6 py-3.5 bg-white text-teal-900 hover:bg-blue-50 font-bold rounded-xl shadow-lg text-sm shrink-0 text-center"
            >
              Partner With Us — Free
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 space-y-6">
        {/* Multi-Dimensional Community Filter Bar */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search local Goan businesses"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search village, artisan, homestay, spice farm, guide..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>

            <select
              aria-label="Filter by region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            >
              <option value="All">All Regions (Coastal + Hinterland)</option>
              <option value="North Goa">North Goa</option>
              <option value="South Goa">South Goa</option>
              <option value="Hinterland Goa">Hinterland / Rural Goa</option>
            </select>

            <select
              aria-label="Filter by Goan taluka"
              value={taluka}
              onChange={(e) => setTaluka(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            >
              <option value="All">All 12 Talukas</option>
              {GOA_TALUKAS.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.district}{t.isRuralHinterland ? ' • Rural' : ''})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="All">All Categories</option>
              <option value="shack">Beach Shacks</option>
              <option value="dining">Local Eateries &amp; Bakeries</option>
              <option value="homestay">Family Homestays</option>
              <option value="experience">Village &amp; Farm Experiences</option>
              <option value="artisan">Artisans &amp; Crafts</option>
              <option value="guide">Local Guides</option>
              <option value="rental">Vehicle &amp; Transport</option>
              <option value="watersports">Water Sports</option>
            </select>

            <select
              aria-label="Filter by community ownership"
              value={ownershipType}
              onChange={(e) => setOwnershipType(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="All">Any Local Ownership</option>
              {OWNERSHIP_TYPES.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setWomenLedOnly(!womenLedOnly)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                womenLedOnly
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              Women-Led / SHG
            </button>

            <button
              type="button"
              onClick={() => setVerifiedOnly(!verifiedOnly)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                verifiedOnly
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              Verified Only
            </button>
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="py-16 text-center text-slate-500">Loading verified local Goan listings...</div>
        ) : items.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center space-y-3">
            <Store className="h-12 w-12 text-blue-500 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No Approved Local Listings Match This Filter</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              We never fabricate fake listings. Try clearing filters, or invite local businesses in this taluka to join free of cost.
            </p>
            <Link to="/vendor/register" className="inline-block px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold">
              List a Local Business
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => {
              const tierMeta = VERIFICATION_TIER_META[item.verificationTier] || VERIFICATION_TIER_META['Platform Verified'];
              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 bg-slate-100 dark:bg-slate-900">
                      <img
                        src={item.imageUrl ? getImageUrl(item.imageUrl) : 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&q=80&w=800'}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/65 text-white text-[11px] font-bold">
                          {getKindIcon(item.kind)}
                          <span>{item.category}</span>
                        </span>
                        {item.womenLed && (
                          <span className="px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-bold">
                            Women-Led / SHG
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          title={tierMeta.tooltip}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.badgeClass}`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          <span>{tierMeta.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">{item.ownershipType}</span>
                      </div>

                      <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-snug">{item.name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Hosted by <strong className="text-slate-700 dark:text-slate-200">{item.ownerName}</strong>
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{item.description}</p>

                      <div className="pt-1 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                          <span>{item.village || item.location}{item.taluka ? ` • ${item.taluka} Taluka` : ''}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                          <span>{item.operatingHours}{item.priceRange ? ` • ${item.priceRange}` : ''}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEnquiry(item)}
                      className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Enquire Now</span>
                    </button>
                    {item.phone && (
                      <a
                        href={`tel:${item.phone}`}
                        aria-label={`Call ${item.name}`}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={`Report ${item.name}`}
                      onClick={() => setReportTarget(item)}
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

      {enquiryTarget && (
        <EnquiryModal
          isOpen={Boolean(enquiryTarget)}
          onClose={() => setEnquiryTarget(null)}
          targetType={
            enquiryTarget.kind === 'business' || enquiryTarget.kind === 'dining' || enquiryTarget.kind === 'watersports'
              ? 'vendor'
              : enquiryTarget.kind === 'artisan'
              ? 'product'
              : enquiryTarget.kind
          }
          targetId={enquiryTarget.sourceId}
          targetName={enquiryTarget.name}
        />
      )}

      {reportTarget && (
        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType={reportTarget.kind}
          targetId={reportTarget.sourceId}
          targetName={reportTarget.name}
        />
      )}
    </div>
  );
};

export default DiscoverLocal;
