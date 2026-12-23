import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, Compass } from 'lucide-react';

export interface DestinationDirectoryCardProps {
  title: string;
  subtitle?: string;
  description: string;
  regionLabel: string;
  secondaryTag?: string;
  statusBadge?: string;
  statusColorClass?: string;
  image?: string;
  locationLabel: string;
  metaRightLabel?: string;
  metaRightIcon?: React.ReactNode;
  highlights?: string[];
  exploreTo: string;
  mapQuery?: string;
  secondaryActionTo?: string;
  secondaryActionLabel?: string;
  isWishlisted: boolean;
  onToggleWishlist: (e: React.MouseEvent) => void;
}

const DestinationDirectoryCard: React.FC<DestinationDirectoryCardProps> = ({
  title,
  subtitle,
  description,
  regionLabel,
  secondaryTag,
  statusBadge,
  statusColorClass = 'text-emerald-600 dark:text-emerald-400',
  image,
  locationLabel,
  metaRightLabel,
  metaRightIcon,
  highlights = [],
  exploreTo,
  mapQuery,
  secondaryActionTo,
  secondaryActionLabel = 'Map',
  isWishlisted,
  onToggleWishlist
}) => {
  const [imgError, setImgError] = React.useState(false);
  const showImage = Boolean(image) && !imgError;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow group flex flex-col border border-gray-100 dark:border-gray-700/60">
      <div className="relative overflow-hidden h-48 bg-slate-100 dark:bg-slate-700 shrink-0">
        {showImage ? (
          <img
            src={image}
            alt={title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-48 flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-cyan-50 to-amber-50 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-300 px-4 text-center">
            <Compass className="h-8 w-8 text-blue-600 dark:text-blue-400 mb-1.5 opacity-80" />
            <span className="text-xs font-bold uppercase tracking-wider">{secondaryTag || regionLabel}</span>
            <span className="text-[11px] opacity-75 mt-0.5 line-clamp-1">{locationLabel}</span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="bg-blue-600 text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm">
            {regionLabel}
          </span>
          {secondaryTag && (
            <span className="bg-slate-900/75 text-white px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-sm">
              {secondaryTag}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleWishlist}
          aria-label={`Save ${title} to wishlist`}
          className="absolute top-3 right-3 p-2 rounded-full bg-white dark:bg-gray-700 shadow-md hover:scale-110 transition-transform z-10"
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-400 dark:text-gray-300'}`} />
        </button>

        {statusBadge && (
          <div className="absolute bottom-3 right-3 bg-white/95 dark:bg-gray-900/90 px-2.5 py-0.5 rounded-full shadow-sm">
            <span className={`text-xs font-semibold ${statusColorClass}`}>
              {statusBadge}
            </span>
          </div>
        )}
      </div>

      <div className="p-6 flex flex-col flex-grow">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">{title}</h3>
        {subtitle && (
          <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mb-2 line-clamp-1">
            {subtitle}
          </p>
        )}
        <p className="text-gray-600 dark:text-gray-300 mb-4 line-clamp-3 text-sm">{description}</p>

        <div className="flex items-center justify-between gap-2 mb-4 mt-auto">
          <div className="flex items-center space-x-1 min-w-0">
            <MapPin className="h-4 w-4 text-gray-400 shrink-0" />
            <span className="text-xs text-gray-500 dark:text-gray-400 truncate">{locationLabel}</span>
          </div>
          {metaRightLabel && (
            <div className="flex items-center space-x-1 shrink-0">
              {metaRightIcon}
              <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[140px]">{metaRightLabel}</span>
            </div>
          )}
        </div>

        {highlights.length > 0 && (
          <div className="mb-4">
            <div className="flex flex-wrap gap-1">
              {highlights.slice(0, 3).map((item, idx) => (
                <span
                  key={idx}
                  className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-1 rounded"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100 dark:border-gray-700">
          <Link
            to={exploreTo}
            className="btn-primary !px-4 !py-2.5 !text-sm font-bold shadow-md hover:shadow-lg transition-all text-center"
          >
            Explore
          </Link>
          {mapQuery ? (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary !px-4 !py-2.5 !text-sm font-semibold border-2 hover:border-amber-500 transition-all inline-flex items-center justify-center gap-1.5"
            >
              <MapPin className="h-4 w-4" /> {secondaryActionLabel}
            </a>
          ) : (
            <Link
              to={secondaryActionTo || exploreTo}
              className="btn-secondary !px-4 !py-2.5 !text-sm font-semibold border-2 hover:border-amber-500 transition-all inline-flex items-center justify-center gap-1.5 text-center"
            >
              {secondaryActionLabel}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default DestinationDirectoryCard;
