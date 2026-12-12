import { AppError } from '../middleware/errorHandler.js';

export const REQUEST_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];

export function toUtcDateOnly(input, fieldLabel = 'date') {
  if (!input) {
    throw new AppError(`${fieldLabel} is required`, 400);
  }
  const raw = String(input).trim();
  const datePart = /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : null;
  const parsed = datePart ? new Date(`${datePart}T00:00:00.000Z`) : new Date(raw);

  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`Invalid ${fieldLabel}`, 400);
  }

  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
}

export function todayUtcDateOnly() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function calculateBorrowDays(startDate, endDate) {
  const diffMs = endDate.getTime() - startDate.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function validateCreateRequestDates({ startDateInput, endDateInput }) {
  const startDate = toUtcDateOnly(startDateInput, 'start date');
  const endDate = toUtcDateOnly(endDateInput, 'expected return date');
  const today = todayUtcDateOnly();

  if (startDate < today) {
    throw new AppError('Borrowing start date cannot be in the past', 400);
  }
  if (startDate >= endDate) {
    throw new AppError('Start date must be before the expected return date', 400);
  }

  const requestedDays = calculateBorrowDays(startDate, endDate);
  return { startDate, endDate, requestedDays };
}

export function validateItemAvailabilityForRequest(item, startDate, endDate, requestedDays) {
  if (item.status !== 'AVAILABLE') {
    throw new AppError('This item is currently unavailable for borrowing', 400);
  }

  const availStart = toUtcDateOnly(item.availabilityStart, 'item availability start');
  const availEnd = toUtcDateOnly(item.availabilityEnd, 'item availability end');

  if (startDate < availStart || endDate > availEnd) {
    throw new AppError(
      `Requested dates must fall within item availability (${availStart
        .toISOString()
        .slice(0, 10)} to ${availEnd.toISOString().slice(0, 10)})`,
      400
    );
  }

  if (requestedDays > item.maxBorrowDays) {
    throw new AppError(
      `Requested duration (${requestedDays} days) exceeds the maximum borrowing duration of ${item.maxBorrowDays} days`,
      400
    );
  }
}
