import { useState } from 'react';
import { Star } from 'lucide-react';

const SIZES = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export default function StarRating({
  value = 0,
  onChange,
  readOnly = false,
  size = 'md',
  showValue = false,
  totalReviews,
}) {
  const [hoverValue, setHoverValue] = useState(0);
  const activeRating = !readOnly && hoverValue > 0 ? hoverValue : Number(value) || 0;
  const iconClass = SIZES[size] || SIZES.md;

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className="inline-flex items-center gap-1"
        onMouseLeave={() => !readOnly && setHoverValue(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= Math.round(activeRating);
          if (readOnly) {
            return (
              <Star
                key={star}
                className={`${iconClass} ${
                  filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                }`}
                aria-hidden="true"
              />
            );
          }

          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHoverValue(star)}
              onClick={() => onChange?.(star)}
              className="flex h-10 w-10 items-center justify-center rounded-xl transition-transform hover:scale-110 hover:bg-amber-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
            >
              <Star
                className={`${iconClass} ${
                  filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                }`}
              />
            </button>
          );
        })}
      </div>

      {showValue ? (
        <span className="text-[15px] font-bold text-slate-800">
          {Number(value || 0) > 0 ? Number(value).toFixed(1) : 'New'}
          {typeof totalReviews === 'number' ? (
            <span className="ml-1.5 text-sm font-medium text-slate-500">
              ({totalReviews} review{totalReviews === 1 ? '' : 's'})
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
