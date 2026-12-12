import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2, Clock, MapPin, Package, Sparkles } from 'lucide-react';
import Button from './Button';
import StatusBadge from './StatusBadge';

function getScoreTone(score) {
  if (score >= 80) {
    return {
      pill: 'bg-indigo-600 text-white',
      bar: 'bg-indigo-600',
      soft: 'bg-indigo-50 border-indigo-200 text-indigo-800',
      ring: 'border-indigo-500 text-indigo-700 bg-indigo-50',
    };
  }
  if (score >= 55) {
    return {
      pill: 'bg-sky-600 text-white',
      bar: 'bg-sky-500',
      soft: 'bg-sky-50 border-sky-200 text-sky-900',
      ring: 'border-sky-500 text-sky-700 bg-sky-50',
    };
  }
  return {
    pill: 'bg-amber-600 text-white',
    bar: 'bg-amber-500',
    soft: 'bg-amber-50 border-amber-200 text-amber-900',
    ring: 'border-amber-500 text-amber-700 bg-amber-50',
  };
}

export default function MatchCard({ entry, isAlternative = false }) {
  const { item, matchPercentage, scoreBreakdown, reason } = entry;
  const [imgError, setImgError] = useState(false);

  const imgSrc = !imgError ? item.images?.[0] : null;
  const startStr = String(item.availabilityStart || '').slice(0, 10);
  const endStr = String(item.availabilityEnd || '').slice(0, 10);
  const distanceLabel =
    typeof item.distanceKm === 'number'
      ? item.distanceKm < 0.1
        ? '< 0.1 km away'
        : `~${item.distanceKm} km away`
      : [item.area, item.city].filter(Boolean).join(', ') || 'Nearby';

  const tone = getScoreTone(matchPercentage);
  const reasonParts = String(reason || '')
    .split('•')
    .map((part) => part.trim())
    .filter(Boolean);

  const factors = scoreBreakdown
    ? [
        { label: 'Category', weight: '40%', val: scoreBreakdown.categorySimilarity },
        { label: 'Location', weight: '25%', val: scoreBreakdown.locationScore },
        { label: 'Availability', weight: '20%', val: scoreBreakdown.availabilityScore },
        { label: 'Duration', weight: '15%', val: scoreBreakdown.durationScore },
      ]
    : [];

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
        isAlternative
          ? 'border-sky-200 hover:border-sky-300'
          : 'border-slate-200/90 hover:border-indigo-300'
      }`}
    >
      <Link
        to={`/items/${item.id}`}
        className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 block"
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={item.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-indigo-50 to-sky-50 text-indigo-700">
            <Package className="h-8 w-8" />
            <span className="text-sm font-semibold">{item.category}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${tone.pill}`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {matchPercentage}% Match
          </span>
          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow-xs backdrop-blur-xs">
            {item.category}
          </span>
        </div>

        <div className="absolute right-3 top-3">
          <StatusBadge status={item.status} className="bg-white/95 shadow-xs" />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6 space-y-4">
        {/* Title + Condition + Score Bar */}
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <Link
              to={`/items/${item.id}`}
              className="text-[18px] leading-snug font-bold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-1"
            >
              {item.title}
            </Link>
            <StatusBadge status={item.condition} className="shrink-0" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-500">
                {isAlternative ? 'Alternative Match Score' : 'Overall Compatibility'}
              </span>
              <span className="tabular-nums text-indigo-700">{matchPercentage}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                style={{ width: `${Math.max(4, Math.min(100, matchPercentage))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Recommendation Reasons */}
        {reasonParts.length > 0 ? (
          <div className={`rounded-xl border p-3.5 space-y-1.5 ${tone.soft}`}>
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">
              Why It Is Recommended
            </p>
            <ul className="space-y-1">
              {reasonParts.map((part) => (
                <li key={part} className="flex items-start gap-1.5 text-[13px] font-medium leading-snug">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{part}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Weighted Score Breakdown */}
        {factors.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {factors.map((f) => (
              <div key={f.label} className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-600">
                    {f.label} <span className="text-slate-400">({f.weight})</span>
                  </span>
                  <span className="font-bold tabular-nums text-slate-900">{f.val}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${Math.max(0, Math.min(100, f.val))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {/* Item Metadata */}
        <div className="space-y-2 border-t border-slate-100 pt-3.5 text-[13px] text-slate-600 flex-1">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-indigo-500 shrink-0" />
            <span className="truncate font-medium">{distanceLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-sky-600 shrink-0" />
            <span>
              Available {startStr} to {endStr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>Max borrow: {item.maxBorrowDays} days</span>
          </div>
        </div>

        <Link to={`/items/${item.id}`} className="pt-1 block">
          <Button size="md" className="w-full" iconRight={ArrowRight}>
            View Details
          </Button>
        </Link>
      </div>
    </article>
  );
}
