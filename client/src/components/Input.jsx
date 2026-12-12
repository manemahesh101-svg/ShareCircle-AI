import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function Input({
  label,
  id,
  as = 'input',
  type = 'text',
  icon: Icon,
  error,
  helperText,
  showPasswordToggle,
  className = '',
  containerClassName = '',
  children,
  ...props
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const inputId = id || props.name;
  const isPasswordField = as === 'input' && type === 'password';
  const hasPasswordToggle = showPasswordToggle ?? isPasswordField;
  const effectiveType = isPasswordField && passwordVisible ? 'text' : type;

  const baseControlClasses = `w-full rounded-xl border bg-white text-[15px] text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 disabled:bg-slate-100 disabled:text-slate-500 ${
    error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-300 hover:border-slate-400'
  } ${Icon && as === 'input' ? 'pl-11' : 'pl-3.5'} ${
    hasPasswordToggle ? 'pr-12' : 'pr-3.5'
  } ${as === 'textarea' ? 'py-3 min-h-[108px] leading-relaxed' : 'min-h-[44px] py-2.5'}`;

  return (
    <div className={`space-y-1.5 ${containerClassName}`}>
      {label ? (
        <label htmlFor={inputId} className="block text-sm font-semibold text-slate-700">
          {label}
        </label>
      ) : null}

      <div className="relative">
        {Icon && as === 'input' ? (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400"
            aria-hidden="true"
          />
        ) : null}

        {as === 'textarea' ? (
          <textarea id={inputId} className={`${baseControlClasses} ${className}`} {...props} />
        ) : as === 'select' ? (
          <select id={inputId} className={`${baseControlClasses} ${className}`} {...props}>
            {children}
          </select>
        ) : (
          <input
            id={inputId}
            type={effectiveType}
            className={`${baseControlClasses} ${className}`}
            {...props}
          />
        )}

        {hasPasswordToggle ? (
          <button
            type="button"
            onClick={() => setPasswordVisible((prev) => !prev)}
            className="absolute right-1 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
          >
            {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="text-[13px] font-medium text-rose-600">{error}</p>
      ) : helperText ? (
        <p className="text-[13px] text-slate-500">{helperText}</p>
      ) : null}
    </div>
  );
}

export { Input as FormInput };
