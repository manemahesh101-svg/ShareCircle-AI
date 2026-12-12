import { Link } from 'react-router-dom';

const TONE_MAP = {
  indigo: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
  sky: 'bg-sky-50 text-sky-600 ring-1 ring-sky-100',
  amber: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
  emerald: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
};

export default function DashboardStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'indigo',
  to,
  loading = false,
}) {
  const content = (
    <div className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">{label}</p>
        {Icon ? (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              TONE_MAP[tone] || TONE_MAP.indigo
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        <p className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-[34px]">
          {loading ? '—' : value}
        </p>
        {hint ? (
          <p className="mt-1.5 text-[13px] font-medium text-slate-500 group-hover:text-indigo-600 transition-colors">
            {hint} →
          </p>
        ) : null}
      </div>
    </div>
  );

  return to ? (
    <Link to={to} className="block h-full">
      {content}
    </Link>
  ) : (
    content
  );
}
