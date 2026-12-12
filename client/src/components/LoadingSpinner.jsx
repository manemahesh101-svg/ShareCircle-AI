export default function LoadingSpinner({ size = 'md', label = '', className = '' }) {
  const sizes = {
    sm: 'h-4 w-4 border-2',
    md: 'h-7 w-7 border-[3px]',
    lg: 'h-10 w-10 border-4',
  };

  return (
    <div className={`inline-flex items-center justify-center gap-2.5 ${className}`} role="status">
      <span
        className={`animate-spin rounded-full border-indigo-600 border-t-transparent ${sizes[size] || sizes.md}`}
        aria-hidden="true"
      />
      {label ? <span className="text-sm font-medium text-slate-600">{label}</span> : null}
    </div>
  );
}
