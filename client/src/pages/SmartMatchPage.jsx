import { useEffect, useState } from 'react';
import {
  Crosshair,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { fetchRecommendations, matchItems } from '../api/aiService';
import {
  Button,
  CardSkeletonGrid,
  EmptyState,
  Input,
  MatchCard,
} from '../components';
import { ITEM_CATEGORIES } from '../constants/items';
import { useAuth } from '../context/useAuth';

const EXAMPLE_PROMPTS = [
  'I need a drill machine for two days near my location.',
  'Looking for a laptop for 5 days for a coding workshop.',
  'Need a mountain bicycle for 3 days near Indiranagar.',
  'Want a DSLR camera or projector for weekend event.',
];

const DURATION_OPTIONS = [
  { value: '', label: 'Auto-detect from query' },
  { value: '1', label: '1 day' },
  { value: '2', label: '2 days' },
  { value: '3', label: '3 days' },
  { value: '5', label: '5 days' },
  { value: '7', label: '7 days (1 week)' },
  { value: '14', label: '14 days (2 weeks)' },
];

export default function SmartMatchPage() {
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [cityInput, setCityInput] = useState(() => user?.city || '');
  const [areaInput, setAreaInput] = useState(() => user?.area || '');
  const [durationDays, setDurationDays] = useState('');
  const [coords, setCoords] = useState(null);
  const [geoMessage, setGeoMessage] = useState('');

  const [parsedQuery, setParsedQuery] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [alternatives, setAlternatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const effectiveLat =
    coords?.lat ?? (typeof user?.latitude === 'number' ? user.latitude : undefined);
  const effectiveLng =
    coords?.lng ?? (typeof user?.longitude === 'number' ? user.longitude : undefined);

  useEffect(() => {
    let active = true;

    fetchRecommendations({
      lat: effectiveLat,
      lng: effectiveLng,
    })
      .then((data) => {
        if (!active) return;
        setParsedQuery(data.parsedQuery || null);
        setRecommendations(data.recommendations || []);
        setAlternatives(data.alternatives || []);
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load initial recommendations.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [effectiveLat, effectiveLng]);

  const runSmartSearch = async (searchText, overrides = {}) => {
    const trimmed = String(searchText ?? query).trim();
    if (!trimmed) {
      setError('Please describe what item you are looking to borrow.');
      return;
    }

    const activeCategory =
      overrides.category !== undefined ? overrides.category : selectedCategory;
    const activeDuration =
      overrides.durationDays !== undefined ? overrides.durationDays : durationDays;

    setLoading(true);
    setError('');
    try {
      const data = await matchItems({
        query: trimmed,
        category: activeCategory || undefined,
        city: cityInput.trim() || undefined,
        area: areaInput.trim() || undefined,
        durationDays: activeDuration ? Number(activeDuration) : undefined,
        lat: effectiveLat,
        lng: effectiveLng,
      });
      setParsedQuery(data.parsedQuery || null);
      setRecommendations(data.recommendations || []);
      setAlternatives(data.alternatives || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to compute smart matches.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runSmartSearch(query);
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported in this browser.');
      return;
    }

    setGeoMessage('Detecting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
        setGeoMessage('GPS coordinates enabled for proximity scoring.');
      },
      () => {
        setGeoMessage('Location permission denied. Using your City & Area inputs instead.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-6">
      {/* Intelligent Search Header */}
      <section className="overflow-hidden rounded-3xl border border-indigo-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-sky-600 px-6 py-7 sm:px-8 sm:py-8 text-white">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-sky-100">
                <Sparkles className="h-3.5 w-3.5" />
                Intelligent Matching Engine
              </span>
              <h1 className="text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">
                Find the Best Neighborhood Match
              </h1>
              <p className="text-[15px] leading-relaxed text-indigo-100">
                Describe what you need in plain English. Our matching engine evaluates category fit
                (40%), proximity (25%), live availability (20%), and duration compatibility (15%).
              </p>
            </div>

            <div className="hidden lg:flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
              <div className="text-xs space-y-1.5 font-medium text-sky-50">
                <p className="font-bold uppercase tracking-wider text-white">Scoring Weights</p>
                <p>40% Item & Category • 25% Location</p>
                <p>20% Availability • 15% Duration</p>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Structured Inputs */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex-1">
              <Input
                label="What are you looking to borrow?"
                icon={Search}
                placeholder='e.g., "I need a drill machine for two days near my location."'
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setError('');
                }}
              />
            </div>
            <Button type="submit" size="lg" loading={loading} icon={Sparkles} className="shrink-0">
              Find Matches
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <Input
              label="Category (Optional)"
              as="select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">Auto-detect category</option>
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Input>

            <Input
              label="Borrow Duration"
              as="select"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.value || 'auto'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Input>

            <Input
              label="Neighborhood / Area"
              icon={MapPin}
              placeholder="e.g., Indiranagar"
              value={areaInput}
              onChange={(e) => setAreaInput(e.target.value)}
            />

            <div className="flex gap-2.5">
              <div className="flex-1">
                <Input
                  label="City"
                  placeholder="Bengaluru"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                />
              </div>
              <div className="self-end">
                <Button
                  type="button"
                  variant={effectiveLat !== undefined ? 'secondary' : 'outline'}
                  size="md"
                  icon={Crosshair}
                  onClick={handleUseLocation}
                  title="Use GPS location"
                >
                  {effectiveLat !== undefined ? 'GPS On' : 'GPS'}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
              Try an example:
            </span>
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuery(example);
                  setSelectedCategory('');
                  setDurationDays('');
                  runSmartSearch(example, { category: '', durationDays: '' });
                }}
                className="min-h-[38px] rounded-full border border-indigo-100 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer text-left"
              >
                {example}
              </button>
            ))}
          </div>

          {geoMessage ? (
            <p className="text-xs font-medium text-sky-700">{geoMessage}</p>
          ) : null}
        </form>
      </section>

      {/* Parsed Requirement Understanding */}
      {parsedQuery && parsedQuery.rawQuery ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Analyzed Search Intent
            </p>
            <span className="text-xs font-medium text-slate-500">
              Calculated dynamically by ShareCircle Matching Engine
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3.5 py-1.5 font-semibold text-indigo-800">
              <Tag className="h-4 w-4" />
              Item: {parsedQuery.itemName}
            </span>
            {parsedQuery.category ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3.5 py-1.5 font-semibold text-sky-800">
                <Layers className="h-4 w-4" />
                Category: {parsedQuery.category}
              </span>
            ) : null}
            {parsedQuery.durationDays ? (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 font-semibold text-emerald-800">
                Duration: {parsedQuery.durationDays} days
              </span>
            ) : null}
            <span className="rounded-full bg-slate-100 border border-slate-200 px-3.5 py-1.5 font-semibold text-slate-700">
              Location: {parsedQuery.location}
            </span>
            <span className="rounded-full bg-slate-100 border border-slate-200 px-3.5 py-1.5 font-semibold text-slate-700">
              Intent: {parsedQuery.intent}
            </span>
          </div>
        </section>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <CardSkeletonGrid count={3} columnsClass="sm:grid-cols-2 lg:grid-cols-3" />
      ) : (
        <>
          {/* Recommended Matches */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[22px] font-bold tracking-tight text-slate-900">
                {parsedQuery?.rawQuery ? 'Recommended Matches' : 'Smart Recommendations Nearby'}
              </h2>
              <span className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-sm font-semibold text-slate-700">
                {recommendations.length} match{recommendations.length === 1 ? '' : 'es'} found
              </span>
            </div>

            {recommendations.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {recommendations.map((entry) => (
                  <MatchCard key={entry.item.id} entry={entry} />
                ))}
              </div>
            ) : (
              <EmptyState
                image="/images/ui/empty-state.svg"
                imageAlt="No exact available matches found"
                title="No exact available matches found"
                description="No currently available listing matched that exact item and duration. Review suggested alternatives below or broaden your query."
              />
            )}
          </section>

          {/* Alternative Suggestions */}
          {alternatives.length > 0 ? (
            <section className="space-y-4 border-t border-slate-200 pt-8">
              <div>
                <h2 className="text-[22px] font-bold tracking-tight text-slate-900">
                  Alternative Suggestions
                </h2>
                <p className="mt-1 text-[15px] text-slate-500">
                  Available listings in the same or related categories near your neighborhood.
                </p>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {alternatives.map((entry) => (
                  <MatchCard key={entry.item.id} entry={entry} isAlternative />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
