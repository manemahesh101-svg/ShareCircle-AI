import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bike,
  CheckCircle2,
  Cpu,
  Dumbbell,
  Home,
  Laptop,
  MapPin,
  Package,
  Repeat,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
} from 'lucide-react';
import { fetchItems } from '../api/itemService';
import {
  Button,
  CardSkeletonGrid,
  EmptyState,
  ItemCard,
} from '../components';

const STEPS = [
  {
    step: '01',
    title: 'List or Discover Nearby',
    description:
      'Share power tools, laptops, cameras, or weekend gear you rarely use—or browse items within walking distance.',
    icon: MapPin,
  },
  {
    step: '02',
    title: 'Send & Approve Requests',
    description:
      'Pick your borrow dates, include a quick pickup note, and let owners accept cleanly with automatic booking protection.',
    icon: Repeat,
  },
  {
    step: '03',
    title: 'Return & Rate Neighbors',
    description:
      'Coordinate returns with tracked expected dates and build lasting neighborhood trust through mutual 5-star reviews.',
    icon: Star,
  },
];

const CATEGORY_TILES = [
  { name: 'Tools', icon: Wrench },
  { name: 'Electronics', icon: Cpu },
  { name: 'Laptops', icon: Laptop },
  { name: 'Books', icon: BookOpen },
  { name: 'Bicycles', icon: Bike },
  { name: 'Sports Equipment', icon: Dumbbell },
  { name: 'Home Appliances', icon: Home },
  { name: 'Other', icon: Package },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [featuredItems, setFeaturedItems] = useState([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  useEffect(() => {
    let active = true;

    fetchItems({ page: 1, limit: 3, availableOnly: 'true' })
      .then((data) => {
        if (active) {
          setFeaturedItems(data.items || []);
        }
      })
      .catch(() => {
        if (active) setFeaturedItems([]);
      })
      .finally(() => {
        if (active) setLoadingFeatured(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(224,231,255,0.65),_transparent_48%),radial-gradient(circle_at_bottom_left,_rgba(224,242,254,0.65),_transparent_42%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                Intelligent Neighborhood Sharing
              </span>

              <h1 className="mt-5 text-[34px] leading-[1.12] font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[52px]">
                Borrow what you need from{' '}
                <span className="text-indigo-600">neighbors you trust.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                ShareCircle AI helps local communities share drills, laptops, cameras, bicycles,
                books, and everyday gear—powered by smart proximity matching and verified neighbor
                reviews.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link to="/marketplace">
                  <Button size="lg" iconRight={ArrowRight}>
                    Explore Marketplace
                  </Button>
                </Link>
                <Link to="/smart-match">
                  <Button variant="secondary" size="lg" icon={Sparkles}>
                    Find Matches with AI
                  </Button>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-200/80 pt-6 text-sm font-medium text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Zero rental fees
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  Verified neighbor reviews
                </span>
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-sky-600" />
                  Smart proximity scoring
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-3xl border border-slate-200/90 bg-white p-3 shadow-xl shadow-indigo-950/5">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100">
                  <img
                    src="/images/ui/hero-sharing.jpg"
                    alt="Neighbors smiling and exchanging a cordless drill on a sunny porch"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4 rounded-2xl border border-white/80 bg-white/95 p-3.5 sm:p-4 shadow-lg backdrop-blur-md">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                          Smart Match Engine
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900">
                          “Cordless drill for two days near my area”
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                        <Sparkles className="h-3.5 w-3.5" />
                        Dynamic Match %
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Categories Quick Navigation */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Browse Categories
            </p>
            <h2 className="mt-1 text-[22px] sm:text-2xl font-bold tracking-tight text-slate-900">
              What neighbors are sharing locally
            </h2>
          </div>
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Browse all categories
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORY_TILES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.name}
                to={`/marketplace?category=${encodeURIComponent(cat.name)}`}
                className="group flex min-h-[96px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-2xs transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-slate-700 group-hover:text-indigo-700">
                  {cat.name}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Why ShareCircle AI + Visual Diagram */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="grid items-center lg:grid-cols-12">
            <div className="p-6 sm:p-10 lg:col-span-7 space-y-5">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Why ShareCircle AI
              </p>
              <h2 className="text-[24px] sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight">
                Hyperlocal borrowing built with structure, transparency, and trust
              </h2>
              <p className="text-[15px] leading-relaxed text-slate-600 sm:text-base">
                Most household drills, projectors, cameras, and bicycles sit idle over 90% of the
                year. ShareCircle AI replaces expensive one-time purchases with structured borrowing
                calendars, smart match recommendations, mutual return confirmations, and community
                reviews.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="rounded-2xl bg-indigo-50/80 p-3.5">
                  <p className="text-xl font-extrabold text-indigo-700">40%</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">Item & Category</p>
                </div>
                <div className="rounded-2xl bg-sky-50/80 p-3.5">
                  <p className="text-xl font-extrabold text-sky-700">25%</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">Location Score</p>
                </div>
                <div className="rounded-2xl bg-emerald-50/80 p-3.5">
                  <p className="text-xl font-extrabold text-emerald-700">20%</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">Availability</p>
                </div>
                <div className="rounded-2xl bg-amber-50/80 p-3.5">
                  <p className="text-xl font-extrabold text-amber-700">15%</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">Duration Fit</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-indigo-50/40 p-6 sm:p-8 flex items-center justify-center border-t lg:border-t-0 lg:border-l border-slate-100">
              <img
                src="/images/ui/dashboard-banner.jpg"
                alt="Connected neighborhood houses sharing laptops, cameras, drills, and bicycles"
                className="w-full max-w-md rounded-2xl border border-indigo-100 shadow-sm object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">How It Works</p>
          <h2 className="mt-2 text-[24px] sm:text-3xl font-bold tracking-tight text-slate-900">
            Three simple steps to borrow or share
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs transition-all hover:border-indigo-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-extrabold text-sky-600">{item.step}</span>
                </div>
                <h3 className="mt-5 text-[19px] font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Items */}
      <section className="border-t border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Featured Nearby
              </p>
              <h2 className="mt-1.5 text-[24px] sm:text-3xl font-bold tracking-tight text-slate-900">
                Popular items ready to borrow
              </h2>
            </div>
            <Link to="/marketplace">
              <Button variant="outline" size="md" iconRight={ArrowRight}>
                View All Items
              </Button>
            </Link>
          </div>

          <div className="mt-8">
            {loadingFeatured ? (
              <CardSkeletonGrid count={3} columnsClass="sm:grid-cols-2 lg:grid-cols-3" />
            ) : featuredItems.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featuredItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    actionLabel="View Details"
                    onAction={() => navigate(`/items/${item.id}`)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                image="/images/ui/empty-state.svg"
                imageAlt="No community listings available yet"
                title="No community listings yet"
                description="Be the first neighbor to list an item and kick off local sharing."
                actionLabel="Get Started"
                onAction={() => navigate('/register')}
              />
            )}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-sky-600 px-6 py-12 text-center text-white shadow-lg sm:px-12 sm:py-16">
          <h2 className="text-[26px] sm:text-3xl font-extrabold tracking-tight">
            Ready to start sharing in your neighborhood?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-indigo-100">
            Create your account in seconds, list an item from home, or send your first borrow
            request today.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link to="/register">
              <Button
                size="lg"
                className="bg-white text-indigo-700 hover:bg-indigo-50 shadow-sm"
              >
                Create Free Account
              </Button>
            </Link>
            <Link to="/dashboard">
              <Button
                size="lg"
                variant="outline"
                className="border-white/50 bg-transparent text-white hover:bg-white/10"
              >
                Open Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
