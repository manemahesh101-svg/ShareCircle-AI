import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  RotateCcw,
  Star,
  User,
} from 'lucide-react';
import {
  cancelTransaction,
  confirmTransactionReturn,
  fetchTransactionById,
  requestTransactionReturn,
} from '../api/transactionService';
import { Button, LoadingSpinner, PageHeader, StatusBadge } from '../components';
import ReviewModal from '../components/ReviewModal';
import { useAuth } from '../context/useAuth';

export default function TransactionDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [transaction, setTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  useEffect(() => {
    let active = true;

    fetchTransactionById(id)
      .then((data) => {
        if (active) {
          setTransaction(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load transaction details.');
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
        <LoadingSpinner size="lg" label="Loading transaction..." />
      </div>
    );
  }

  if (error && !transaction) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">Transaction Unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">{error}</p>
        <Link to="/my-borrowings" className="mt-5 inline-block">
          <Button variant="outline" icon={ArrowLeft}>
            Back to Transactions
          </Button>
        </Link>
      </div>
    );
  }

  if (!transaction) return null;

  const isBorrower = user?.id === transaction.borrowerId;
  const isOwner = user?.id === transaction.ownerId;
  const borrowDate = String(transaction.borrowDate || '').slice(0, 10);
  const expectedReturn = String(transaction.expectedReturnDate || '').slice(0, 10);
  const actualReturn = transaction.actualReturnDate
    ? String(transaction.actualReturnDate).slice(0, 10)
    : null;
  const userReview = (transaction.reviews || []).find((r) => r.reviewerId === user?.id);

  const runAction = async (actionFn) => {
    setActionBusy(true);
    setError('');
    try {
      const updated = await actionFn(transaction.id);
      setTransaction(updated);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to update transaction.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        backTo="/my-borrowings"
        backLabel="Back to Transactions & Returns"
        eyebrow={`Transaction #${transaction.id}`}
        title={transaction.item?.title || `Item #${transaction.itemId}`}
        actions={<StatusBadge status={transaction.status} />}
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">

        {transaction.isOverdue ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Return Overdue</p>
              <p className="text-xs text-rose-700 mt-0.5">
                Expected return date ({expectedReturn}) has passed. Please coordinate return
                confirmation immediately.
              </p>
            </div>
          </div>
        ) : null}

        {/* Item Card */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          {transaction.item?.images?.[0] ? (
            <img
              src={transaction.item.images[0]}
              alt={transaction.item.title}
              className="h-20 w-28 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : null}
          <div className="flex-1 space-y-1">
            <p className="text-xs font-semibold text-indigo-600">{transaction.item?.category}</p>
            <p className="text-sm font-semibold text-slate-900">{transaction.item?.title}</p>
            <p className="inline-flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-indigo-500" />
              {transaction.item?.area}, {transaction.item?.city}
            </p>
          </div>
          <Link to={`/items/${transaction.item?.id}`}>
            <Button size="sm" variant="outline" icon={ArrowRight}>
              View Item
            </Button>
          </Link>
        </div>

        {/* Dates & Participants */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Return Tracking Dates
            </p>
            <div className="space-y-1.5 text-sm text-slate-700">
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-sky-600" />
                <span>
                  Borrow Start: <strong>{borrowDate}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-indigo-600" />
                <span>
                  Expected Return: <strong>{expectedReturn}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  Actual Return: <strong>{actualReturn || 'Pending confirmation'}</strong>
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Exchange Participants
            </p>
            <div className="space-y-1.5 text-sm text-slate-700">
              <p className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-indigo-600" />
                <span>
                  Borrower:{' '}
                  <Link
                    to={`/users/${transaction.borrower?.id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {transaction.borrower?.name}
                  </Link>{' '}
                  ({transaction.borrower?.area})
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-sky-600" />
                <span>
                  Owner:{' '}
                  <Link
                    to={`/users/${transaction.owner?.id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {transaction.owner?.name}
                  </Link>{' '}
                  ({transaction.owner?.area})
                </span>
              </p>
              {transaction.request?.id ? (
                <Link
                  to={`/requests/${transaction.request.id}`}
                  className="inline-block text-xs font-semibold text-indigo-600 hover:underline pt-1"
                >
                  View Original Request #{transaction.request.id} →
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
          {transaction.status === 'SCHEDULED' ? (
            <Button
              variant="outline"
              disabled={actionBusy}
              onClick={() => runAction(cancelTransaction)}
            >
              Cancel Scheduled Borrowing
            </Button>
          ) : null}

          {isBorrower && ['SCHEDULED', 'ACTIVE', 'OVERDUE'].includes(transaction.status) ? (
            <Button
              icon={RotateCcw}
              loading={actionBusy}
              onClick={() => runAction(requestTransactionReturn)}
            >
              Initiate Return Confirmation
            </Button>
          ) : null}

          {isOwner && ['RETURN_REQUESTED', 'ACTIVE', 'OVERDUE'].includes(transaction.status) ? (
            <Button
              icon={CheckCircle2}
              loading={actionBusy}
              onClick={() => runAction(confirmTransactionReturn)}
            >
              Confirm Item Returned
            </Button>
          ) : null}

          {transaction.status === 'COMPLETED' && !userReview ? (
            <Button variant="secondary" icon={Star} onClick={() => setIsReviewOpen(true)}>
              Rate Exchange
            </Button>
          ) : null}

          {transaction.status === 'COMPLETED' && userReview ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              You rated this exchange {userReview.rating}/5
            </span>
          ) : null}
        </div>
      </div>

      <ReviewModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        transaction={transaction}
        currentUserId={user?.id}
        onSuccess={(createdReview) =>
          setTransaction((prev) => ({
            ...prev,
            reviews: [...(prev.reviews || []), createdReview],
          }))
        }
      />
    </div>
  );
}
