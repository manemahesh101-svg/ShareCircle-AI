export default function CategoryFilter({
  categories = [],
  selected,
  onSelect,
  className = '',
}) {
  return (
    <div className={`flex flex-wrap gap-2.5 ${className}`} role="group" aria-label="Filter by category">
      {categories.map((category) => {
        const active = selected === category;
        return (
          <button
            key={category}
            type="button"
            onClick={() => onSelect?.(category)}
            aria-pressed={active}
            className={`min-h-[40px] rounded-full px-4 py-2 text-sm font-semibold transition-all duration-150 cursor-pointer ${
              active
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700'
            }`}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}
