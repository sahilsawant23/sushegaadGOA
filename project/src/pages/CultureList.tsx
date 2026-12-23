import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';
import { Search, Calendar } from 'lucide-react';
import { festivals, festivalCategories } from '../data/cultureData';
import { useWishlist } from '../context/WishlistContext';
import DestinationDirectoryCard from '../components/destinations/DestinationDirectoryCard';

interface CultureListProps {
  selectedRegion?: 'all' | 'South Goa' | 'North Goa';
}

const categoryLabels: Record<string, string> = {
  carnival: 'Carnival',
  religious: 'Religious',
  cultural: 'Cultural',
  music: 'Music & Arts',
  'arts-crafts': 'Arts & Crafts'
};

const CultureList: React.FC<CultureListProps> = ({ selectedRegion = 'all' }) => {
  const [realtimeItems, setRealtimeItems] = useState<any[]>(festivals);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetch(`${API_BASE_URL}/realtime/places?category=culture`)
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

  const toggleWishlist = (e: React.MouseEvent, item: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(item.id, 'culture')) {
      removeFromWishlist(item.id, 'culture');
    } else {
      addToWishlist(item, 'culture');
    }
  };

  const sq = search.toLowerCase().trim();
  const filteredItems = realtimeItems.filter(item => {
    const matchCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const itemRegion = item.region;
    const matchRegion =
      selectedRegion === 'all' || !itemRegion || itemRegion === selectedRegion;
    const matchSearch =
      !sq ||
      String(item.name || '').toLowerCase().includes(sq) ||
      String(item.location || '').toLowerCase().includes(sq) ||
      String(item.description || '').toLowerCase().includes(sq);
    return matchCategory && matchRegion && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search festivals, jatras, dances, crafts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
            Showing {filteredItems.length} of {realtimeItems.length} Festivals &amp; Cultural Traditions
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {festivalCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedCategory === cat.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredItems.map((item) => {
          const isFixedLocation =
            item.location &&
            !String(item.location).toLowerCase().includes('across goa') &&
            !String(item.location).toLowerCase().includes('various');

          return (
            <DestinationDirectoryCard
              key={item.id}
              title={item.name}
              subtitle={item.dates ? `Schedule: ${item.dates}` : undefined}
              description={item.description || item.longDescription}
              regionLabel={item.category === 'arts-crafts' ? 'Arts & Crafts' : 'Festival'}
              secondaryTag={categoryLabels[item.category] || item.category}
              statusBadge={item.duration || 'Heritage'}
              statusColorClass="text-purple-700 dark:text-purple-300"
              image={item.image || item.images?.[0] || ''}
              locationLabel={item.location || 'Across Goa'}
              metaRightLabel={item.bestTime ? String(item.bestTime).split('(')[0].trim() : 'Seasonal'}
              metaRightIcon={<Calendar className="h-3.5 w-3.5 text-gray-400 shrink-0" />}
              highlights={item.highlights || []}
              exploreTo={`/destination/culture/${item.id}`}
              mapQuery={isFixedLocation ? `${item.location} Goa` : undefined}
              secondaryActionTo={isFixedLocation ? undefined : '/guides'}
              secondaryActionLabel={isFixedLocation ? undefined : 'Local Guides'}
              isWishlisted={isInWishlist(item.id, 'culture')}
              onToggleWishlist={(e) => toggleWishlist(e, item)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default CultureList;
