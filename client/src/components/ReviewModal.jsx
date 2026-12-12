import { useState } from 'react';
import { submitReview } from '../api/reviewService';
import Button from './Button';
import Input from './Input';
import Modal from './Modal';
import StarRating from './StarRating';

export default function ReviewModal({ isOpen, onClose, transaction, currentUserId, onSuccess }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!transaction) return null;

  const isBorrower = currentUserId === transaction.borrowerId;
  const counterpart = isBorrower ? transaction.owner : transaction.borrower;
  const itemTitle = transaction.item?.title || `Transaction #${transaction.id}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating || rating < 1 || rating > 5) {
      setError('Please select a rating between 1 and 5 stars.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await submitReview({
        transactionId: transaction.id,
        rating,
        comment: comment.trim() || undefined,
      });
      setComment('');
      setRating(5);
      onSuccess?.(created);
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Rate Completed Exchange"
      subtitle={`${itemTitle} • Reviewing ${counterpart?.name || 'Neighbor'}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="review-submission-form" loading={submitting}>
            Submit Review
          </Button>
        </>
      }
    >
      <form id="review-submission-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Star Rating (1–5)</p>
          <StarRating value={rating} onChange={setRating} size="lg" showValue />
        </div>

        <Input
          label="Written Feedback (Optional)"
          as="textarea"
          placeholder="How was the communication, item condition, and return experience?"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </form>
    </Modal>
  );
}
