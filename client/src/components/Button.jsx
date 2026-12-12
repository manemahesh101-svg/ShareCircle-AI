import LoadingSpinner from './LoadingSpinner';

const VARIANT_CLASSES = {
  primary:
    'bg-indigo-600 text-white hover:bg-indigo-700 active:bg-indigo-800 shadow-sm hover:shadow focus-visible:ring-indigo-500',
  secondary:
    'bg-sky-50 text-indigo-700 border border-sky-200 hover:bg-sky-100 hover:border-sky-300 focus-visible:ring-sky-400',
  outline:
    'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:border-slate-400 shadow-2xs focus-visible:ring-indigo-500',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-400',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 shadow-sm focus-visible:ring-rose-500',
};

const SIZE_CLASSES = {
  sm: 'min-h-[40px] px-4 py-2 text-sm rounded-xl gap-2',
  md: 'min-h-[44px] px-5 py-2.5 text-[15px] rounded-xl gap-2',
  lg: 'min-h-[48px] px-6 py-3 text-base rounded-xl gap-2.5',
  icon: 'min-h-[40px] min-w-[40px] h-10 w-10 p-0 rounded-xl',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-55 disabled:pointer-events-none cursor-pointer select-none ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading ? (
        <LoadingSpinner size="sm" />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
      {children}
      {!loading && IconRight ? (
        <IconRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
    </button>
  );
}

export function PrimaryButton({ size = 'md', ...props }) {
  return <Button variant="primary" size={size} {...props} />;
}

export function SecondaryButton({ size = 'md', ...props }) {
  return <Button variant="secondary" size={size} {...props} />;
}
