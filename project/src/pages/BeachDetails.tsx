import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MapPin, ArrowLeft, Check, Compass, ShieldAlert, CheckCircle2, Waves, Car,
  Navigation, Store, Utensils, Home as HomeIcon, Award, Bike, Leaf, ParkingCircle, Shield
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { Icon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import {
  goaBeaches,
  findBeachBySlugOrAlias,
  getBeachCanonicalPath,
  Beach
} from '../data/beachesData';
import ImageSlider from '../components/common/ImageSlider';
import WaterSafetyWidget from '../components/common/WaterSafetyWidget';
import EnquiryModal from '../components/common/EnquiryModal';
import SEO from '../components/common/SEO';
import { API_BASE_URL } from '../config';

const PinIcon = new Icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

interface NearbyPartnerItem {
  id: string;
  name: string;
  type?: string;
  specialty?: string;
  languages?: string;
  taluka?: string;
  village?: string;
  location?: string;
  description?: string;
  priceRange?: string;
  verificationTier?: string;
}

interface NearbyLocalResponse {
  totalPartners: number;
  shacks: NearbyPartnerItem[];
  restaurants: NearbyPartnerItem[];
  homestays: NearbyPartnerItem[];
  guides: NearbyPartnerItem[];
  watersports: NearbyPartnerItem[];
  rentals: NearbyPartnerItem[];
  experiences: NearbyPartnerItem[];
}

const BeachDetails: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const rawId = id || '';
  const initialMatch = findBeachBySlugOrAlias(rawId, goaBeaches);

  const [beach, setBeach] = useState<Beach | null>(initialMatch || null);
  const [nearbyBeachesList, setNearbyBeachesList] = useState<Beach[]>(() =>
    (initialMatch?.nearbyBeaches || [])
      .map((nid) => goaBeaches.find((b) => b.id === nid || b.slug === nid))
      .filter((b): b is Beach => Boolean(b))
  );
  const [loadingBeach, setLoadingBeach] = useState<boolean>(!initialMatch);
  const [notFound, setNotFound] = useState<boolean>(false);

  const [nearbyLocal, setNearbyLocal] = useState<NearbyLocalResponse | null>(null);
  const [loadingLocal, setLoadingLocal] = useState<boolean>(true);
  const [enquiryTarget, setEnquiryTarget] = useState<{
    type: 'vendor' | 'guide' | 'shack' | 'homestay' | 'experience' | 'rental';
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;
    const localFound = findBeachBySlugOrAlias(rawId, goaBeaches);
    if (localFound) {
      setBeach(localFound);
      setNotFound(false);
      setNearbyBeachesList(
        (localFound.nearbyBeaches || [])
          .map((nid) => goaBeaches.find((b) => b.id === nid || b.slug === nid))
          .filter((b): b is Beach => Boolean(b))
      );
    } else {
      setLoadingBeach(true);
    }

    if (rawId) {
      fetch(`${API_BASE_URL}/beaches/${encodeURIComponent(rawId)}`)
        .then(async (res) => {
          if (res.status === 404) return { _notFound: true };
          return res.ok ? res.json() : null;
        })
        .then((data) => {
          if (!isMounted || !data) return;
          if (data._notFound) {
            if (!localFound) {
              setBeach(null);
              setNotFound(true);
            }
            return;
          }
          setBeach((prev) => ({
            ...(prev || {}),
            ...data,
            image: data.image || (data.imageVerified ? prev?.image || '' : ''),
            images: Array.isArray(data.images) && data.images.length > 0 ? data.images : (prev?.images || []),
            coordinates: data.coordinates || prev?.coordinates
          }));
          if (Array.isArray(data.nearbyBeachesDetails) && data.nearbyBeachesDetails.length > 0) {
            setNearbyBeachesList(data.nearbyBeachesDetails);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setLoadingBeach(false);
        });

      setLoadingLocal(true);
      fetch(`${API_BASE_URL}/beaches/${encodeURIComponent(rawId)}/nearby-local`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: NearbyLocalResponse | null) => {
          if (isMounted && data) setNearbyLocal(data);
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setLoadingLocal(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [rawId]);

  if (loadingBeach && !beach) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 text-slate-600 dark:text-slate-300">
        Loading verified beach details...
      </div>
    );
  }

  if (notFound || !beach) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-2xl p-8 border border-slate-200 dark:border-slate-700 text-center space-y-4">
          <Compass className="h-12 w-12 text-blue-600 mx-auto" />
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Beach Not Found</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            We could not find an approved beach listing for &ldquo;{rawId}&rdquo;. Explore Goa&apos;s complete 54-beach directory across North and South Goa talukas.
          </p>
          <button
            onClick={() => navigate('/beaches')}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded-xl transition text-sm"
          >
            Browse All Goa Beaches
          </button>
        </div>
      </div>
    );
  }

  const sliderImages =
    beach.imageVerified !== false && beach.images && beach.images.length > 0
      ? beach.images
      : beach.imageVerified !== false && beach.image
      ? [beach.image]
      : [];

  const canonicalPath = getBeachCanonicalPath(beach);
  const hasCoords =
    typeof beach.coordinates?.lat === 'number' &&
    typeof beach.coordinates?.lng === 'number' &&
    Number.isFinite(beach.coordinates.lat) &&
    Number.isFinite(beach.coordinates.lng);

  const structuredData =
    beach.isPublished !== false && hasCoords
      ? {
          '@context': 'https://schema.org',
          '@type': 'Beach',
          name: beach.name,
          alternateName: beach.aliases || [],
          description: beach.shortIntro || beach.description,
          url: `${window.location.origin}${canonicalPath}`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: beach.village || beach.taluka || '',
            addressRegion: 'Goa',
            addressCountry: 'IN'
          },
          geo: {
            '@type': 'GeoCoordinates',
            latitude: beach.coordinates.lat,
            longitude: beach.coordinates.lng
          }
        }
      : null;

  const partnerSections: {
    key: keyof Omit<NearbyLocalResponse, 'totalPartners'>;
    title: string;
    icon: React.ReactNode;
    targetType: 'vendor' | 'guide' | 'shack' | 'homestay' | 'experience' | 'rental';
  }[] = [
    { key: 'shacks', title: 'Local Beach Shacks', icon: <Store className="h-4 w-4 text-orange-600" />, targetType: 'shack' },
    { key: 'restaurants', title: 'Restaurants & Bakeries', icon: <Utensils className="h-4 w-4 text-rose-600" />, targetType: 'vendor' },
    { key: 'homestays', title: 'Family Homestays', icon: <HomeIcon className="h-4 w-4 text-emerald-600" />, targetType: 'homestay' },
    { key: 'guides', title: 'Local Guides', icon: <Award className="h-4 w-4 text-indigo-600" />, targetType: 'guide' },
    { key: 'watersports', title: 'Water Sports Operators', icon: <Waves className="h-4 w-4 text-cyan-600" />, targetType: 'vendor' },
    { key: 'rentals', title: 'Vehicle Rental Partners', icon: <Bike className="h-4 w-4 text-teal-600" />, targetType: 'rental' },
    { key: 'experiences', title: 'Village & Cultural Experiences', icon: <Leaf className="h-4 w-4 text-green-600" />, targetType: 'experience' }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors">
      <SEO
        title={`${beach.name} (${beach.taluka || beach.region}) — Beaches of Goa | Sushegaad GOA`}
        description={beach.shortIntro || beach.description.slice(0, 155)}
        keywords={`${beach.name}, ${(beach.aliases || []).join(', ')}, ${beach.taluka || ''} beaches, ${beach.region} beaches`}
        ogImage={sliderImages[0] || '/og-image.jpg'}
        canonicalPath={canonicalPath}
        structuredData={structuredData}
      />

      {/* Sticky Sub-Header */}
      <div className="bg-white dark:bg-gray-800 sticky top-16 z-40 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => navigate('/beaches')}
            className="flex items-center space-x-2 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Beaches Directory</span>
          </button>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Goa &rsaquo; <Link to={`/beaches/${beach.region.toLowerCase().includes('south') ? 'south-goa' : 'north-goa'}`} className="hover:text-blue-600 font-semibold">{beach.region}</Link>
            {beach.taluka ? <> &rsaquo; <span className="font-semibold text-slate-700 dark:text-slate-200">{beach.taluka} Taluka</span></> : null}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Image Slider or Honest Pending Photo Fallback */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          {sliderImages.length > 0 ? (
            <ImageSlider images={sliderImages} alt={`${beach.name}, ${beach.taluka || ''} Taluka, ${beach.region}`} />
          ) : (
            <div className="w-full h-72 sm:h-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50 dark:from-slate-800 dark:to-slate-900 flex flex-col items-center justify-center p-6 text-center">
              <Waves className="h-14 w-14 text-sky-600 dark:text-sky-400 mb-3 opacity-80" />
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">{beach.name}</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-md">
                Official photograph verification pending. To avoid showing a photograph of another beach, a shoreline image will appear once verified by an Administrator.
              </p>
            </div>
          )}
        </motion.div>

        {/* Main Detail Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="bg-white dark:bg-gray-800 rounded-2xl p-6 sm:p-8 shadow-lg border border-gray-100 dark:border-gray-700 space-y-8"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300">
                {beach.region}
              </span>
              {beach.taluka && (
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  {beach.taluka} Taluka
                </span>
              )}
              {beach.village && (
                <span className="text-xs font-medium px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                  {beach.village}
                </span>
              )}
              {beach.verificationStatus === 'Needs Location Review' ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                  <ShieldAlert className="h-3.5 w-3.5" /> Advisory / Review Flagged
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified Listing
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white">{beach.name}</h1>

            {Array.isArray(beach.aliases) && beach.aliases.length > 0 && (
              <p className="text-sm text-blue-600 dark:text-blue-400 font-medium mt-1.5">
                Alternative Names: {beach.aliases.join(' • ')}
              </p>
            )}

            {beach.verificationNotes && (
              <div className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>{beach.verificationNotes}</span>
              </div>
            )}

            {beach.shortIntro && (
              <p className="text-base sm:text-lg font-semibold text-slate-800 dark:text-slate-100 mt-4">
                {beach.shortIntro}
              </p>
            )}
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed mt-3 text-sm sm:text-base">
              {beach.description}
            </p>
          </div>

          {/* Tourist & Practical Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-gray-100 dark:border-gray-700">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Waves className="h-3.5 w-3.5 text-blue-500" /> Atmosphere &amp; Crowd
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {beach.atmosphere || `${beach.crowdLevel} beach environment`}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-emerald-500" /> Access &amp; Transport
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {beach.accessibility} Access{beach.distanceFromPanaji ? ` • ${beach.distanceFromPanaji} from Panaji` : ''}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{beach.transportInfo || 'Local road & taxi access'}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <ParkingCircle className="h-3.5 w-3.5 text-amber-500" /> Parking Information
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {beach.parkingInfo || 'Not verified'}
              </p>
            </div>
          </div>

          {/* Highlights, Activities, Facilities */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {beach.activities && beach.activities.length > 0 && (
              <div>
                <h2 className="text-lg font-bold mb-3">Activities &amp; Experiences</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {beach.activities.map((activity: string, index: number) => (
                    <div key={index} className="flex items-center space-x-2.5 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-100 dark:border-gray-700">
                      <div className="h-2 w-2 bg-amber-500 rounded-full shrink-0" />
                      <span className="text-gray-700 dark:text-gray-200 text-sm font-medium">{activity}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h2 className="text-lg font-bold mb-3">Facilities &amp; Swimming Advisory</h2>
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2.5">
                  <Shield className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-blue-900 dark:text-blue-300">Swimming Suitability &amp; Safety</p>
                    <p className="mt-0.5">{beach.swimmingSafety || beach.safetyTips || 'Not verified'}</p>
                  </div>
                </div>
                {beach.facilities && beach.facilities.length > 0 ? (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    {beach.facilities.map((facility: string, idx: number) => (
                      <li key={idx} className="flex items-center space-x-2">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{facility}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">Facilities: Not verified</p>
                )}
              </div>
            </div>
          </div>

          {/* Responsible Tourism & Best Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {beach.bestTimeToVisit && beach.bestTimeToVisit.length > 0 && (
              <div className="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Best Time to Visit</h2>
                <div className="flex flex-wrap gap-1.5">
                  {beach.bestTimeToVisit.map((m, i) => (
                    <span key={i} className="text-xs bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg font-semibold border border-emerald-100 dark:border-emerald-800">
                      {m}
                    </span>
                  ))}
                </div>
                {beach.bestSeason && <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">{beach.bestSeason}</p>}
              </div>
            )}

            <div className="p-5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900/50 space-y-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                <Leaf className="h-4 w-4" /> Responsible Tourism Guidance
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-200">
                {beach.responsibleGuidance || 'Pack out all litter, support verified family-owned Goan businesses, and respect village coastal etiquette.'}
              </p>
            </div>
          </div>

          {/* Interactive Location Map */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Location &amp; Interactive Map</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hasCoords
                    ? `Coordinates: ${beach.coordinates.lat.toFixed(4)}° N, ${beach.coordinates.lng.toFixed(4)}° E`
                    : 'Coordinates: Not verified'}
                </p>
              </div>
              {hasCoords && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${beach.coordinates.lat},${beach.coordinates.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm transition"
                >
                  <Navigation className="h-4 w-4" />
                  <span>Open Directions</span>
                </a>
              )}
            </div>

            {hasCoords ? (
              <div className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 relative z-0">
                <MapContainer
                  key={`${beach.id}-${beach.coordinates.lat}-${beach.coordinates.lng}`}
                  center={[beach.coordinates.lat, beach.coordinates.lng]}
                  zoom={14}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[beach.coordinates.lat, beach.coordinates.lng]} icon={PinIcon}>
                    <Popup>
                      <div className="text-xs">
                        <strong className="text-slate-900">{beach.name}</strong>
                        <p className="text-slate-600">{beach.taluka ? `${beach.taluka} Taluka, ` : ''}{beach.region}</p>
                      </div>
                    </Popup>
                  </Marker>
                </MapContainer>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-500">
                Verified map coordinates pending Administrator review.
              </div>
            )}
          </div>

          {/* Live Water Safety Widget */}
          <WaterSafetyWidget beachId={beach.id} beachName={beach.name} region={beach.region} />

          {/* Nearby Beaches */}
          {nearbyBeachesList.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-xl font-bold">Nearby Beaches Along the Coast</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {nearbyBeachesList.map((nb) => (
                  <Link
                    key={nb.id}
                    to={getBeachCanonicalPath(nb)}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 hover:border-blue-500 transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{nb.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {nb.taluka ? `${nb.taluka} Taluka • ` : ''}{nb.region}
                      </p>
                    </div>
                    <MapPin className="h-4 w-4 text-blue-600 shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        {/* Explore Local Around This Beach (Real Verified Partners Only) */}
        <section className="bg-white dark:bg-gray-800 rounded-2xl p-6 sm:p-8 shadow-lg border border-gray-100 dark:border-gray-700 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Community-First Local Economy
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                Explore Local Around This Beach
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Verified local shacks, Goan eateries, family homestays, independent guides, and small operators near {beach.name} ({beach.taluka || beach.region}).
              </p>
            </div>
            <Link
              to="/vendor/register"
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition shadow-sm"
            >
              List Your Business Here — Free
            </Link>
          </div>

          {loadingLocal ? (
            <div className="py-10 text-center text-sm text-slate-500">Checking verified local partners in {beach.taluka || beach.region}...</div>
          ) : !nearbyLocal || nearbyLocal.totalPartners === 0 ? (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <Store className="h-10 w-10 text-slate-400 mx-auto" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                No Verified Local Partners Registered Near {beach.name} Yet
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                Sushegaad GOA never displays fake listings. Do you run a beach shack, family homestay, bakery, boat tour, or local guide service near {beach.village || beach.taluka}? Register free to reach visiting travelers.
              </p>
              <div className="pt-1">
                <Link
                  to="/vendor/register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                >
                  Register a Local Business Free
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {partnerSections.map((sec) => {
                const items = (nearbyLocal[sec.key] as NearbyPartnerItem[]) || [];
                if (items.length === 0) return null;
                return (
                  <div key={sec.key} className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                      {sec.icon}
                      <span>{sec.title} ({items.length})</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {items.map((p) => (
                        <div key={p.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white">{p.name}</h4>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                                {p.verificationTier || 'Verified'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {p.location || p.specialty || p.taluka}
                              {p.priceRange ? ` • ${p.priceRange}` : ''}
                            </p>
                            {p.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">{p.description}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() => setEnquiryTarget({ type: sec.targetType, id: p.id, name: p.name })}
                            className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                          >
                            Send Direct Enquiry
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {enquiryTarget && (
        <EnquiryModal
          isOpen={Boolean(enquiryTarget)}
          onClose={() => setEnquiryTarget(null)}
          targetType={enquiryTarget.type}
          targetId={enquiryTarget.id}
          targetName={enquiryTarget.name}
        />
      )}
    </div>
  );
};

export default BeachDetails;
