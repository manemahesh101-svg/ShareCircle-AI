import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Check, MapPin, User, X } from 'lucide-react';
import {
  acceptBorrowRequest,
  cancelBorrowRequest,
  fetchRequestById,
  rejectBorrowRequest,
} from '../api/requestService';
import { Button, LoadingSpinner, PageHeader, StatusBadge } from '../components';
import { useAuth } from '../context/useAuth';

export default function RequestDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetchRequestById(id)
      .then((data) => {
        if (active) {
          setRequest(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load borrowing request.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Loading request details..." />
      </div>
    );
  }

  if (error && !request) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">Request Unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">{error}</p>
        <Link to="/received-requests" className="mt-5 inline-block">
          <Button variant="outline" icon={ArrowLeft}>
            Back to Requests
          </Button>
        </Link>
      </div>
    );
  }

  if (!request) return null;

  const isOwner = user?.id === request.item?.ownerId;
  const isBorrower = user?.id === request.borrowerId;
  const startStr = String(request.startDate || '').slice(0, 10);
  const endStr = String(request.endDate || '').slice(0, 10);
  const durationDays = Math.round(
    (new Date(`${endStr}T00:00:00.000Z`).getTime() -
      new Date(`${startStr}T00:00:00.000Z`).getTime()) /
      (1000 * 60 * 60 * 24)
  );

  const runAction = async (actionFn) => {
    setActionBusy(true);
    setError('');
    try {
      const updated = await actionFn(request.id);
      setRequest(updated);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to update request status.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        backTo={isOwner ? '/received-requests' : '/sent-requests'}
        backLabel={`Back to ${isOwner ? 'Received Requests' : 'Sent Requests'}`}
        eyebrow={`Borrowing Request #${request.id}`}
        title={request.item?.title || `Item #${request.itemId}`}
        actions={<StatusBadge status={request.status} />}
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">

        {/* Item Overview */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          {request.item?.images?.[0] ? (
            <img
              src={request.item.images[0]}
              alt={request.item.title}
              className="h-20 w-28 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : null}
          <div className="flex-1 space-y-1">
            <p className="text-xs font-semibold text-indigo-600">{request.item?.category}</p>
            <p className="text-sm font-semibold text-slate-900">{request.item?.title}</p>
            <p className="inline-flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-indigo-500" />
              {request.item?.area}, {request.item?.city}
            </p>
          </div>
          <Link to={`/items/${request.item?.id}`}>
            <Button size="sm" variant="outline" icon={ArrowRight}>
              View Item
            </Button>
          </Link>
        </div>

        {/* Request Schedule & Participants */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Borrowing Schedule
            </p>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-sky-600" />
              <span>
                {startStr} → {endStr}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Duration: {durationDays} day{durationDays === 1 ? '' : 's'} (Max{' '}
              {request.item?.maxBorrowDays} days)
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Participants
            </p>
            <div className="space-y-1 text-sm text-slate-700">
              <p className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-indigo-600" />
                <span>
                  Borrower:{' '}
                  <Link
                    to={`/users/${request.borrower?.id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {request.borrower?.name}
                  </Link>{' '}
                  ({request.borrower?.area})
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-sky-600" />
                <span>
                  Owner:{' '}
                  <Link
                    to={`/users/${request.item?.owner?.id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {request.item?.owner?.name}
                  </Link>{' '}
                  ({request.item?.owner?.area})
                </span>
              </p>
            </div>
          </div>
        </div>

        {request.message ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Borrower Message
            </p>
            <p className="text-sm text-slate-700">“{request.message}”</p>
          </div>
        ) : null}

        {/* Linked Transaction */}
        {request.transaction ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                Transaction #{request.transaction.id} Created
              </p>
              <p className="text-xs text-emerald-700">
                Current status: {request.transaction.status} • Expected return:{' '}
                {String(request.transaction.expectedReturnDate).slice(0, 10)}
              </p>
            </div>
            <Link to={`/transactions/${request.transaction.id}`}>
              <Button size="sm" icon={ArrowRight}>
                Open Transaction
              </Button>
            </Link>
          </div>
        ) : null}

        {/* Role-Based Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
          {isOwner && request.status === 'PENDING' ? (
            <>
              <Button
                variant="outline"
                icon={X}
                disabled={actionBusy}
                onClick={() => runAction(rejectBorrowRequest)}
              >
                Reject Request
              </Button>
              <Button
                icon={Check}
                loading={actionBusy}
                onClick={() => runAction(acceptBorrowRequest)}
              >
                Accept & Create Transaction
              </Button>
            </>
          ) : null}

          {isBorrower && request.status === 'PENDING' ? (
            <Button
              variant="outline"
              loading={actionBusy}
              onClick={() => runAction(cancelBorrowRequest)}
            >
              Cancel Request
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
