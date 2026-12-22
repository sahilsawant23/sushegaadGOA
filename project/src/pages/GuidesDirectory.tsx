import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, MapPin, Languages, Award, Star, MessageSquare, ShieldCheck, Flag, UserCheck, Compass
} from 'lucide-react';
import { API_BASE_URL, getImageUrl } from '../config';
import { GOA_TALUKAS } from '../data/goaTalukas';
import EnquiryModal from '../components/common/EnquiryModal';
import ReportModal from '../components/common/ReportModal';
import SEO from '../components/common/SEO';

interface PublicGuide {
  id: number;
  name: string;
  specialty?: string;
  languages?: string;
  experience_years?: number;
  bio?: string;
  rating?: number;
  status?: string;
  image_url?: string;
  taluka?: string;
  location?: string;
  portfolio_count?: number;
}

const GuidesDirectory: React.FC = () => {
  const [guides, setGuides] = useState<PublicGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedTaluka, setSelectedTaluka] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');

  const [enquiryGuide, setEnquiryGuide] = useState<PublicGuide | null>(null);
  const [reportGuide, setReportGuide] = useState<PublicGuide | null>(null);

  useEffect(() => {
    const loadGuides = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/guides`);
        if (res.ok) {
          const data = await res.json();
          setGuides(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error('Failed to fetch guides:', e);
      } finally {
        setLoading(false);
      }
    };
    loadGuides();
  }, []);

  const filteredGuides = guides.filter((g) => {
    const matchesSearch =
      !search.trim() ||
      [g.name, g.specialty, g.bio, g.languages, g.taluka, g.location].some((f) =>
        String(f || '').toLowerCase().includes(search.toLowerCase())
      );
    const matchesTaluka =
      selectedTaluka === 'All' ||
      String(g.taluka || g.location || '').toLowerCase().includes(selectedTaluka.toLowerCase());
    const matchesLang =
      selectedLanguage === 'All' ||
      String(g.languages || '').toLowerCase().includes(selectedLanguage.toLowerCase());
    return matchesSearch && matchesTaluka && matchesLang;
  });

  const handleOpenEnquiry = (guide: PublicGuide) => {
    fetch(`${API_BASE_URL}/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'profile_view', targetType: 'guide', targetId: String(guide.id), taluka: guide.taluka })
    }).catch(() => {});
    setEnquiryGuide(guide);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-16 transition-colors duration-200">
      <SEO
        title="Verified Local Goan Guides — Sushegaad GOA"
        description="Connect directly with verified independent Goan storytellers, heritage walkers, village hosts, and eco-tour guides across all 12 Goan talukas."
      />

      <div className="bg-gradient-to-r from-blue-700 via-blue-800 to-teal-700 text-white py-14 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <ShieldCheck className="h-3.5 w-3.5" />
              Platform-Verified Independent Storytellers &amp; Eco-Guides
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">
              Hire Verified Local Goan Guides Directly
            </h1>
            <p className="text-blue-100 text-sm sm:text-base">
              100% direct connection with Goan guides whose identity &amp; credentials were reviewed by Sushegaad GOA. Send enquiries directly with zero platform middleman fees.
            </p>
          </div>
          <Link
            to="/guide/register"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white text-blue-700 hover:bg-blue-50 font-bold rounded-xl shadow-lg text-sm shrink-0"
          >
            <UserCheck className="h-4 w-4" />
            <span>Register as a Local Guide</span>
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guide name, heritage, spice walk..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <select
            aria-label="Filter guides by taluka"
            value={selectedTaluka}
            onChange={(e) => setSelectedTaluka(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          >
            <option value="All">All 12 Talukas</option>
            {GOA_TALUKAS.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name} ({t.district})
              </option>
            ))}
          </select>
          <select
            aria-label="Filter guides by spoken language"
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          >
            <option value="All">All Spoken Languages</option>
            <option value="Konkani">Konkani</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Marathi">Marathi</option>
            <option value="Portuguese">Portuguese</option>
          </select>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {loading ? (
          <div className="text-center py-16 text-slate-500 dark:text-slate-400">Loading verified Goan guides...</div>
        ) : filteredGuides.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center space-y-3">
            <Compass className="h-10 w-10 text-blue-500 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No Matching Verified Guides Found</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Try clearing your taluka or language filter, or encourage independent Goan guides in this taluka to register.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGuides.map((guide) => (
              <div
                key={guide.id}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={guide.image_url ? getImageUrl(guide.image_url) : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200'}
                        alt={guide.name}
                        className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                      <div>
                        <h3 className="font-bold text-lg text-slate-900 dark:text-white">{guide.name}</h3>
                        <span
                          title="Identity & license reviewed by Sushegaad GOA team (not a government badge)"
                          className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          Platform Verified Guide
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-amber-500 font-bold text-sm">
                      <Star className="h-4 w-4 fill-amber-400" />
                      <span>{Number(guide.rating || 4.9).toFixed(1)}</span>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                    {guide.bio || 'Independent local Goan guide offering authentic cultural walks, coastal trails, and village insights.'}
                  </p>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Award className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                      <span><strong>Specialty:</strong> {guide.specialty || 'Heritage & Local Culture'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Languages className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span><strong>Languages:</strong> {guide.languages || 'English, Konkani, Hindi'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                      <span><strong>Base:</strong> {guide.taluka || guide.location || 'Goa'} • {guide.experience_years || 3}+ yrs exp</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEnquiry(guide)}
                    className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Send Direct Enquiry</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Report guide ${guide.name}`}
                    onClick={() => setReportGuide(guide)}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 transition"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {enquiryGuide && (
        <EnquiryModal
          isOpen={Boolean(enquiryGuide)}
          onClose={() => setEnquiryGuide(null)}
          targetType="guide"
          targetId={String(enquiryGuide.id)}
          targetName={enquiryGuide.name}
        />
      )}

      {reportGuide && (
        <ReportModal
          isOpen={Boolean(reportGuide)}
          onClose={() => setReportGuide(null)}
          targetType="guide"
          targetId={String(reportGuide.id)}
          targetName={reportGuide.name}
        />
      )}
    </div>
  );
};

export default GuidesDirectory;
