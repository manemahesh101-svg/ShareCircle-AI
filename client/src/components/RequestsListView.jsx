import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Check, ChevronLeft, ChevronRight, Eye, Inbox, MapPin, X } from 'lucide-react';
import {
  acceptBorrowRequest,
  cancelBorrowRequest,
  fetchReceivedRequests,
  fetchSentRequests,
  rejectBorrowRequest,
} from '../api/requestService';
import Button from './Button';
import EmptyState from './EmptyState';
import PageHeader from './PageHeader';
import { ListSkeleton } from './SkeletonLoader';
import StatusBadge from './StatusBadge';

const STATUS_TABS = ['ALL', 'PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];

export default function RequestsListView({ mode, title, subtitle }) {
  const isReceived = mode === 'received';

  const [requests, setRequests] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const refreshList = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const fetcher = isReceived ? fetchReceivedRequests : fetchSentRequests;

    fetcher({
      page,
      limit: 8,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
    })
      .then((data) => {
        if (!active) return;
        setRequests(data.requests || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load borrowing requests.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isReceived, page, statusFilter, refreshTick]);

  const handleAction = async (id, actionFn) => {
    setBusyId(id);
    setError('');
    try {
      await actionFn(id);
      refreshList();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isReceived ? 'Incoming Borrowing' : 'Outgoing Borrowing'}
        title={title}
        subtitle={subtitle}
      />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab === 'ALL' ? 'All Requests' : tab.charAt(0) + tab.slice(1).toLowerCase()}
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
      ) : requests.length > 0 ? (
        <>
          <div className="space-y-4">
            {requests.map((req) => {
              const startStr = String(req.startDate || '').slice(0, 10);
              const endStr = String(req.endDate || '').slice(0, 10);
              const counterpart = isReceived ? req.borrower : req.item?.owner;
              const isBusy = busyId === req.id;

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-indigo-200"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-4 min-w-0">
                      <Link
                        to={`/items/${req.item?.id}`}
                        className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 hidden sm:block"
                      >
                        {req.item?.images?.[0] ? (
                          <img
                            src={req.item.images[0]}
                            alt={req.item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </Link>

                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Link
                            to={`/requests/${req.id}`}
                            className="text-base font-semibold text-slate-900 hover:text-indigo-600 transition-colors"
                          >
                            {req.item?.title || `Item #${req.itemId}`}
                          </Link>
                          <StatusBadge status={req.status} />
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span>
                            {isReceived ? 'Requested by ' : 'Owner: '}
                            <strong className="text-slate-800">
                              {counterpart?.name || 'Neighbor'}
                            </strong>
                          </span>

                          {counterpart?.area ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                              {counterpart.area}, {counterpart.city}
                            </span>
                          ) : null}

                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-sky-600" />
                            {startStr} to {endStr}
                          </span>
                        </div>

                        {req.message ? (
                          <p className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2 text-sm text-slate-600">
                            “{req.message}”
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap shrink-0 items-center gap-2">
                      <Link to={`/requests/${req.id}`}>
                        <Button size="sm" variant="outline" icon={Eye}>
                          Details
                        </Button>
                      </Link>

                      {req.transaction?.id ? (
                        <Link to={`/transactions/${req.transaction.id}`}>
                          <Button size="sm" variant="secondary">
                            View Transaction
                          </Button>
                        </Link>
                      ) : null}

                      {isReceived && req.status === 'PENDING' ? (
                        <>
                          <Button
                            size="sm"
                            icon={Check}
                            loading={isBusy}
                            onClick={() => handleAction(req.id, acceptBorrowRequest)}
                          >
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={X}
                            disabled={isBusy}
                            onClick={() => handleAction(req.id, rejectBorrowRequest)}
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}

                      {!isReceived && req.status === 'PENDING' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={isBusy}
                          onClick={() => handleAction(req.id, cancelBorrowRequest)}
                        >
                          Cancel
                        </Button>
                      ) : null}
                    </div>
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
          icon={Inbox}
          image="/images/ui/empty-state.svg"
          imageAlt="No borrowing requests"
          title={isReceived ? 'No received requests yet' : 'No sent requests yet'}
          description={
            isReceived
              ? 'When neighbors request to borrow your listed items, they will appear here.'
              : 'Explore the marketplace to send your first borrowing request.'
          }
        />
      )}
    </div>
  );
}
