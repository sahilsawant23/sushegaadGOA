import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';
import { Search, Clock } from 'lucide-react';
import { goaTemples } from '../data/templeData';
import { useWishlist } from '../context/WishlistContext';
import DestinationDirectoryCard from '../components/destinations/DestinationDirectoryCard';

interface TempleListProps {
  selectedRegion?: 'all' | 'South Goa' | 'North Goa';
}

const TempleList: React.FC<TempleListProps> = ({ selectedRegion = 'all' }) => {
  const [realtimeItems, setRealtimeItems] = useState<any[]>(goaTemples);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetch(`${API_BASE_URL}/realtime/places?category=temples`)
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

  const toggleWishlist = (e: React.MouseEvent, temple: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(temple.id, 'temple')) {
      removeFromWishlist(temple.id, 'temple');
    } else {
      addToWishlist(temple, 'temple');
    }
  };

  const sq = search.toLowerCase().trim();
  const filteredTemples = realtimeItems.filter(temple => {
    const matchRegion = selectedRegion === 'all' || temple.region === selectedRegion;
    const matchSearch = !sq ||
      String(temple.name || '').toLowerCase().includes(sq) ||
      String(temple.location || '').toLowerCase().includes(sq) ||
      String(temple.deity || '').toLowerCase().includes(sq);
    return matchRegion && matchSearch;
  });

  const sortedTemples = [...filteredTemples].sort((a, b) => String(a.name).localeCompare(String(b.name)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search temples by name, village, or deity..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
          Showing {sortedTemples.length} of {realtimeItems.length} Temples
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {sortedTemples.map((temple) => {
          const locationParts = String(temple.location || 'Goa').split(',');
          const talukaOrArea = locationParts.length > 1 ? locationParts[locationParts.length - 1].trim() : undefined;
          return (
            <DestinationDirectoryCard
              key={temple.id}
              title={temple.name}
              subtitle={temple.deity ? `Deity: ${temple.deity}` : undefined}
              description={temple.description}
              regionLabel={temple.region || 'Goa'}
              secondaryTag={talukaOrArea}
              statusBadge={temple.architecture || 'Sacred Shrine'}
              statusColorClass="text-amber-700 dark:text-amber-300"
              image={temple.image}
              locationLabel={temple.location || 'Goa'}
              metaRightLabel={temple.timings || 'Daily'}
              metaRightIcon={<Clock className="h-3.5 w-3.5 text-gray-400 shrink-0" />}
              highlights={temple.significance || temple.festivals || []}
              exploreTo={`/destination/temple/${temple.id}`}
              mapQuery={`${temple.name} ${temple.location || ''} Goa`}
              isWishlisted={isInWishlist(temple.id, 'temple')}
              onToggleWishlist={(e) => toggleWishlist(e, temple)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default TempleList;
