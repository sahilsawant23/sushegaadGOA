import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store, Utensils, Bike, Waves, UserCheck, Mail, Lock, Phone, MapPin, Building,
  ArrowLeft, Sparkles, Palmtree, Shield, Upload, FileText, Image as ImageIcon,
  Check, KeyRound, LogIn, Home, Sprout
} from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { GOA_TALUKAS, OWNERSHIP_TYPES } from '../data/goaTalukas';

type PartnerCategory = 'shack' | 'restaurant' | 'homestay' | 'artisan' | 'farmer' | 'rental' | 'watersports';

const VendorRegister: React.FC = () => {
  const navigate = useNavigate();
  const { fetchUserProfile } = useAuth();

  const [step, setStep] = useState<'account' | 'form'>('account');
  const [loading, setLoading] = useState(false);

  const [accountData, setAccountData] = useState({
    ownerName: '',
    email: '',
    phone: '',
    password: ''
  });

  const [businessCategory, setBusinessCategory] = useState<PartnerCategory>('shack');
  const [formData, setFormData] = useState({
    businessName: '',
    taluka: 'Bardez',
    village: '',
    location: '',
    description: '',
    priceRange: '',
    licenseNumber: '',
    capacityOrInventory: '',
    ownershipType: 'Independent Local' as string,
    womenLed: false
  });

  const [documentFiles, setDocumentFiles] = useState<{
    shackLicenseDoc?: File;
    fssaiCertDoc?: File;
    ownerIdDoc?: File;
    frontPhotoDoc?: File;
  }>({});

  const categories = [
    { id: 'shack' as PartnerCategory, label: 'Beach Shack', icon: <Store className="w-5 h-5" />, desc: 'Coastal shacks & beach cafes' },
    { id: 'restaurant' as PartnerCategory, label: 'Local Eatery / Bakery', icon: <Utensils className="w-5 h-5" />, desc: 'Goan thalis, home kitchens & tavernas' },
    { id: 'homestay' as PartnerCategory, label: 'Goan Homestay', icon: <Home className="w-5 h-5" />, desc: 'Family-run village stays & heritage homes' },
    { id: 'artisan' as PartnerCategory, label: 'Goan Artisan / SHG', icon: <UserCheck className="w-5 h-5" />, desc: 'Kunbi weavers, potters, cashews, feni' },
    { id: 'farmer' as PartnerCategory, label: 'Farm & Village Host', icon: <Sprout className="w-5 h-5" />, desc: 'Spice plantations, toddy & eco experiences' },
    { id: 'rental' as PartnerCategory, label: 'Vehicle / Transport', icon: <Bike className="w-5 h-5" />, desc: 'Self-drive scooters, cars & local mobility' },
    { id: 'watersports' as PartnerCategory, label: 'Water Sports', icon: <Waves className="w-5 h-5" />, desc: 'Kayaking, boat trips & coastal activities' }
  ];

  const handleAccountNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountData.ownerName.trim() || !accountData.email.trim() || !accountData.phone.trim() || accountData.password.length < 6) {
      toast.error('Please enter your name, email, phone, and a password (min 6 characters).');
      return;
    }
    setStep('form');
  };

  const uploadSingleFile = async (file: File | undefined, token: string): Promise<string> => {
    if (!file) return '';
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      if (!res.ok) return file.name;
      const d = await res.json();
      return d.url || file.name;
    } catch {
      return file.name;
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.businessName.trim() || !formData.location.trim()) {
      toast.error('Please enter your Business Name and Goa Location.');
      return;
    }

    setLoading(true);
    try {
      const regRes = await fetch(`${API_BASE_URL}/vendors/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName: accountData.ownerName.trim(),
          email: accountData.email.trim(),
          phone: accountData.phone.trim(),
          password: accountData.password,
          businessCategory,
          businessName: formData.businessName.trim(),
          location: formData.location.trim(),
          taluka: formData.taluka,
          village: formData.village.trim() || null,
          description: formData.description.trim() || null,
          priceRange: formData.priceRange.trim() || null,
          licenseNumber: formData.licenseNumber.trim() || 'SELF-DECLARED-PENDING',
          capacityOrInventory: formData.capacityOrInventory.trim() || 'Standard Local Operator',
          ownershipType: formData.ownershipType,
          womenLed: formData.womenLed,
          documents: {
            shackLicenseDoc: documentFiles.shackLicenseDoc?.name || '',
            fssaiCertDoc: documentFiles.fssaiCertDoc?.name || '',
            ownerIdDoc: documentFiles.ownerIdDoc?.name || '',
            frontPhotoDoc: documentFiles.frontPhotoDoc?.name || ''
          }
        })
      });

      const regData = await regRes.json();
      if (!regRes.ok) {
        throw new Error(regData.message || 'Could not register partner business.');
      }

      if (regData.token) {
        localStorage.setItem('token', regData.token);

        const [licenseUrl, fssaiUrl, idUrl, photoUrl] = await Promise.all([
          uploadSingleFile(documentFiles.shackLicenseDoc, regData.token),
          uploadSingleFile(documentFiles.fssaiCertDoc, regData.token),
          uploadSingleFile(documentFiles.ownerIdDoc, regData.token),
          uploadSingleFile(documentFiles.frontPhotoDoc, regData.token)
        ]);

        if (regData.listingId && (photoUrl || licenseUrl || fssaiUrl || idUrl)) {
          await fetch(`${API_BASE_URL}/vendors/listings/${regData.listingId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${regData.token}`
            },
            body: JSON.stringify({
              imageUrl: photoUrl && photoUrl.startsWith('http') ? photoUrl : undefined
            })
          }).catch(() => {});
        }

        await fetchUserProfile(regData.token);
      }

      toast.success(`"${formData.businessName}" saved to TiDB for Verification Review!`);
      if (businessCategory === 'rental') {
        navigate('/rental/dashboard');
      } else {
        navigate('/shack/dashboard');
      }
    } catch (err: any) {
      toast.error(err.message || 'Submission failed. Please check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-emerald-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-emerald-950/40 py-10 px-4 sm:px-6 lg:px-8 text-slate-900 dark:text-white transition-colors duration-200">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <Link to="/" className="flex items-center space-x-2 group">
            <div className="p-2 rounded-xl bg-blue-600 text-white shadow-sm group-hover:scale-105 transition">
              <Palmtree className="w-5 h-5" />
            </div>
            <span className="text-xl font-black tracking-tight">सुशेगाद<span className="text-blue-600 dark:text-blue-400">Goa</span></span>
          </Link>
          <div className="flex items-center space-x-4">
            <Link to="/login" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1">
              <LogIn className="w-3.5 h-3.5" />
              <span>Already Registered? Sign In</span>
            </Link>
            <Link to="/" className="inline-flex items-center text-sm font-semibold text-slate-500 hover:text-blue-600 transition">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Home
            </Link>
          </div>
        </div>

        <div className="text-center mb-8">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Free Community Onboarding • Verified Before Going Live</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight mb-2">
            Local Business &amp; Transport Partner Registration
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm max-w-2xl mx-auto">
            Zero listing fees for local Goan shacks, homestays, artisans, farmers, transport providers, and community cooperatives. All listings start as <strong>Self-Listed (Pending Verification)</strong> until reviewed by Sushegaad GOA moderators.
          </p>

          <div className="max-w-md mx-auto mt-6 flex items-center justify-between text-xs font-bold relative">
            <div className={`flex flex-col items-center z-10 ${step === 'account' ? 'text-blue-600' : 'text-emerald-600'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 mb-1 ${step === 'account' ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600' : 'border-emerald-500 bg-emerald-500 text-white'}`}>
                {step === 'account' ? '1' : <Check size={16} />}
              </div>
              <span>Owner Account</span>
            </div>
            <div className="flex-1 h-0.5 bg-slate-200 dark:bg-slate-800 -mt-5 mx-2"></div>
            <div className={`flex flex-col items-center z-10 ${step === 'form' ? 'text-emerald-600' : 'text-slate-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 mb-1 ${step === 'form' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600' : 'border-slate-300 dark:border-slate-700'}`}>
                2
              </div>
              <span>Business Profile &amp; Verification</span>
            </div>
          </div>
        </div>

        {step === 'account' && (
          <form onSubmit={handleAccountNext} className="max-w-xl mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-5">
            <div className="text-center pb-2">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3">
                <KeyRound className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold">Step 1: Owner Login Credentials</h2>
              <p className="text-xs text-slate-500 mt-1">Creates your real Partner Dashboard login so you can edit listings and reply to tourist enquiries.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Owner / Collective Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sunita Naik / Mapusa Artisan Co-op"
                  value={accountData.ownerName}
                  onChange={(e) => setAccountData({ ...accountData, ownerName: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="owner@localbusiness.in"
                    value={accountData.email}
                    onChange={(e) => setAccountData({ ...accountData, email: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Mobile / WhatsApp Number *</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    placeholder="+91 98221 12233"
                    value={accountData.phone}
                    onChange={(e) => setAccountData({ ...accountData, phone: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Create Password (min 6 chars) *</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={accountData.password}
                    onChange={(e) => setAccountData({ ...accountData, password: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-2xl shadow-lg transition text-sm"
            >
              Continue to Business Details →
            </button>
          </form>
        )}

        {step === 'form' && (
          <form onSubmit={handleSubmitApplication} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-xl space-y-6">
            <div className="flex flex-wrap items-center justify-between border-b pb-4 border-slate-100 dark:border-slate-800 gap-2">
              <div>
                <h2 className="text-lg font-black">Step 2: Business Details, Locality &amp; Verification</h2>
                <p className="text-xs text-slate-500">Account: <span className="font-bold text-blue-600">{accountData.email}</span></p>
              </div>
              <button
                type="button"
                onClick={() => setStep('account')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                ← Edit Owner Credentials
              </button>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Select Business Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setBusinessCategory(cat.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${businessCategory === cat.id
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/30 shadow-md'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                  >
                    <div className={`p-2 rounded-xl inline-flex mb-2 ${businessCategory === cat.id ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}>
                      {cat.icon}
                    </div>
                    <h3 className="text-xs font-bold leading-tight">{cat.label}</h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{cat.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Business / Shack / Homestay Name *</label>
                <div className="relative">
                  <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chorao Heritage Family Homestay"
                    value={formData.businessName}
                    onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Taluka (All 12 Talukas Supported) *</label>
                <select
                  value={formData.taluka}
                  onChange={(e) => setFormData({ ...formData, taluka: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {GOA_TALUKAS.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.district}{t.isRuralHinterland ? ' • Rural/Hinterland' : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Village / Locality *</label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Divar Island, Valpoi, Agonda, Mapusa"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value, village: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Transparent Price Range (INR)</label>
                <input
                  type="text"
                  placeholder="e.g. ₹350 - ₹900 per thali / ₹2,500 per night"
                  value={formData.priceRange}
                  onChange={(e) => setFormData({ ...formData, priceRange: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Community Ownership Type</label>
                <select
                  value={formData.ownershipType}
                  onChange={(e) => setFormData({ ...formData, ownershipType: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {OWNERSHIP_TYPES.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Registration / FSSAI / Panchayat Reference (Optional)</label>
                <div className="relative">
                  <Shield className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Trade license, FSSAI, SHG ID, or Pending"
                    value={formData.licenseNumber}
                    onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">About Your Local Offerings &amp; Story</label>
              <textarea
                rows={3}
                placeholder="Tell visitors what makes your business authentic—family recipes, handmade crafts, eco-practices, or local village hosting..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>

            <label className="flex items-center gap-3 p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.womenLed}
                onChange={(e) => setFormData({ ...formData, womenLed: e.target.checked })}
                className="h-4 w-4 rounded text-purple-600"
              />
              <div>
                <span className="text-sm font-bold text-slate-900 dark:text-white">Women-Owned or Women Self-Help Group (SHG) Led</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">Helps visitors intentionally discover and support women-led Goan enterprises.</p>
              </div>
            </label>

            <div className="border-t pt-6 border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-black flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-emerald-500" />
                  <span>Upload Photos &amp; Verification Documents (Optional at First Step)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Uploaded securely to our server so moderators can upgrade your badge from Pending Verification to Platform Verified.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'frontPhotoDoc' as const, label: 'Business / Craft / Homestay Photo', accept: 'image/*', icon: <ImageIcon className="w-4 h-4 text-amber-500" /> },
                  { key: 'ownerIdDoc' as const, label: 'Owner ID Proof', accept: 'image/*,application/pdf', icon: <UserCheck className="w-4 h-4 text-purple-500" /> },
                  { key: 'shackLicenseDoc' as const, label: 'License / SHG / Panchayat Letter', accept: 'image/*,application/pdf', icon: <FileText className="w-4 h-4 text-blue-500" /> },
                  { key: 'fssaiCertDoc' as const, label: 'FSSAI / Hygiene Cert (Food Only)', accept: 'image/*,application/pdf', icon: <Shield className="w-4 h-4 text-emerald-500" /> }
                ].map((doc) => {
                  const selected = documentFiles[doc.key];
                  return (
                    <div key={doc.key} className="p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold flex items-center space-x-1.5">
                          {doc.icon}
                          <span>{doc.label}</span>
                        </span>
                        {selected && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center space-x-1">
                            <Check size={12} />
                            <span>Ready</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {selected ? `${selected.name} (${Math.round(selected.size / 1024)} KB)` : 'JPG, PNG, WebP, or PDF (Max 10MB)'}
                      </p>
                      <label className="cursor-pointer inline-flex items-center justify-center px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition shadow-sm">
                        <Upload className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />
                        <span>Choose File</span>
                        <input
                          type="file"
                          accept={doc.accept}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) setDocumentFiles((prev) => ({ ...prev, [doc.key]: file }));
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-black py-4 rounded-2xl shadow-lg transition text-sm flex items-center justify-center space-x-2"
            >
              <span>{loading ? 'Saving Business & Uploading Files...' : 'Submit Partner Listing to Sushegaad GOA'}</span>
              <Sparkles className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default VendorRegister;
