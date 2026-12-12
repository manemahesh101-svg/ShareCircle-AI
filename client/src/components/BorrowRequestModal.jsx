import { useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { createBorrowRequest } from '../api/requestService';
import Button from './Button';
import Input from './Input';
import Modal from './Modal';

function getInitialBorrowDates(item) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const availStart = item?.availabilityStart
    ? String(item.availabilityStart).slice(0, 10)
    : todayStr;
  const startStr = availStart > todayStr ? availStart : todayStr;

  const startMs = new Date(`${startStr}T00:00:00.000Z`).getTime();
  const defaultSpanDays = Math.min(2, item?.maxBorrowDays || 2);
  const endCandidate = new Date(startMs + defaultSpanDays * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const availEnd = item?.availabilityEnd
    ? String(item.availabilityEnd).slice(0, 10)
    : endCandidate;

  return {
    startDate: startStr,
    endDate: endCandidate <= availEnd ? endCandidate : availEnd,
  };
}

export default function BorrowRequestModal({ isOpen, onClose, item, onSuccess }) {
  const [dates, setDates] = useState(() => getInitialBorrowDates(item));
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!item) return null;

  const availStart = String(item.availabilityStart || '').slice(0, 10);
  const availEnd = String(item.availabilityEnd || '').slice(0, 10);
  const ownerName = item.owner?.name || item.ownerName || 'Neighbor';

  const durationDays =
    dates.startDate && dates.endDate
      ? Math.round(
          (new Date(`${dates.endDate}T00:00:00.000Z`).getTime() -
            new Date(`${dates.startDate}T00:00:00.000Z`).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : 0;

  const validateDates = () => {
    if (!dates.startDate || !dates.endDate) {
      return 'Please select both a start date and an expected return date.';
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    if (dates.startDate < todayStr) {
      return 'Borrowing start date cannot be in the past.';
    }
    if (dates.startDate >= dates.endDate) {
      return 'Start date must be before the expected return date.';
    }
    if (availStart && dates.startDate < availStart) {
      return `Start date cannot be earlier than ${availStart}.`;
    }
    if (availEnd && dates.endDate > availEnd) {
      return `Return date cannot be later than ${availEnd}.`;
    }
    if (durationDays > item.maxBorrowDays) {
      return `Requested duration (${durationDays} days) exceeds the maximum of ${item.maxBorrowDays} days.`;
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErr = validateDates();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await createBorrowRequest({
        itemId: item.id,
        startDate: dates.startDate,
        endDate: dates.endDate,
        message: message.trim() || undefined,
      });
      onSuccess?.(created);
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to send borrowing request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send Borrowing Request"
      subtitle={`${item.title} • Shared by ${ownerName}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="borrow-request-modal-form" loading={submitting}>
            Send Request
          </Button>
        </>
      }
    >
      <form id="borrow-request-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-600 space-y-1.5">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-indigo-600" />
            <span>
              Pickup area: <strong className="text-slate-900">{item.area}, {item.city}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 text-sky-600" />
            <span>
              Item available: <strong className="text-slate-900">{availStart}</strong> to{' '}
              <strong className="text-slate-900">{availEnd}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-indigo-600" />
            <span>
              Maximum borrowing duration:{' '}
              <strong className="text-slate-900">{item.maxBorrowDays} days</strong>
            </span>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Borrowing Start Date"
            type="date"
            min={availStart}
            max={availEnd}
            value={dates.startDate}
            onChange={(e) => {
              setDates((p) => ({ ...p, startDate: e.target.value }));
              setError('');
            }}
            required
          />
          <Input
            label="Expected Return Date"
            type="date"
            min={dates.startDate || availStart}
            max={availEnd}
            value={dates.endDate}
            onChange={(e) => {
              setDates((p) => ({ ...p, endDate: e.target.value }));
              setError('');
            }}
            required
          />
        </div>

        {durationDays > 0 ? (
          <p
            className={`text-xs font-medium ${
              durationDays > item.maxBorrowDays ? 'text-rose-600' : 'text-indigo-700'
            }`}
          >
            Selected duration: {durationDays} day{durationDays === 1 ? '' : 's'} (max{' '}
            {item.maxBorrowDays} days)
          </p>
        ) : null}

        <Input
          label="Optional Message"
          as="textarea"
          placeholder="Briefly share how you'll use the item and your preferred pickup time..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </form>
    </Modal>
  );
}
