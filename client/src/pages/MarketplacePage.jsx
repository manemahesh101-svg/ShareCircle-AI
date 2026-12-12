import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { fetchItems } from '../api/itemService';
import {
  Button,
  CardSkeletonGrid,
  CategoryFilter,
  EmptyState,
  Input,
  ItemCard,
  PageHeader,
  SearchBar,
} from '../components';
import { ITEM_CATEGORIES, ITEM_CONDITIONS } from '../constants/items';
import { useAuth } from '../context/useAuth';

const FILTER_CATEGORIES = ['All', ...ITEM_CATEGORIES];
const RADIUS_OPTIONS = [
  { value: '', label: 'Any distance' },
  { value: '2', label: 'Within 2 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
  { value: '25', label: 'Within 25 km' },
  { value: '50', label: 'Within 50 km' },
];

export default function MarketplacePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category');
  const resolvedInitialCategory =
    initialCat && ITEM_CATEGORIES.includes(initialCat) ? initialCat : 'All';

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(resolvedInitialCategory);
  const [selectedCondition, setSelectedCondition] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [availableFrom, setAvailableFrom] = useState('');
  const [availableTo, setAvailableTo] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [radiusKm, setRadiusKm] = useState('');
  const [coords, setCoords] = useState(() =>
    typeof user?.latitude === 'number' && typeof user?.longitude === 'number'
      ? { lat: user.latitude, lng: user.longitude }
      : null
  );
  const [geoStatus, setGeoStatus] = useState('');

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const effectiveLat =
    coords?.lat ?? (typeof user?.latitude === 'number' ? user.latitude : null);
  const effectiveLng =
    coords?.lng ?? (typeof user?.longitude === 'number' ? user.longitude : null);
  const hasEffectiveCoords = effectiveLat !== null && effectiveLng !== null;

  const loadMarketplace = useCallback(async () => {
    if (availableFrom && availableTo && new Date(availableTo) < new Date(availableFrom)) {
      setError('Availability "To" date must be on or after the "From" date.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await fetchItems({
        page,
        limit: 9,
        search: searchQuery.trim() || undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        condition: selectedCondition !== 'ALL' ? selectedCondition : undefined,
        city: cityFilter.trim() || undefined,
        area: areaFilter.trim() || undefined,
        availableOnly: onlyAvailable ? 'true' : undefined,
        availableFrom: availableFrom || undefined,
        availableTo: availableTo || undefined,
        sort: sortBy,
        lat: hasEffectiveCoords ? effectiveLat : undefined,
        lng: hasEffectiveCoords ? effectiveLng : undefined,
        radiusKm: hasEffectiveCoords && radiusKm ? radiusKm : undefined,
      });

      setItems(data.items || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load marketplace items.');
    } finally {
      setLoading(false);
    }
  }, [
    page,
    searchQuery,
    selectedCategory,
    selectedCondition,
    cityFilter,
    areaFilter,
    onlyAvailable,
    availableFrom,
    availableTo,
    sortBy,
    hasEffectiveCoords,
    effectiveLat,
    effectiveLng,
    radiusKm,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMarketplace();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadMarketplace]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser location is not supported. Use City and Area filters instead.');
      return;
    }

    setGeoStatus('Detecting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: Number(position.coords.latitude.toFixed(4)),
          lng: Number(position.coords.longitude.toFixed(4)),
        });
        setSortBy('nearest');
        setPage(1);
        setGeoStatus('Using your approximate location for distance sorting.');
      },
      () => {
        setGeoStatus('Location permission denied. Filter by City and Area instead.');
      },
      { timeout: 8000 }
    );
  };

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setPage(1);
    if (category === 'All') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', category);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedCondition('ALL');
    setCityFilter('');
    setAreaFilter('');
    setOnlyAvailable(true);
    setAvailableFrom('');
    setAvailableTo('');
    setSortBy('recent');
    setRadiusKm('');
    setPage(1);
    setError('');
    if (searchParams.has('category')) {
      searchParams.delete('category');
      setSearchParams(searchParams, { replace: true });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Neighborhood Marketplace"
        title="Discover Items Nearby"
        subtitle="Browse physical items shared by trusted neighbors filtered by category, area, dates, and distance."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-2xs">
              Showing <strong className="text-slate-900">{items.length}</strong> of{' '}
              <strong className="text-slate-900">{pagination.total}</strong> items
            </span>
            <Button
              variant="secondary"
              size="md"
              icon={Sparkles}
              onClick={() => navigate('/smart-match')}
            >
              Find Matches AI
            </Button>
          </div>
        }
      />

      {/* Discovery Filters Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="grid gap-3.5 md:grid-cols-12 items-center">
          <div className="md:col-span-5">
            <SearchBar
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              onClear={() => {
                setSearchQuery('');
                setPage(1);
              }}
              placeholder="Search drills, laptops, bikes, cameras..."
              ariaLabel="Search marketplace items"
            />
          </div>

          <div className="md:col-span-2">
            <Input
              icon={MapPin}
              placeholder="City"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="md:col-span-2">
            <Input
              icon={MapPin}
              placeholder="Area"
              value={areaFilter}
              onChange={(e) => {
                setAreaFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="md:col-span-3">
            <Input
              as="select"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              aria-label="Sort listings"
            >
              <option value="recent">Sort: Recently Added</option>
              <option value="nearest">Sort: Nearest Location</option>
            </Input>
          </div>
        </div>

        <CategoryFilter
          categories={FILTER_CATEGORIES}
          selected={selectedCategory}
          onSelect={handleCategorySelect}
        />

        {/* Secondary Filters */}
        <div className="grid gap-3.5 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <Input
            label="Condition"
            as="select"
            value={selectedCondition}
            onChange={(e) => {
              setSelectedCondition(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Conditions</option>
            {ITEM_CONDITIONS.map((cond) => (
              <option key={cond.value} value={cond.value}>
                {cond.label}
              </option>
            ))}
          </Input>

          <Input
            label="Available From"
            type="date"
            value={availableFrom}
            onChange={(e) => {
              setAvailableFrom(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="Available To"
            type="date"
            value={availableTo}
            onChange={(e) => {
              setAvailableTo(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="Nearby Radius"
            as="select"
            value={radiusKm}
            disabled={!hasEffectiveCoords}
            onChange={(e) => {
              setRadiusKm(e.target.value);
              setPage(1);
            }}
            helperText={!hasEffectiveCoords ? 'Enable location to filter by km' : undefined}
          >
            {RADIUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'any'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Input>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              size="md"
              variant="secondary"
              icon={Crosshair}
              onClick={handleUseMyLocation}
              className="flex-1"
            >
              {hasEffectiveCoords ? 'Refresh GPS' : 'Use Location'}
            </Button>
            <Button
              type="button"
              size="md"
              variant="outline"
              icon={RotateCcw}
              onClick={resetAllFilters}
            >
              Reset
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
          <label className="inline-flex min-h-[40px] items-center gap-2.5 font-medium text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => {
                setOnlyAvailable(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            <span>Show only currently available items</span>
          </label>

          <div className="flex items-center gap-2 text-[13px] text-slate-500">
            <ArrowUpDown className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>
              {geoStatus ||
                (hasEffectiveCoords
                  ? 'Approximate distance active (exact addresses stay private)'
                  : 'Use location or City/Area filters for nearby results')}
            </span>
          </div>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {/* Item Results */}
      {loading ? (
        <CardSkeletonGrid count={6} columnsClass="sm:grid-cols-2 lg:grid-cols-3" />
      ) : items.length > 0 ? (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                actionLabel="View Details"
                onAction={() => navigate(`/items/${item.id}`)}
              />
            ))}
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
              <Button
                size="sm"
                variant="outline"
                icon={ChevronLeft}
                disabled={!pagination.hasPrevPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm font-medium text-slate-600">
                Page <strong className="text-slate-900">{pagination.page}</strong> of{' '}
                <strong className="text-slate-900">{pagination.totalPages}</strong>
              </span>
              <Button
                size="sm"
                variant="outline"
                iconRight={ChevronRight}
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          image="/images/ui/empty-state.svg"
          imageAlt="No matching items found"
          title="No matching items found"
          description="Try expanding your search radius, choosing another category, or resetting all filters."
          actionLabel="Reset All Filters"
          onAction={resetAllFilters}
        />
      )}
    </div>
  );
}
