import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';
import { Search, Compass } from 'lucide-react';
import { goaChurches } from '../data/churchData';
import { useWishlist } from '../context/WishlistContext';
import DestinationDirectoryCard from '../components/destinations/DestinationDirectoryCard';

interface ChurchesListProps {
  selectedRegion?: 'all' | 'South Goa' | 'North Goa';
}

const ChurchesList: React.FC<ChurchesListProps> = ({ selectedRegion = 'all' }) => {
  const [realtimeItems, setRealtimeItems] = useState<any[]>(goaChurches);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetch(`${API_BASE_URL}/realtime/places?category=churches`)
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

  const toggleWishlist = (e: React.MouseEvent, church: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(church.id, 'church')) {
      removeFromWishlist(church.id, 'church');
    } else {
      addToWishlist(church, 'church');
    }
  };

  const sq = search.toLowerCase().trim();
  const filteredChurches = realtimeItems.filter(church => {
    const matchRegion =
      selectedRegion === 'all' ||
      church.region === selectedRegion ||
      (selectedRegion === 'North Goa' && church.region === 'Old Goa');
    const matchSearch =
      !sq ||
      String(church.name || '').toLowerCase().includes(sq) ||
      String(church.location || '').toLowerCase().includes(sq) ||
      String(church.architecture || '').toLowerCase().includes(sq);
    return matchRegion && matchSearch;
  });

  const sortedChurches = [...filteredChurches].sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search churches & chapels by name or village..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
          Showing {sortedChurches.length} of {realtimeItems.length} Churches &amp; Chapels
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {sortedChurches.map((church) => {
          const locationParts = String(church.location || 'Goa').split(',');
          const talukaOrArea =
            church.region === 'Old Goa'
              ? 'Old Goa'
              : locationParts.length > 1
              ? locationParts[locationParts.length - 1].trim()
              : undefined;

          return (
            <DestinationDirectoryCard
              key={church.id}
              title={church.name}
              subtitle={church.architecture ? `Style: ${church.architecture}` : undefined}
              description={church.description}
              regionLabel={church.region === 'Old Goa' ? 'North Goa' : church.region || 'Goa'}
              secondaryTag={talukaOrArea}
              statusBadge={church.entryFee === 'Free' ? 'Free Entry' : church.entryFee || 'Heritage'}
              statusColorClass="text-emerald-700 dark:text-emerald-300"
              image={church.image || church.images?.[0] || ''}
              locationLabel={church.location || 'Goa'}
              metaRightLabel={church.distanceFromPanaji || 'Heritage Site'}
              metaRightIcon={<Compass className="h-3.5 w-3.5 text-gray-400 shrink-0" />}
              highlights={church.significance || []}
              exploreTo={`/destination/church/${church.id}`}
              mapQuery={`${church.name} ${church.location || ''} Goa`}
              isWishlisted={isInWishlist(church.id, 'church')}
              onToggleWishlist={(e) => toggleWishlist(e, church)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default ChurchesList;
