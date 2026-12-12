import { validateHttpImageUrl } from '../config/cloudinary.js';
import {
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
  ITEM_STATUSES,
  MAX_ITEM_IMAGES,
} from '../constants/itemConstants.js';
import { AppError } from '../middleware/errorHandler.js';

export function parsePositiveIntId(rawId, label = 'ID') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return id;
}

export function parsePagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || 9;
  const limit = Math.min(50, Math.max(1, rawLimit));
  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export function validateItemImages(images) {
  if (!Array.isArray(images) || images.length === 0) {
    throw new AppError('At least one item image URL is required', 400);
  }
  if (images.length > MAX_ITEM_IMAGES) {
    throw new AppError(`A listing can have at most ${MAX_ITEM_IMAGES} images`, 400);
  }
  return images.map((url, idx) => validateHttpImageUrl(url, `Image #${idx + 1}`));
}

export function parseAvailabilityDates(startInput, endInput) {
  const start = new Date(startInput);
  const end = new Date(endInput);

  if (Number.isNaN(start.getTime())) {
    throw new AppError('Invalid availability start date', 400);
  }
  if (Number.isNaN(end.getTime())) {
    throw new AppError('Invalid availability end date', 400);
  }
  if (end < start) {
    throw new AppError('Availability end date must be on or after the start date', 400);
  }

  return { availabilityStart: start, availabilityEnd: end };
}

export function validateMaxBorrowDays(rawDays) {
  const days = Number(rawDays);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new AppError('Maximum borrowing duration must be between 1 and 90 days', 400);
  }
  return days;
}

export function validateItemPayload(body = {}, { isPartial = false, existingItem = null } = {}) {
  const data = {};

  if (!isPartial || body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (title.length < 3 || title.length > 150) {
      throw new AppError('Item title must be between 3 and 150 characters', 400);
    }
    data.title = title;
  }

  if (!isPartial || body.category !== undefined) {
    const category = String(body.category || '').trim();
    if (!ITEM_CATEGORIES.includes(category)) {
      throw new AppError(`Category must be one of: ${ITEM_CATEGORIES.join(', ')}`, 400);
    }
    data.category = category;
  }

  if (!isPartial || body.description !== undefined) {
    const description = String(body.description || '').trim();
    if (description.length < 10 || description.length > 2000) {
      throw new AppError('Description must be between 10 and 2000 characters', 400);
    }
    data.description = description;
  }

  if (!isPartial || body.condition !== undefined) {
    const condition = String(body.condition || '').trim().toUpperCase();
    if (!ITEM_CONDITIONS.includes(condition)) {
      throw new AppError(`Condition must be one of: ${ITEM_CONDITIONS.join(', ')}`, 400);
    }
    data.condition = condition;
  }

  if (!isPartial || body.images !== undefined) {
    data.images = validateItemImages(body.images);
  }

  if (!isPartial || body.city !== undefined) {
    const city = String(body.city || '').trim();
    if (!city || city.length > 100) {
      throw new AppError('City is required and must be 100 characters or fewer', 400);
    }
    data.city = city;
  }

  if (!isPartial || body.area !== undefined) {
    const area = String(body.area || '').trim();
    if (!area || area.length > 150) {
      throw new AppError('Area is required and must be 150 characters or fewer', 400);
    }
    data.area = area;
  }

  if (!isPartial || body.maxBorrowDays !== undefined) {
    data.maxBorrowDays = validateMaxBorrowDays(body.maxBorrowDays);
  }

  const hasStart = body.availabilityStart !== undefined;
  const hasEnd = body.availabilityEnd !== undefined;
  if (!isPartial || hasStart || hasEnd) {
    const startVal = hasStart ? body.availabilityStart : existingItem?.availabilityStart;
    const endVal = hasEnd ? body.availabilityEnd : existingItem?.availabilityEnd;
    const parsedDates = parseAvailabilityDates(startVal, endVal);
    if (!isPartial || hasStart) data.availabilityStart = parsedDates.availabilityStart;
    if (!isPartial || hasEnd) data.availabilityEnd = parsedDates.availabilityEnd;
  }

  if (isPartial && body.status !== undefined) {
    const status = String(body.status).trim().toUpperCase();
    if (!ITEM_STATUSES.includes(status)) {
      throw new AppError(`Status must be one of: ${ITEM_STATUSES.join(', ')}`, 400);
    }
    if (status === 'BORROWED') {
      throw new AppError('Item status cannot be manually set to BORROWED', 400);
    }
    data.status = status;
  }

  return data;
}
