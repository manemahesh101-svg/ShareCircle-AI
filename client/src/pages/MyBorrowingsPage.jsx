import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  RotateCcw,
  Star,
} from 'lucide-react';
import {
  cancelTransaction,
  confirmTransactionReturn,
  fetchActiveTransactions,
  fetchBorrowedTransactions,
  fetchLentTransactions,
  fetchTransactionHistory,
  requestTransactionReturn,
} from '../api/transactionService';
import {
  Button,
  EmptyState,
  ListSkeleton,
  PageHeader,
  StatusBadge,
} from '../components';
import ReviewModal from '../components/ReviewModal';
import { useAuth } from '../context/useAuth';

const VIEW_TABS = [
  { id: 'borrowed', label: 'My Borrowings' },
  { id: 'lent', label: 'Items Lent by Me' },
  { id: 'active', label: 'Active Transactions' },
  { id: 'history', label: 'Borrowing History' },
];

export default function MyBorrowingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('borrowed');
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [reviewTx, setReviewTx] = useState(null);

  const refresh = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const fetcherMap = {
      borrowed: fetchBorrowedTransactions,
      lent: fetchLentTransactions,
      active: fetchActiveTransactions,
      history: fetchTransactionHistory,
    };

    const fetcher = fetcherMap[activeTab] || fetchBorrowedTransactions;

    fetcher({ page, limit: 8 })
      .then((data) => {
        if (!active) return;
        setTransactions(data.transactions || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load transactions.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, page, refreshTick]);

  const handleAction = async (txId, actionFn) => {
    setBusyId(txId);
    setError('');
    try {
      await actionFn(txId);
      refresh();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update transaction.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exchange Lifecycle"
        title="Transactions & Returns"
        subtitle="Track borrowed items, items lent to neighbors, expected return dates, and full history."
      />

      {/* View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap gap-2">
          {VIEW_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setActiveTab(tab.id);
                  setPage(1);
                }}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="text-sm font-medium text-slate-500">
          Total: <strong className="text-slate-900">{pagination.total}</strong>
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <ListSkeleton count={4} />
      ) : transactions.length > 0 ? (
        <>
          <div className="space-y-4">
            {transactions.map((tx) => {
              const isBorrower = user?.id === tx.borrowerId;
              const isOwner = user?.id === tx.ownerId;
              const borrowDate = String(tx.borrowDate || '').slice(0, 10);
              const expectedReturn = String(tx.expectedReturnDate || '').slice(0, 10);
              const actualReturn = tx.actualReturnDate
                ? String(tx.actualReturnDate).slice(0, 10)
                : null;
              const isBusy = busyId === tx.id;
              const counterpart = isBorrower ? tx.owner : tx.borrower;
              const userReview = (tx.reviews || []).find((r) => r.reviewerId === user?.id);

              return (
                <div
                  key={tx.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex gap-4 min-w-0">
                    <Link
                      to={`/items/${tx.item?.id}`}
                      className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 hidden sm:block"
                    >
                      {tx.item?.images?.[0] ? (
                        <img
                          src={tx.item.images[0]}
                          alt={tx.item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </Link>

                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          to={`/transactions/${tx.id}`}
                          className="text-base font-semibold text-slate-900 hover:text-indigo-600 transition-colors"
                        >
                          {tx.item?.title || `Item #${tx.itemId}`}
                        </Link>
                        <StatusBadge status={tx.status} />
                        {tx.isOverdue && tx.status === 'RETURN_REQUESTED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 border border-rose-200">
                            <AlertTriangle className="h-3 w-3" />
                            Past due
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span>
                          {isBorrower ? 'Borrowed from ' : 'Lent to '}
                          {counterpart?.id ? (
                            <Link
                              to={`/users/${counterpart.id}`}
                              className="font-semibold text-slate-800 hover:text-indigo-600"
                            >
                              {counterpart.name}
                            </Link>
                          ) : (
                            <strong className="text-slate-800">Neighbor</strong>
                          )}
                        </span>

                        {counterpart?.area ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                            {counterpart.area}, {counterpart.city}
                          </span>
                        ) : null}

                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-sky-600" />
                          {borrowDate} → Due {expectedReturn}
                        </span>

                        {actualReturn ? (
                          <span className="font-semibold text-emerald-700">
                            Returned: {actualReturn}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    <Link to={`/transactions/${tx.id}`}>
                      <Button size="sm" variant="outline" icon={Eye}>
                        Details
                      </Button>
                    </Link>

                    {isBorrower && ['SCHEDULED', 'ACTIVE', 'OVERDUE'].includes(tx.status) ? (
                      <Button
                        size="sm"
                        icon={RotateCcw}
                        loading={isBusy}
                        onClick={() => handleAction(tx.id, requestTransactionReturn)}
                      >
                        Initiate Return
                      </Button>
                    ) : null}

                    {isOwner && ['RETURN_REQUESTED', 'ACTIVE', 'OVERDUE'].includes(tx.status) ? (
                      <Button
                        size="sm"
                        icon={CheckCircle2}
                        loading={isBusy}
                        onClick={() => handleAction(tx.id, confirmTransactionReturn)}
                      >
                        Confirm Returned
                      </Button>
                    ) : null}

                    {tx.status === 'SCHEDULED' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => handleAction(tx.id, cancelTransaction)}
                      >
                        Cancel
                      </Button>
                    ) : null}

                    {tx.status === 'COMPLETED' && !userReview ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Star}
                        onClick={() => setReviewTx(tx)}
                      >
                        Rate Exchange
                      </Button>
                    ) : null}

                    {tx.status === 'COMPLETED' && userReview ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        Rated {userReview.rating}/5
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <Button
                size="sm"
                variant="outline"
                icon={ChevronLeft}
                disabled={!pagination.hasPrevPage}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.max(1, p - 1));
                }}
              >
                Previous
              </Button>
              <span className="text-xs font-medium text-slate-600">
                Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
              </span>
              <Button
                size="sm"
                variant="outline"
                icon={ChevronRight}
                disabled={!pagination.hasNextPage}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => p + 1);
                }}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={ArrowLeftRight}
          image="/images/ui/empty-state.svg"
          imageAlt="No active or completed transactions"
          title="No transactions in this view"
          description="Accepted borrowing requests create tracked transactions here automatically."
        />
      )}

      <ReviewModal
        isOpen={Boolean(reviewTx)}
        onClose={() => setReviewTx(null)}
        transaction={reviewTx}
        currentUserId={user?.id}
        onSuccess={() => refresh()}
      />
    </div>
  );
}
