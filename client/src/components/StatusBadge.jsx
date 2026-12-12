const STATUS_MAP = {
  AVAILABLE: { label: 'Available', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  BORROWED: { label: 'Borrowed', classes: 'bg-sky-50 text-sky-700 border-sky-200' },
  UNAVAILABLE: { label: 'Unavailable', classes: 'bg-slate-100 text-slate-600 border-slate-200' },
  PENDING: { label: 'Pending', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  ACCEPTED: { label: 'Accepted', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Rejected', classes: 'bg-rose-50 text-rose-700 border-rose-200' },
  CANCELLED: { label: 'Cancelled', classes: 'bg-slate-100 text-slate-600 border-slate-200' },
  SCHEDULED: { label: 'Scheduled', classes: 'bg-sky-50 text-sky-700 border-sky-200' },
  ACTIVE: { label: 'Active', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  RETURN_REQUESTED: {
    label: 'Return Requested',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  COMPLETED: { label: 'Completed', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RETURNED: { label: 'Returned', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  OVERDUE: { label: 'Overdue', classes: 'bg-rose-50 text-rose-700 border-rose-200' },
  NEW: { label: 'New', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  LIKE_NEW: { label: 'Like New', classes: 'bg-sky-50 text-sky-700 border-sky-200' },
  GOOD: { label: 'Good', classes: 'bg-slate-100 text-slate-700 border-slate-200' },
  FAIR: { label: 'Fair', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || '').toUpperCase();
  const entry = STATUS_MAP[key] || {
    label: status || 'Unknown',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${entry.classes} ${className}`}
    >
      {entry.label}
    </span>
  );
}
