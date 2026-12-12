import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Inbox,
  Package,
  PackagePlus,
  Plus,
  Send,
  Sparkles,
  UserCircle,
} from 'lucide-react';
import { fetchMyItems } from '../api/itemService';
import { fetchRecommendations } from '../api/aiService';
import { fetchReceivedRequests, fetchSentRequests } from '../api/requestService';
import {
  fetchBorrowedTransactions,
  fetchTransactionHistory,
} from '../api/transactionService';
import {
  Button,
  CardSkeletonGrid,
  DashboardStatCard,
  EmptyState,
  ItemCard,
  ListSkeleton,
  StatusBadge,
} from '../components';
import { useAuth } from '../context/useAuth';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [counts, setCounts] = useState({
    myListings: 0,
    activeBorrowings: 0,
    pendingRequests: 0,
    completedExchanges: 0,
  });
  const [myPreviewItems, setMyPreviewItems] = useState([]);
  const [recentRequests, setRecentRequests] = useState([]);
  const [nearbyItems, setNearbyItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      fetchMyItems({ page: 1, limit: 3 }),
      fetchBorrowedTransactions({ page: 1, limit: 20 }),
      fetchReceivedRequests({ page: 1, limit: 5, status: 'PENDING' }),
      fetchSentRequests({ page: 1, limit: 5, status: 'PENDING' }),
      fetchTransactionHistory({ page: 1, limit: 20 }),
      fetchRecommendations(),
    ])
      .then(([myItemsData, borrowedData, receivedData, sentData, historyData, recData]) => {
        if (!active) return;

        const activeBorrows = (borrowedData.transactions || []).filter((tx) =>
          ['SCHEDULED', 'ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'].includes(tx.status)
        ).length;

        const completedCount = (historyData.transactions || []).filter(
          (tx) => tx.status === 'COMPLETED'
        ).length;

        const pendingReceived = receivedData.pagination?.total || 0;
        const pendingSent = sentData.pagination?.total || 0;

        setCounts({
          myListings: myItemsData.pagination?.total || 0,
          activeBorrowings: activeBorrows,
          pendingRequests: pendingReceived + pendingSent,
          completedExchanges: completedCount,
        });

        setMyPreviewItems(myItemsData.items || []);

        const combined = [
          ...(receivedData.requests || []).map((r) => ({ ...r, direction: 'Received' })),
          ...(sentData.requests || []).map((r) => ({ ...r, direction: 'Sent' })),
        ].slice(0, 5);
        setRecentRequests(combined);

        const recItems = (recData.recommendations || [])
          .slice(0, 2)
          .map((entry) => ({
            ...entry.item,
            matchScore: entry.matchPercentage,
          }));
        setNearbyItems(recItems);
      })
      .catch(() => {
        // Keep dashboard resilient if a secondary call fails
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const stats = [
    {
      label: 'My Listed Items',
      value: counts.myListings,
      hint: 'Manage shared listings',
      icon: Package,
      tone: 'indigo',
      to: '/my-listings',
    },
    {
      label: 'Pending Requests',
      value: counts.pendingRequests,
      hint: 'Incoming & outgoing',
      icon: Clock,
      tone: 'amber',
      to: '/received-requests',
    },
    {
      label: 'Active Borrowings',
      value: counts.activeBorrowings,
      hint: 'Active & scheduled',
      icon: ArrowLeftRight,
      tone: 'sky',
      to: '/my-borrowings',
    },
    {
      label: 'Completed Exchanges',
      value: counts.completedExchanges,
      hint: 'Returned & reviewed',
      icon: CheckCircle2,
      tone: 'emerald',
      to: '/my-borrowings',
    },
  ];

  const shortcuts = [
    { to: '/add-item', label: 'Add Item', icon: PackagePlus },
    { to: '/smart-match', label: 'Find Matches', icon: Sparkles },
    { to: '/received-requests', label: 'Received Requests', icon: Inbox },
    { to: '/sent-requests', label: 'Sent Requests', icon: Send },
    { to: '/profile', label: 'Profile & Trust', icon: UserCircle },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="overflow-hidden rounded-3xl border border-indigo-200/80 bg-gradient-to-r from-indigo-700 via-indigo-600 to-sky-600 text-white shadow-md">
        <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-sky-100">
              {user ? `${user.area}, ${user.city}` : 'Neighborhood Overview'}
            </span>
            <h1 className="text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">
              Welcome back, {user?.name || 'Neighbor'}
            </h1>
            <p className="max-w-2xl text-[15px] leading-relaxed text-indigo-100">
              Manage your neighborhood listings, respond to borrowing requests quickly, and discover
              nearby items tailored to your schedule.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/add-item">
                <Button size="md" icon={Plus} className="bg-white text-indigo-700 hover:bg-indigo-50">
                  List an Item
                </Button>
              </Link>
              <Link to="/marketplace">
                <Button
                  size="md"
                  variant="outline"
                  icon={Compass}
                  className="border-white/50 bg-transparent text-white hover:bg-white/10"
                >
                  Browse Marketplace
                </Button>
              </Link>
              <Link to="/smart-match">
                <Button
                  size="md"
                  variant="outline"
                  icon={Sparkles}
                  className="border-white/40 bg-white/10 text-white hover:bg-white/20"
                >
                  Find Matches
                </Button>
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex lg:col-span-4 justify-end">
            <img
              src="/images/ui/dashboard-banner.jpg"
              alt="Neighborhood sharing hub illustration"
              className="w-full max-w-[260px] rounded-2xl border border-white/25 bg-white/95 object-cover shadow-lg"
            />
          </div>
        </div>
      </section>

      {/* 4 Summary Stat Cards */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <DashboardStatCard key={stat.label} {...stat} loading={loading} />
        ))}
      </section>

      {/* Quick Navigation Shortcuts */}
      <section className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
          Quick Actions:
        </span>
        {shortcuts.map((shortcut) => {
          const Icon = shortcut.icon;
          return (
            <Link key={shortcut.to} to={shortcut.to}>
              <Button variant="outline" size="sm" icon={Icon}>
                {shortcut.label}
              </Button>
            </Link>
          );
        })}
      </section>

      {/* Main Content Split: Pending Activity + Smart Recommendations */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-[21px] font-bold text-slate-900">Recent Requests</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pending approvals and sent requests</p>
            </div>
            <Link
              to="/received-requests"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 shrink-0"
            >
              View all →
            </Link>
          </div>

          <div className="mt-4 flex-1">
            {loading ? (
              <ListSkeleton count={3} />
            ) : recentRequests.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {recentRequests.map((req) => (
                  <Link
                    key={`${req.direction}-${req.id}`}
                    to={`/requests/${req.id}`}
                    className="block py-3.5 first:pt-1 last:pb-1 hover:bg-slate-50 rounded-xl px-2.5 -mx-2.5 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[15px] font-semibold text-slate-800 line-clamp-1">
                        <span className="text-indigo-600">{req.direction}:</span>{' '}
                        {req.item?.title || `Item #${req.itemId}`}
                      </p>
                      <StatusBadge status={req.status} className="shrink-0" />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {String(req.startDate).slice(0, 10)} → {String(req.endDate).slice(0, 10)}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  No pending borrowing requests right now.
                </p>
                <Link to="/marketplace" className="inline-block">
                  <Button size="sm" variant="secondary" iconRight={ArrowRight}>
                    Explore Items
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              <h2 className="text-[21px] font-bold text-slate-900">Smart Recommendations</h2>
            </div>
            <Link
              to="/smart-match"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Open Find Matches →
            </Link>
          </div>

          {loading ? (
            <CardSkeletonGrid count={2} columnsClass="sm:grid-cols-2" />
          ) : nearbyItems.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {nearbyItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  showMatchScore
                  actionLabel="View Details"
                  onAction={() => navigate(`/items/${item.id}`)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              image="/images/ui/empty-state.svg"
              imageAlt="No recommendations available yet"
              title="No neighbor listings nearby yet"
              description="Check the Marketplace or list your own items to begin exchanging with neighbors."
              actionLabel="Explore Marketplace"
              onAction={() => navigate('/marketplace')}
            />
          )}
        </section>
      </div>

      {/* Listing Previews */}
      <section className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[21px] font-bold text-slate-900">Your Listing Previews</h2>
            <p className="text-sm text-slate-500">Quick overview of items you share with neighbors</p>
          </div>
          <Link to="/my-listings">
            <Button variant="outline" size="sm" iconRight={ArrowRight}>
              Manage All Listings
            </Button>
          </Link>
        </div>

        {loading ? (
          <CardSkeletonGrid count={3} columnsClass="sm:grid-cols-2 lg:grid-cols-3" />
        ) : myPreviewItems.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {myPreviewItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                isOwnerView
                actionLabel="Manage"
                onAction={() => navigate(`/items/${item.id}`)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            image="/images/ui/empty-state.svg"
            imageAlt="No listed items yet"
            title="You haven't listed any items yet"
            description="Share unused drills, laptops, books, or sports gear with trusted neighbors nearby."
            actionLabel="Create Your First Listing"
            onAction={() => navigate('/add-item')}
          />
        )}
      </section>
    </div>
  );
}
