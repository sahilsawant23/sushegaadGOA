import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';
import { Search, Droplets } from 'lucide-react';
import { goaWaterfalls } from '../data/waterfallData';
import { useWishlist } from '../context/WishlistContext';
import DestinationDirectoryCard from '../components/destinations/DestinationDirectoryCard';

interface WaterfallListProps {
  selectedRegion?: 'all' | 'South Goa' | 'North Goa';
}

const WaterfallList: React.FC<WaterfallListProps> = ({ selectedRegion = 'all' }) => {
  const [realtimeItems, setRealtimeItems] = useState<any[]>(goaWaterfalls);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetch(`${API_BASE_URL}/realtime/places?category=waterfalls`)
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

  const toggleWishlist = (e: React.MouseEvent, waterfall: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(waterfall.id, 'waterfall')) {
      removeFromWishlist(waterfall.id, 'waterfall');
    } else {
      addToWishlist(waterfall, 'waterfall');
    }
  };

  const sq = search.toLowerCase().trim();
  const filteredWaterfalls = realtimeItems.filter(wf => {
    const matchRegion = selectedRegion === 'all' || wf.region === selectedRegion;
    const matchSearch =
      !sq ||
      String(wf.name || '').toLowerCase().includes(sq) ||
      String(wf.location || '').toLowerCase().includes(sq) ||
      String(wf.description || '').toLowerCase().includes(sq);
    return matchRegion && matchSearch;
  });

  const sortedWaterfalls = [...filteredWaterfalls].sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search waterfalls by name, sanctuary, or village..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
          Showing {sortedWaterfalls.length} of {realtimeItems.length} Waterfalls
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {sortedWaterfalls.map((wf) => {
          const locationParts = String(wf.location || 'Goa').split(',');
          const talukaOrArea =
            locationParts.length > 1 ? locationParts[locationParts.length - 1].trim() : undefined;
          const seasonBadge = wf.bestSeason
            ? String(wf.bestSeason).split('(')[0].split(',')[0].trim()
            : 'Monsoon';

          return (
            <DestinationDirectoryCard
              key={wf.id}
              title={wf.name}
              subtitle={wf.height ? `Height: ${wf.height}` : 'Natural Cascade'}
              description={wf.description}
              regionLabel={wf.region || 'Goa'}
              secondaryTag={talukaOrArea}
              statusBadge={seasonBadge}
              statusColorClass="text-cyan-700 dark:text-cyan-300"
              image={wf.image || wf.images?.[0] || ''}
              locationLabel={wf.location || 'Goa'}
              metaRightLabel={wf.entryFee ? String(wf.entryFee).split('(')[0].trim() : 'Forest Trail'}
              metaRightIcon={<Droplets className="h-3.5 w-3.5 text-cyan-500 shrink-0" />}
              highlights={wf.highlights || []}
              exploreTo={`/destination/waterfall/${wf.id}`}
              mapQuery={`${wf.name} Waterfall ${wf.location || ''} Goa`}
              isWishlisted={isInWishlist(wf.id, 'waterfall')}
              onToggleWishlist={(e) => toggleWishlist(e, wf)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default WaterfallList;
