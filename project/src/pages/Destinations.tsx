import React, { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Users, Filter, Search, Heart, Compass, ShieldAlert, Waves } from 'lucide-react';
import { goaBeaches, getBeachesByRegion, GOA_BEACH_TALUKAS, getBeachCanonicalPath } from '../data/beachesData';
import { getWaterfallsByRegion } from '../data/waterfallData';
import { getTemplesByRegion } from '../data/templeData';
import { useWishlist } from '../context/WishlistContext'; // Import Wishlist Context
import TempleList from './TempleList';
import ChurchList from './ChurchesList';
import { API_BASE_URL } from '../config';
import WaterfallList from './WaterfallList';
import AuthenticList from './AuthenticList';
import CultureList from './CultureList';

type DirectoryTab = 'beaches' | 'temples' | 'churches' | 'waterfalls' | 'authentic' | 'culture';
const VALID_DIRECTORY_TABS: readonly DirectoryTab[] = ['beaches', 'temples', 'churches', 'waterfalls', 'authentic', 'culture'];

const Destinations: React.FC = () => {
  const { region } = useParams<{ region?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedRegion, setSelectedRegion] = useState<'all' | 'South Goa' | 'North Goa'>('all');
  const [selectedTaluka, setSelectedTaluka] = useState<string>('all');
  const [selectedCrowdLevel, setSelectedCrowdLevel] = useState<'all' | 'Deserted' | 'Peaceful' | 'Moderate' | 'Crowded'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const tabParam = searchParams.get('tab');
  const [viewMode, setViewMode] = useState<DirectoryTab>(
    tabParam && (VALID_DIRECTORY_TABS as readonly string[]).includes(tabParam)
      ? (tabParam as DirectoryTab)
      : 'beaches'
  );

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && (VALID_DIRECTORY_TABS as readonly string[]).includes(tab)) {
      setViewMode(tab as DirectoryTab);
    } else if (!tab) {
      setViewMode('beaches');
    }
  }, [searchParams]);

  const handleSelectViewMode = (mode: DirectoryTab) => {
    setViewMode(mode);
    const nextParams = new URLSearchParams(searchParams);
    if (mode === 'beaches') {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', mode);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  useEffect(() => {
    if (region) {
      const regionMap: Record<string, 'North Goa' | 'South Goa'> = {
        'north-goa': 'North Goa',
        'south-goa': 'South Goa',
      };

      if (regionMap[region]) {
        setSelectedRegion(regionMap[region]);
      }
    } else {
      setSelectedRegion('all');
    }
  }, [region]);

  const [realtimeBeaches, setRealtimeBeaches] = useState<any[]>(goaBeaches);
  const [loadingBeaches, setLoadingBeaches] = useState<boolean>(false);
  const [beachesError, setBeachesError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    setLoadingBeaches(true);
    setBeachesError(null);
    fetch(`${API_BASE_URL}/beaches`)
      .then(res => (res.ok ? res.json() : null))
      .then((data: any[] | null) => {
        if (!isMounted) return;
        if (Array.isArray(data) && data.length > 0) {
          // Merge verified API beach records with static defaults preserving zero duplicates
          const staticById = new Map(goaBeaches.map(b => [b.id, b]));
          const merged = data.map((row: any) => {
            const localMatch = staticById.get(row.id) || {};
            return {
              ...localMatch,
              ...row,
              image: row.image || (row.imageVerified ? (localMatch as any).image : ''),
              images: Array.isArray(row.images) && row.images.length > 0 ? row.images : (localMatch as any).images || [],
              coordinates: row.coordinates || (localMatch as any).coordinates
            };
          });
          setRealtimeBeaches(merged);
        }
      })
      .catch(() => {
        if (isMounted) setBeachesError('Showing offline directory cache; live beach updates temporarily unavailable.');
      })
      .finally(() => {
        if (isMounted) setLoadingBeaches(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleWishlist = (e: React.MouseEvent, beach: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(String(beach.id), 'beach')) {
      removeFromWishlist(String(beach.id), 'beach');
    } else {
      addToWishlist(beach, 'beach'); // Ensure 'beach' type matches backend enum/context handling
    }
  };

  const availableTalukas = selectedRegion === 'all'
    ? [...GOA_BEACH_TALUKAS['North Goa'], ...GOA_BEACH_TALUKAS['South Goa']]
    : GOA_BEACH_TALUKAS[selectedRegion];

  const handleRegionSelect = (r: 'all' | 'North Goa' | 'South Goa') => {
    setSelectedRegion(r);
    if (r !== 'all' && selectedTaluka !== 'all' && !GOA_BEACH_TALUKAS[r].includes(selectedTaluka)) {
      setSelectedTaluka('all');
    }
  };

  const filteredBeaches = realtimeBeaches.filter(beach => {
    const matchesRegion = selectedRegion === 'all' || beach.region === selectedRegion;
    const matchesTaluka = selectedTaluka === 'all' || (beach.taluka || '').toLowerCase() === selectedTaluka.toLowerCase();
    const matchesCrowd = selectedCrowdLevel === 'all' || (beach.crowdLevel && beach.crowdLevel === selectedCrowdLevel);
    const sq = searchQuery.toLowerCase().trim();
    const matchesSearch = !sq ||
      (beach.name && beach.name.toLowerCase().includes(sq)) ||
      (beach.taluka && beach.taluka.toLowerCase().includes(sq)) ||
      (beach.village && beach.village.toLowerCase().includes(sq)) ||
      (Array.isArray(beach.aliases) && beach.aliases.some((a: string) => a && a.toLowerCase().includes(sq))) ||
      (beach.description && beach.description.toLowerCase().includes(sq)) ||
      (Array.isArray(beach.highlights) && beach.highlights.some((h: string) => h && h.toLowerCase().includes(sq)));

    return matchesRegion && matchesTaluka && matchesCrowd && matchesSearch;
  });

  const regions = [

    {
      name: 'North Goa',
      description: 'Famous beaches, vibrant nightlife, and bustling markets',
      image: 'https://images.pexels.com/photos/1450353/pexels-photo-1450353.jpeg',
      beachCount: getBeachesByRegion('North Goa').length,
      highlights: ['Baga Beach', 'Calangute', 'Anjuna Flea Market', 'Chapora Fort']
    },
    {
      name: 'South Goa',
      description: 'Peaceful beaches, luxury resorts, and pristine coastline',
      image: 'https://images.pexels.com/photos/1320684/pexels-photo-1320684.jpeg',
      beachCount: getBeachesByRegion('South Goa').length,
      highlights: ['Palolem Beach', 'Agonda', 'Butterfly Beach', 'Cabo de Rama']
    }
  ];

  return (

    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
      {/* Hero Section */}
      {/* Hero Section */}
      <div className="relative py-20 bg-gray-900 overflow-hidden">
        <div className="absolute inset-0 opacity-40">
          <img
            src="https://images.unsplash.com/photo-1581337204873-ef36aa186caa?w=1600&q=80"
            alt="Goa Destinations"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900 to-transparent"></div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-lg font-serif">
              {viewMode === 'beaches' ? "Discover Goa's Beaches" :
                viewMode === 'temples' ? "Sacred Temples of Goa" :
                  viewMode === 'churches' ? "Historic Churches of Goa" :
                    viewMode === 'waterfalls' ? "Spectacular Waterfalls of Goa" :
                      viewMode === 'culture' ? "Goa's Rich Culture" :
                        "Authentic Goa Experiences"}
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto">
              Explore the stunning coastline, sacred sites, and rich heritage of India's sunshine state.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* View Mode Buttons */}
        <div className="flex flex-wrap justify-center gap-4 mb-12">
          {[
            { id: 'beaches', label: 'Beaches', icon: MapPin },
            { id: 'temples', label: 'Temples', icon: MapPin },
            { id: 'churches', label: 'Churches', icon: MapPin },
            { id: 'waterfalls', label: 'Waterfalls', icon: MapPin },
            { id: 'authentic', label: 'Authentic', icon: MapPin },
            { id: 'culture', label: 'Culture', icon: MapPin }
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => handleSelectViewMode(mode.id as DirectoryTab)}
              className={`flex items-center space-x-2 px-6 py-3 rounded-full text-sm font-semibold transition-all ${viewMode === mode.id
                ? 'bg-blue-600 text-white shadow-lg scale-105'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-blue-600 shadow-md'
                }`}
            >
              <mode.icon className="h-4 w-4" />
              <span>{mode.label}</span>
            </button>
          ))}
        </div>

        {viewMode === 'beaches' ? (
          <>
            {/* Region Overview */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-12"
            >
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Explore by Region</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {regions.map((region) => (
                  <motion.div
                    key={region.name}
                    whileHover={{ scale: 1.02 }}
                    className="relative rounded-2xl overflow-hidden cursor-pointer shadow-lg group"
                    onClick={() => handleRegionSelect(region.name as any)}
                  >
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <img
                      src={region.image}
                      alt={region.name}
                      className="w-full h-64 object-cover"
                    />
                    <div className="absolute bottom-6 left-6 text-white">
                      <h3 className="text-2xl font-bold mb-2">{region.name}</h3>
                      <p className="mb-2 text-gray-200">{region.description}</p>
                      <div className="flex items-center space-x-4 text-sm">
                        <span className="bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
                          {region.beachCount} Beaches
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.section>

            {/* Directory Distinction Callout */}
            <div className="mb-8 rounded-2xl bg-blue-50/80 dark:bg-slate-800/90 border border-blue-200/80 dark:border-slate-700 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Compass className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Public Coastlines vs Local Businesses
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    This directory lists Goa&apos;s public beaches only. Independent businesses (including beach shacks such as Curlies, restaurants, water sports, and local guides) appear under each beach&apos;s &ldquo;Explore Local&rdquo; section or their dedicated portals.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <Link to="/discover?category=shack" className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500">Beach Shacks</Link>
                <Link to="/discover" className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500">Local Businesses</Link>
                <Link to="/tours?category=Adventure" className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500">Water Sports</Link>
                <Link to="/guides" className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500">Local Guides</Link>
              </div>
            </div>

            {beachesError && (
              <div className="mb-6 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
                {beachesError}
              </div>
            )}

            {/* Search and Hierarchical Region -> Taluka Filters */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-6 mb-10 transition-colors duration-200 space-y-5">
              <div className="flex flex-col md:flex-row gap-6 justify-between items-center">
                {/* Search */}
                <div className="relative w-full md:w-96">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                  <input
                    type="text"
                    placeholder="Search beaches or alt names (e.g. Keri, Hollant, Little Vagator)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm"
                  />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-4 items-center">
                  <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
                    {(['all', 'North Goa', 'South Goa'] as const).map((regionOpt) => (
                      <button
                        key={regionOpt}
                        onClick={() => handleRegionSelect(regionOpt)}
                        className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${selectedRegion === regionOpt
                          ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                          }`}
                      >
                        {regionOpt === 'all' ? 'All Regions' : regionOpt}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['all', 'Deserted', 'Peaceful', 'Moderate', 'Crowded'].map((level) => (
                      <button
                        key={level}
                        onClick={() => setSelectedCrowdLevel(level as any)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${selectedCrowdLevel === level
                          ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                          : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-500'
                          }`}
                      >
                        {level === 'all' ? 'All Crowds' : level}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Taluka Filter Hierarchy */}
              <div className="pt-4 border-t border-gray-100 dark:border-gray-700 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400 mr-2">Taluka:</span>
                <button
                  onClick={() => setSelectedTaluka('all')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    selectedTaluka === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  All Talukas ({realtimeBeaches.filter(b => selectedRegion === 'all' || b.region === selectedRegion).length})
                </button>
                {availableTalukas.map((t) => (
                  <button
                    key={t}
                    onClick={() => setSelectedTaluka(t)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                      selectedTaluka === t
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Results */}
            <div className="flex flex-wrap justify-between items-center gap-2 mb-8">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                {selectedRegion === 'all' ? 'All Beaches' : `${selectedRegion} Beaches`}
                {selectedTaluka !== 'all' ? ` • ${selectedTaluka} Taluka` : ''}
                <span className="text-gray-500 dark:text-gray-400 text-lg font-normal ml-2">({filteredBeaches.length})</span>
              </h2>
              {loadingBeaches && <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold">Syncing verified directory...</span>}
            </div>
            {/* Beaches Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredBeaches.map((beach, index) => {
                const isWishlisted = isInWishlist(String(beach.id), 'beach');
                const canonicalUrl = getBeachCanonicalPath(beach);
                const mapQuery = beach.coordinates?.lat && beach.coordinates?.lng
                  ? `${beach.coordinates.lat},${beach.coordinates.lng}`
                  : encodeURIComponent(`${beach.name} ${beach.taluka || ''} Goa`);
                return (
                  <motion.div
                    key={String(beach.id)}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.3) }}
                    className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group flex flex-col"
                  >
                    <div className="relative overflow-hidden h-48 bg-slate-100 dark:bg-slate-700">
                      {beach.image && beach.imageVerified !== false ? (
                        <img
                          src={beach.image}
                          alt={`${beach.name} in ${beach.taluka || ''} ${beach.region}`}
                          loading="lazy"
                          className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-48 flex flex-col items-center justify-center bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-300 px-4 text-center">
                          <Waves className="h-9 w-9 text-sky-600 dark:text-sky-400 mb-2 opacity-80" />
                          <span className="text-xs font-bold uppercase tracking-wider">{beach.taluka || beach.region} Coastline</span>
                          <span className="text-[11px] opacity-75 mt-0.5">Verified photograph pending</span>
                        </div>
                      )}
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <span className="bg-blue-600 text-white px-2.5 py-1 rounded-full text-xs font-semibold">
                          {beach.region}
                        </span>
                        {beach.taluka && (
                          <span className="bg-slate-900/75 text-white px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-sm">
                            {beach.taluka}
                          </span>
                        )}
                      </div>

                      {/* Like Button */}
                      <button
                        onClick={(e) => toggleWishlist(e, beach)}
                        aria-label={`Save ${beach.name} to wishlist`}
                        className="absolute top-3 right-3 p-2 rounded-full bg-white dark:bg-gray-700 shadow-md hover:scale-110 transition-transform z-10"
                      >
                        <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-400 dark:text-gray-300'}`} />
                      </button>

                      <div className="absolute bottom-3 right-3 bg-white/95 dark:bg-gray-900/90 px-2.5 py-0.5 rounded-full shadow-sm">
                        <span className={`text-xs font-semibold ${beach.crowdLevel === 'Deserted' ? 'text-green-600 dark:text-green-400' :
                          beach.crowdLevel === 'Peaceful' ? 'text-blue-600 dark:text-blue-400' :
                            beach.crowdLevel === 'Moderate' ? 'text-orange-600 dark:text-orange-400' :
                              'text-red-600 dark:text-red-400'
                          }`}>
                          {beach.crowdLevel}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 flex flex-col flex-grow">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white">{beach.name}</h3>
                        {beach.verificationStatus === 'Needs Location Review' && (
                          <span title={beach.verificationNotes || 'Location or public access flagged for Admin review'} className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0">
                            <ShieldAlert className="h-3 w-3" /> Advisory
                          </span>
                        )}
                      </div>
                      {Array.isArray(beach.aliases) && beach.aliases.length > 0 && (
                        <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mb-2">
                          Also known as: {beach.aliases.slice(0, 3).join(', ')}
                        </p>
                      )}
                      <p className="text-gray-600 dark:text-gray-300 mb-4 line-clamp-3 text-sm">{beach.shortIntro || beach.description}</p>

                      <div className="flex items-center justify-between mb-4 mt-auto">
                        <div className="flex items-center space-x-1">
                          <MapPin className="h-4 w-4 text-gray-400" />
                          <span className="text-xs text-gray-500 dark:text-gray-400">{beach.village || beach.distanceFromPanaji}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Users className="h-4 w-4 text-gray-400" />
                          <span className="text-xs text-gray-500 dark:text-gray-400">{beach.accessibility}</span>
                        </div>
                      </div>

                      <div className="mb-4">
                        <div className="flex flex-wrap gap-1">
                          {(beach.highlights || []).slice(0, 3).map((highlight: string, idx: number) => (
                            <span
                              key={idx}
                              className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-1 rounded"
                            >
                              {highlight}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100 dark:border-gray-700">
                        <Link
                          to={canonicalUrl}
                          className="btn-primary !px-4 !py-2.5 !text-sm font-bold shadow-md hover:shadow-lg transition-all text-center"
                        >
                          Explore
                        </Link>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary !px-4 !py-2.5 !text-sm font-semibold border-2 hover:border-amber-500 transition-all inline-flex items-center justify-center gap-1.5"
                        >
                          <MapPin className="h-4 w-4" /> Map
                        </a>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {filteredBeaches.length === 0 && (
              <div className="text-center py-12">
                <Filter className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No beaches found</h3>
                <p className="text-gray-600 dark:text-gray-400">Try adjusting your search criteria or filters</p>
              </div>
            )}

            {/* Beach Guide */}
            <motion.section
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
              className="mt-16"
            >
              <div className="bg-blue-600 text-white rounded-xl p-8">
                <h2 className="text-2xl font-bold mb-4 text-center">Complete Goa Beach Guide</h2>
                <p className="text-center mb-6 max-w-3xl mx-auto">
                  From the southernmost Polem Beach near Karnataka border to the northernmost Arambol Beach,
                  discover all {goaBeaches.length} beaches of Goa with detailed information about each destination.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
                  <div>
                    <div className="text-3xl font-bold mb-2">{getBeachesByRegion('South Goa').length}</div>
                    <div>South Goa Beaches</div>
                    <div className="text-sm text-blue-200 mt-1">Peaceful & Pristine</div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold mb-2">{getBeachesByRegion('North Goa').length}</div>
                    <div>North Goa Beaches</div>
                    <div className="text-sm text-blue-200 mt-1">Vibrant & Lively</div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold mb-2">{goaBeaches.length}</div>
                    <div>Total Beaches</div>
                    <div className="text-sm text-blue-200 mt-1">Complete Coverage</div>
                  </div>
                </div>
              </div>
            </motion.section>
          </>
        ) : viewMode === 'temples' ? (
          <>
            {/* Region Overview for Temples */}
            <motion.section
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="mb-16"
            >
              <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Explore by Region</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                  onClick={() => setSelectedRegion('North Goa')}
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1562981035-7c152a5cbe7e?w=800"
                      alt="North Goa Temples"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">North Goa</h3>
                      <p className="text-gray-200">{getTemplesByRegion('North Goa').length} Temples</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">Discover historic temples in North Goa, known for their unique architecture and vibrant festivals.</p>
                    <div className="flex flex-wrap gap-2">
                      {getTemplesByRegion('North Goa').slice(0, 3).map(t => (
                        <span key={t.id} className="text-xs bg-orange-100 text-orange-600 px-2 py-1 rounded-full">{t.name}</span>
                      ))}
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                  onClick={() => setSelectedRegion('South Goa')}
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1544238556-9d32d732822a" // Placeholder, maybe reuse or find better
                      alt="South Goa Temples"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">South Goa</h3>
                      <p className="text-gray-200">{getTemplesByRegion('South Goa').length} Temples</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">Explore ancient spiritual centers in South Goa, surrounded by serene nature and tradition.</p>
                    <div className="flex flex-wrap gap-2">
                      {getTemplesByRegion('South Goa').slice(0, 3).map(t => (
                        <span key={t.id} className="text-xs bg-orange-100 text-orange-600 px-2 py-1 rounded-full">{t.name}</span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.section>
            <TempleList selectedRegion={selectedRegion} />
          </>
        ) : viewMode === 'churches' ? (
          <>
            {/* Region Overview for Churches */}
            <motion.section
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="mb-16"
            >
              <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Explore by Region</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                  onClick={() => setSelectedRegion('North Goa')}
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.pexels.com/photos/139829/pexels-photo-139829.jpeg"
                      alt="North Goa Churches"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">North Goa</h3>
                      <p className="text-gray-200">Historic Basilicas & Chapels</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">Visit UNESCO World Heritage sites in Old Goa and iconic churches in Panaji and Bardez.</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Basilica of Bom Jesus</span>
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Se Cathedral</span>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                  onClick={() => setSelectedRegion('South Goa')}
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1548013146-72479768bada?w=800"
                      alt="South Goa Churches"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">South Goa</h3>
                      <p className="text-gray-200">Village Churches & Sanctuaries</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">Discover serene village churches in Salcete with magnificent Baroque architecture.</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Three Kings Chapel</span>
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Holy Spirit Church</span>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.section>
            <ChurchList selectedRegion={selectedRegion} />

          </>
        ) : viewMode === 'waterfalls' ? (
          <>
            {/* Region Overview for Waterfalls */}
            <motion.section
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="mb-16"
            >
              <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Explore by Region</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                  onClick={() => setSelectedRegion('North Goa')}
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1506744038136-46273834b3fb"
                      alt="North Goa"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">North Goa</h3>
                      <p className="text-gray-200">{getWaterfallsByRegion('North Goa').length} waterfalls to explore</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">Majestic waterfalls in North Goa with breathtaking views and serene surroundings.</p>
                    <div className="flex flex-wrap gap-2">
                      {getWaterfallsByRegion('North Goa').slice(0, 3).map(w => (
                        <span key={w.id} className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded-full">{w.name}</span>
                      ))}
                    </div>
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                  onClick={() => setSelectedRegion('South Goa')}
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1544238556-9d32d732822a"
                      alt="South Goa"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">South Goa</h3>
                      <p className="text-gray-200">{getWaterfallsByRegion('South Goa').length} waterfalls to explore</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">Peaceful waterfalls in South Goa surrounded by lush greenery and tranquility.</p>
                    <div className="flex flex-wrap gap-2">
                      {getWaterfallsByRegion('South Goa').slice(0, 3).map(w => (
                        <span key={w.id} className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded-full">{w.name}</span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.section>
            <WaterfallList selectedRegion={selectedRegion} />

          </>
        ) : viewMode === 'culture' ? (
          <>
            {/* Region Overview for Culture */}
            <motion.section
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="mb-16"
            >
              <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Goa's Cultural Festivals</h2>
              <div className="grid grid-cols-1 gap-8">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800"
                      alt="Cultural Festivals"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">Cultural Festivals</h3>
                      <p className="text-gray-200">Experience the vibrant festivals of Goa</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-gray-600 mb-4">From traditional celebrations like Goa Carnival and Shigmo to modern music festivals like Sunburn, discover the rich cultural heritage of Goa through its festivals and events.</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Goa Carnival</span>
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Shigmo</span>
                      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">Sunburn Festival</span>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.section>
            <CultureList />
          </>
        ) : (
          <>
            {/* Region Overview for Authentic Experiences */}
            <motion.section
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="mb-16"
            >
              <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Explore by Region</h2>
              <div className="grid grid-cols-1 gap-8">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group cursor-pointer"
                >
                  <div className="relative overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1506744038136-46273834b3fb"
                      alt="Authentic Goa"
                      className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-30 transition-all duration-300" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-2xl font-bold mb-2">Authentic Goa</h3>
                      <p className="text-gray-200">Unique cultural experiences to explore</p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.section>
            <AuthenticList />
          </>
        )}
      </div>
    </div>
  );
};

export default Destinations;
