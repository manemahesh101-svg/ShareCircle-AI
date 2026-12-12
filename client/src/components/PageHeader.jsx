import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function PageHeader({
  title,
  subtitle,
  eyebrow,
  backTo,
  backLabel = 'Back',
  actions,
  className = '',
}) {
  return (
    <div className={`space-y-3 ${className}`}>
      {backTo ? (
        <Link
          to={backTo}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl px-2 -ml-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-indigo-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </Link>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          {eyebrow ? (
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">{eyebrow}</p>
          ) : null}
          <h1 className="text-[28px] leading-[1.2] font-extrabold tracking-tight text-slate-900 sm:text-[34px]">
            {title}
          </h1>
          {subtitle ? (
            <p className="max-w-2xl text-[15px] leading-relaxed text-slate-500">{subtitle}</p>
          ) : null}
        </div>

        {actions ? <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div> : null}
      </div>
    </div>
  );
}
