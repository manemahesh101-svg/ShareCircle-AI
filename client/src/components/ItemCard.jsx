import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin, Package, Sparkles, Star } from 'lucide-react';
import Button from './Button';
import StatusBadge from './StatusBadge';

export default function ItemCard({
  item,
  onAction,
  actionLabel = 'View Details',
  showMatchScore = false,
  isOwnerView = false,
}) {
  const [imgError, setImgError] = useState(false);

  const imageSrc = !imgError ? item.images?.[0] : null;
  const ownerName = item.owner?.name || item.ownerName || 'Neighbor';
  const areaLabel = item.area || item.owner?.area || item.ownerArea || '';
  const cityLabel = item.city || item.owner?.city || item.ownerCity || '';
  const locationText = [areaLabel, cityLabel].filter(Boolean).join(', ');
  const distanceLabel =
    typeof item.distanceKm === 'number'
      ? item.distanceKm < 0.1
        ? '< 0.1 km away'
        : `~${item.distanceKm} km away`
      : null;
  const startStr = item.availabilityStart ? String(item.availabilityStart).slice(0, 10) : '';
  const endStr = item.availabilityEnd ? String(item.availabilityEnd).slice(0, 10) : '';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:border-indigo-200">
      <Link
        to={`/items/${item.id}`}
        className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 block"
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={item.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-indigo-50 to-sky-50 text-indigo-700 font-semibold">
            <Package className="h-8 w-8" />
            <span className="text-sm">{item.category}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-indigo-700 shadow-xs backdrop-blur-xs">
            {item.category}
          </span>
          {showMatchScore && item.matchScore ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-900/90 px-3 py-1 text-xs font-semibold text-sky-200 shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              {item.matchScore}% Match
            </span>
          ) : null}
        </div>

        <div className="absolute right-3 top-3">
          <StatusBadge status={item.status} className="shadow-xs bg-white/95" />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2.5">
          <Link
            to={`/items/${item.id}`}
            className="text-[18px] leading-snug font-bold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-1"
          >
            {item.title}
          </Link>
          <StatusBadge status={item.condition} className="shrink-0" />
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 line-clamp-2 flex-1">
          {item.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-[13px] text-slate-500">
          <span className="inline-flex items-center gap-1.5 truncate max-w-[62%]">
            <MapPin className="h-4 w-4 text-indigo-500 shrink-0" />
            <span className="truncate font-medium text-slate-700">{locationText || 'Nearby'}</span>
          </span>
          {distanceLabel ? (
            <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 border border-sky-200 shrink-0">
              {distanceLabel}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium shrink-0">
              <Calendar className="h-4 w-4 text-sky-600" />
              Max {item.maxBorrowDays} days
            </span>
          )}
        </div>

        {distanceLabel ? (
          <div className="mt-2 flex items-center gap-1.5 text-[13px] text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            <span>Max borrow: {item.maxBorrowDays} days</span>
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-3 pt-1">
          {!isOwnerView ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                {ownerName.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-slate-800">{ownerName}</p>
                {item.ownerRating ? (
                  <p className="inline-flex items-center gap-0.5 text-xs text-slate-500">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {item.ownerRating}
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-500 truncate">
              {startStr && endStr ? `${startStr} → ${endStr}` : ''}
            </span>
          )}

          {onAction ? (
            <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={() => onAction(item)}>
              {actionLabel}
            </Button>
          ) : (
            <Link to={`/items/${item.id}`}>
              <Button size="sm" variant="outline" iconRight={ArrowRight}>
                {actionLabel}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
