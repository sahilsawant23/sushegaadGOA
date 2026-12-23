import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';
import { Search, Clock } from 'lucide-react';
import { goaAuthenticExperiences } from '../data/authenticData';
import { useWishlist } from '../context/WishlistContext';
import DestinationDirectoryCard from '../components/destinations/DestinationDirectoryCard';

interface AuthenticListProps {
  selectedRegion?: 'all' | 'South Goa' | 'North Goa';
}

const AuthenticList: React.FC<AuthenticListProps> = ({ selectedRegion = 'all' }) => {
  const [realtimeItems, setRealtimeItems] = useState<any[]>(goaAuthenticExperiences);
  const [selectedType, setSelectedType] = useState<string>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetch(`${API_BASE_URL}/realtime/places?category=authentic`)
      .then(res => (res.ok ? res.json() : []))
      .then((data: any[]) => {
        if (isMounted && Array.isArray(data) && data.length > 0) {
          const mappedData = data.map(d => ({
            ...d,
            image: d.image_url || d.image,
            location: d.details?.location || d.location || 'Goa'
          }));
          setRealtimeItems(prev => {
            const existingIds = new Set(prev.map(p => String(p.id)));
            const newItems = mappedData.filter(item => !existingIds.has(String(item.id)));
            return [...prev, ...newItems];
          });
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);

  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const toggleWishlist = (e: React.MouseEvent, experience: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(experience.id, 'authentic')) {
      removeFromWishlist(experience.id, 'authentic');
    } else {
      addToWishlist(experience, 'authentic');
    }
  };

  const types = ['all', ...Array.from(new Set(realtimeItems.map(i => i.type).filter(Boolean)))];

  const sq = search.toLowerCase().trim();
  const filteredExperiences = realtimeItems.filter(exp => {
    const matchRegion =
      selectedRegion === 'all' ||
      exp.region === selectedRegion ||
      exp.region === 'All Goa' ||
      !exp.region;
    const matchType = selectedType === 'all' || exp.type === selectedType;
    const matchSearch =
      !sq ||
      String(exp.name || '').toLowerCase().includes(sq) ||
      String(exp.location || '').toLowerCase().includes(sq) ||
      String(exp.type || '').toLowerCase().includes(sq) ||
      String(exp.description || '').toLowerCase().includes(sq);
    return matchRegion && matchType && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search food, spice farms, walks, toddy, salt pans..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
            Showing {filteredExperiences.length} of {realtimeItems.length} Authentic Experiences
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedType(t)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedType === t
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {t === 'all' ? 'All Experiences' : t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredExperiences.map((exp) => {
          const isFixedPlace =
            exp.location &&
            !String(exp.location).toLowerCase().includes('across goa') &&
            !String(exp.location).toLowerCase().includes('village') &&
            !String(exp.location).toLowerCase().includes('local');

          return (
            <DestinationDirectoryCard
              key={exp.id}
              title={exp.name}
              subtitle={exp.price ? `${exp.price} • ${exp.type}` : exp.type}
              description={exp.description}
              regionLabel={exp.region || 'All Goa'}
              secondaryTag={exp.type}
              statusBadge={exp.duration || 'Authentic'}
              statusColorClass="text-emerald-700 dark:text-emerald-300"
              image={exp.image || ''}
              locationLabel={exp.location || 'Goa'}
              metaRightLabel={exp.bestTimeToVisit ? String(exp.bestTimeToVisit).split('(')[0].trim() : 'Year-round'}
              metaRightIcon={<Clock className="h-3.5 w-3.5 text-gray-400 shrink-0" />}
              highlights={exp.highlights || []}
              exploreTo={`/destination/authentic/${exp.id}`}
              mapQuery={isFixedPlace ? `${exp.location} Goa` : undefined}
              secondaryActionTo={isFixedPlace ? undefined : '/discover'}
              secondaryActionLabel={isFixedPlace ? undefined : 'Find Host'}
              isWishlisted={isInWishlist(exp.id, 'authentic')}
              onToggleWishlist={(e) => toggleWishlist(e, exp)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default AuthenticList;
