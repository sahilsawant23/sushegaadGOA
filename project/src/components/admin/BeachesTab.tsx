import React, { useState, useEffect } from 'react';
import { MapPin, Plus, Edit3, CheckCircle2, ShieldAlert, Eye, EyeOff, Search, Waves, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../config';
import { GOA_BEACH_TALUKAS } from '../../data/beachesData';

interface AdminBeachItem {
  id: string;
  slug: string;
  name: string;
  aliases: string[];
  region: 'North Goa' | 'South Goa';
  taluka: string;
  village: string;
  shortIntro: string;
  description: string;
  lat: number | null;
  lng: number | null;
  image: string;
  imageVerified: boolean;
  isPublished: boolean;
  verificationStatus: 'Verified' | 'Pending Verification' | 'Needs Location Review';
  verificationNotes: string;
  crowdLevel: string;
  distanceFromPanaji: string;
}

export const BeachesTab: React.FC<{ token: string | null }> = ({ token }) => {
  const [beaches, setBeaches] = useState<AdminBeachItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'North Goa' | 'South Goa'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [editing, setEditing] = useState<AdminBeachItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    aliasesText: '',
    region: 'North Goa' as 'North Goa' | 'South Goa',
    taluka: 'Pernem',
    village: '',
    shortIntro: '',
    description: '',
    lat: '',
    lng: '',
    image: '',
    imageVerified: false,
    isPublished: true,
    verificationStatus: 'Verified' as AdminBeachItem['verificationStatus'],
    verificationNotes: ''
  });

  const loadBeaches = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/beaches?includeUnpublished=true`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setBeaches(Array.isArray(data) ? data : []);
      }
    } catch {
      toast.error('Failed to load beach directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBeaches();
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setIsCreating(true);
    setForm({
      name: '',
      aliasesText: '',
      region: 'North Goa',
      taluka: 'Pernem',
      village: '',
      shortIntro: '',
      description: '',
      lat: '',
      lng: '',
      image: '',
      imageVerified: false,
      isPublished: true,
      verificationStatus: 'Verified',
      verificationNotes: ''
    });
  };

  const openEditModal = (b: AdminBeachItem) => {
    setIsCreating(false);
    setEditing(b);
    setForm({
      name: b.name || '',
      aliasesText: (b.aliases || []).join(', '),
      region: b.region || 'North Goa',
      taluka: b.taluka || 'Pernem',
      village: b.village || '',
      shortIntro: b.shortIntro || '',
      description: b.description || '',
      lat: b.lat !== null && b.lat !== undefined ? String(b.lat) : '',
      lng: b.lng !== null && b.lng !== undefined ? String(b.lng) : '',
      image: b.image || '',
      imageVerified: Boolean(b.imageVerified),
      isPublished: b.isPublished !== false,
      verificationStatus: b.verificationStatus || 'Verified',
      verificationNotes: b.verificationNotes || ''
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      aliases: form.aliasesText.split(',').map((s) => s.trim()).filter(Boolean),
      region: form.region,
      taluka: form.taluka,
      village: form.village.trim(),
      shortIntro: form.shortIntro.trim(),
      description: form.description.trim(),
      lat: form.lat !== '' ? Number(form.lat) : null,
      lng: form.lng !== '' ? Number(form.lng) : null,
      image: form.image.trim(),
      imageVerified: form.imageVerified,
      isPublished: form.isPublished,
      verificationStatus: form.verificationStatus,
      verificationNotes: form.verificationNotes.trim()
    };

    try {
      const url = isCreating
        ? `${API_BASE_URL}/admin/beaches`
        : `${API_BASE_URL}/admin/beaches/${editing?.id}`;
      const res = await fetch(url, {
        method: isCreating ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || 'Failed to save beach');
        return;
      }
      toast.success(isCreating ? 'Beach added to Goa directory' : 'Beach updated cleanly');
      setEditing(null);
      setIsCreating(false);
      loadBeaches();
    } catch {
      toast.error('Network error saving beach');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (b: AdminBeachItem, patch: Record<string, unknown>, label: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/beaches/${b.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(patch)
      });
      if (res.ok) {
        toast.success(label);
        loadBeaches();
      } else {
        toast.error('Update failed');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const filtered = beaches.filter((b) => {
    if (regionFilter !== 'all' && b.region !== regionFilter) return false;
    if (statusFilter !== 'all' && b.verificationStatus !== statusFilter) return false;
    if (search.trim()) {
      const sq = search.toLowerCase();
      return (
        b.name.toLowerCase().includes(sq) ||
        b.taluka.toLowerCase().includes(sq) ||
        (b.aliases || []).some((a) => a.toLowerCase().includes(sq))
      );
    }
    return true;
  });

  const talukaOptions = GOA_BEACH_TALUKAS[form.region];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Waves className="h-5 w-5 text-indigo-600" />
              <span>Goa Beach Directory Management ({beaches.length} Total)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage North &amp; South Goa beaches, verify coordinates &amp; photographs, handle aliases, and publish updates.
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            <span>Add Beach</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search beach, alias, or taluka..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            />
          </div>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
          >
            <option value="all">All Regions</option>
            <option value="North Goa">North Goa</option>
            <option value="South Goa">South Goa</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
          >
            <option value="all">All Verification States</option>
            <option value="Verified">Verified</option>
            <option value="Needs Location Review">Needs Location Review</option>
            <option value="Pending Verification">Pending Verification</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading Goa beaches from database...</div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="p-3.5">Beach &amp; Aliases</th>
                <th className="p-3.5">Region &amp; Taluka</th>
                <th className="p-3.5">Coordinates</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="p-3.5">
                    <p className="font-bold text-slate-900 dark:text-white text-sm">{b.name}</p>
                    {b.aliases?.length > 0 && (
                      <p className="text-[11px] text-slate-500 mt-0.5">Aliases: {b.aliases.join(', ')}</p>
                    )}
                    {!b.imageVerified && (
                      <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        Photo Pending
                      </span>
                    )}
                  </td>
                  <td className="p-3.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{b.region}</span>
                    <p className="text-slate-500">{b.taluka} Taluka{b.village ? ` • ${b.village}` : ''}</p>
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {b.lat && b.lng ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-indigo-500" />
                        {Number(b.lat).toFixed(4)}, {Number(b.lng).toFixed(4)}
                      </span>
                    ) : (
                      <span className="text-amber-600">Not verified</span>
                    )}
                  </td>
                  <td className="p-3.5 space-y-1">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      b.verificationStatus === 'Verified'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}>
                      {b.verificationStatus === 'Verified' ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                      {b.verificationStatus}
                    </span>
                    <div>
                      <span className={`text-[10px] font-bold ${b.isPublished ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>
                        {b.isPublished ? 'Published on Site' : 'Unpublished (Hidden)'}
                      </span>
                    </div>
                  </td>
                  <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => openEditModal(b)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-200 font-semibold transition"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleQuickToggle(b, { isPublished: !b.isPublished }, b.isPublished ? 'Beach unpublished' : 'Beach published')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold transition"
                    >
                      {b.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {b.isPublished ? 'Hide' : 'Publish'}
                    </button>
                    {b.verificationStatus !== 'Verified' && (
                      <button
                        onClick={() => handleQuickToggle(b, { verificationStatus: 'Verified' }, `${b.name} marked Verified`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition"
                      >
                        Verify
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(isCreating || editing) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {isCreating ? 'Add New Beach to Directory' : `Edit ${editing?.name}`}
              </h3>
              <button
                onClick={() => { setEditing(null); setIsCreating(false); }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Beach Name *</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Alternative Names (comma-separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. Keri Beach, Querim"
                    value={form.aliasesText}
                    onChange={(e) => setForm({ ...form, aliasesText: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Region *</label>
                  <select
                    value={form.region}
                    onChange={(e) => {
                      const nextRegion = e.target.value as 'North Goa' | 'South Goa';
                      setForm({ ...form, region: nextRegion, taluka: GOA_BEACH_TALUKAS[nextRegion][0] });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="North Goa">North Goa</option>
                    <option value="South Goa">South Goa</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Taluka *</label>
                  <select
                    value={form.taluka}
                    onChange={(e) => setForm({ ...form, taluka: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {talukaOptions.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Village / Locality</label>
                  <input
                    type="text"
                    value={form.village}
                    onChange={(e) => setForm({ ...form, village: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 15.7130"
                    value={form.lat}
                    onChange={(e) => setForm({ ...form, lat: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 73.7030"
                    value={form.lng}
                    onChange={(e) => setForm({ ...form, lng: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Verified Photograph URL</label>
                <input
                  type="url"
                  placeholder="https://commons.wikimedia.org/..."
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Short Introduction</label>
                <input
                  type="text"
                  value={form.shortIntro}
                  onChange={(e) => setForm({ ...form, shortIntro: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Detailed Description *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Verification Status</label>
                  <select
                    value={form.verificationStatus}
                    onChange={(e) => setForm({ ...form, verificationStatus: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Needs Location Review">Needs Location Review</option>
                    <option value="Pending Verification">Pending Verification</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Verification / Advisory Notes</label>
                  <input
                    type="text"
                    value={form.verificationNotes}
                    onChange={(e) => setForm({ ...form, verificationNotes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={form.imageVerified}
                    onChange={(e) => setForm({ ...form, imageVerified: e.target.checked })}
                  />
                  <span>Photograph Verified Authentic</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                  />
                  <span>Published on Website</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition disabled:opacity-60"
              >
                {saving ? 'Saving...' : isCreating ? 'Create Beach Listing' : 'Save Beach Changes'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
