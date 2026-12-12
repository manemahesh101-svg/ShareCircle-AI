import prisma from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { SAFE_OWNER_SELECT } from '../utils/itemDiscovery.js';
import { parsePagination, parsePositiveIntId } from '../utils/itemValidation.js';
import {
  calculateBorrowDays,
  REQUEST_STATUSES,
  todayUtcDateOnly,
  toUtcDateOnly,
  validateCreateRequestDates,
  validateItemAvailabilityForRequest,
} from '../utils/requestValidation.js';

const SAFE_BORROWER_SELECT = {
  id: true,
  name: true,
  city: true,
  area: true,
  profileImage: true,
};

const REQUEST_INCLUDE = {
  item: {
    select: {
      id: true,
      ownerId: true,
      title: true,
      category: true,
      condition: true,
      images: true,
      city: true,
      area: true,
      availabilityStart: true,
      availabilityEnd: true,
      maxBorrowDays: true,
      status: true,
      owner: { select: SAFE_OWNER_SELECT },
    },
  },
  borrower: { select: SAFE_BORROWER_SELECT },
  transaction: {
    select: {
      id: true,
      borrowDate: true,
      expectedReturnDate: true,
      actualReturnDate: true,
      status: true,
    },
  },
};

async function findOverlappingAcceptedBooking(tx, itemId, startDate, endDate, excludeRequestId = null) {
  const overlapWhere = {
    itemId,
    status: 'ACCEPTED',
    startDate: { lte: endDate },
    endDate: { gte: startDate },
    ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
  };

  const existingAccepted = await tx.borrowRequest.findFirst({
    where: overlapWhere,
    select: { id: true, startDate: true, endDate: true },
  });

  if (existingAccepted) {
    return existingAccepted;
  }

  const activeTransaction = await tx.transaction.findFirst({
    where: {
      itemId,
      status: { in: ['SCHEDULED', 'ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'] },
      borrowDate: { lte: endDate },
      expectedReturnDate: { gte: startDate },
    },
    select: { id: true },
  });

  return activeTransaction;
}

export async function createBorrowRequest(req, res, next) {
  try {
    const itemId = parsePositiveIntId(req.body?.itemId, 'item ID');
    const { startDate, endDate, requestedDays } = validateCreateRequestDates({
      startDateInput: req.body?.startDate,
      endDateInput: req.body?.endDate,
    });

    const rawMessage = req.body?.message;
    const message =
      rawMessage !== undefined && rawMessage !== null ? String(rawMessage).trim() : '';
    if (message.length > 1000) {
      throw new AppError('Request message must be 1000 characters or fewer', 400);
    }

    const createdRequest = await prisma.$transaction(async (tx) => {
      // Lock the item row so concurrent checks observe consistent state
      await tx.$queryRaw`SELECT id FROM items WHERE id = ${itemId} FOR UPDATE`;

      const item = await tx.item.findUnique({ where: { id: itemId } });
      if (!item) {
        throw new AppError('Item listing not found', 404);
      }

      if (item.ownerId === req.user.id) {
        throw new AppError('You cannot send a borrowing request for your own item', 400);
      }

      validateItemAvailabilityForRequest(item, startDate, endDate, requestedDays);

      const duplicate = await tx.borrowRequest.findFirst({
        where: {
          itemId,
          borrowerId: req.user.id,
          startDate,
          endDate,
          status: { in: ['PENDING', 'ACCEPTED'] },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new AppError(
          'You already have an active request for this item on the exact same dates',
          409
        );
      }

      const overlap = await findOverlappingAcceptedBooking(tx, itemId, startDate, endDate);
      if (overlap) {
        throw new AppError(
          'This item already has an accepted borrowing booking overlapping your selected dates',
          409
        );
      }

      return tx.borrowRequest.create({
        data: {
          itemId,
          borrowerId: req.user.id,
          startDate,
          endDate,
          message: message || null,
          status: 'PENDING',
        },
        include: REQUEST_INCLUDE,
      });
    });

    res.status(201).json({
      success: true,
      message: 'Borrowing request sent successfully',
      request: createdRequest,
    });
  } catch (error) {
    next(error);
  }
}

async function listRequestsByScope(req, res, next, scope) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { status } = req.query;

    const where =
      scope === 'sent'
        ? { borrowerId: req.user.id }
        : { item: { ownerId: req.user.id } };

    if (status && status !== 'ALL') {
      const normalized = String(status).trim().toUpperCase();
      if (!REQUEST_STATUSES.includes(normalized)) {
        throw new AppError(`Invalid request status filter: ${status}`, 400);
      }
      where.status = normalized;
    }

    const [total, requests] = await Promise.all([
      prisma.borrowRequest.count({ where }),
      prisma.borrowRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: REQUEST_INCLUDE,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      requests,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

export function getSentRequests(req, res, next) {
  return listRequestsByScope(req, res, next, 'sent');
}

export function getReceivedRequests(req, res, next) {
  return listRequestsByScope(req, res, next, 'received');
}

export async function getRequestById(req, res, next) {
  try {
    const requestId = parsePositiveIntId(req.params.id, 'request ID');

    const requestRecord = await prisma.borrowRequest.findUnique({
      where: { id: requestId },
      include: REQUEST_INCLUDE,
    });

    if (!requestRecord) {
      throw new AppError('Borrowing request not found', 404);
    }

    const isBorrower = requestRecord.borrowerId === req.user.id;
    const isOwner = requestRecord.item?.ownerId === req.user.id;

    if (!isBorrower && !isOwner) {
      throw new AppError('You are not authorized to view this borrowing request', 403);
    }

    res.status(200).json({
      success: true,
      request: requestRecord,
    });
  } catch (error) {
    next(error);
  }
}

export async function acceptBorrowRequest(req, res, next) {
  try {
    const requestId = parsePositiveIntId(req.params.id, 'request ID');

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { item: true },
      });

      if (!existing) {
        throw new AppError('Borrowing request not found', 404);
      }

      if (existing.item.ownerId !== req.user.id) {
        throw new AppError('Only the item owner can accept this request', 403);
      }

      // Lock the item row in MySQL so concurrent approvals cannot double-book
      await tx.$queryRaw`SELECT id FROM items WHERE id = ${existing.itemId} FOR UPDATE`;

      // Re-read request and item state after acquiring row lock
      const lockedRequest = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { item: true },
      });

      if (!lockedRequest || lockedRequest.status !== 'PENDING') {
        throw new AppError('Only pending requests can be accepted', 400);
      }

      const startDate = toUtcDateOnly(lockedRequest.startDate, 'start date');
      const endDate = toUtcDateOnly(lockedRequest.endDate, 'end date');
      const requestedDays = calculateBorrowDays(startDate, endDate);

      validateItemAvailabilityForRequest(lockedRequest.item, startDate, endDate, requestedDays);

      const overlap = await findOverlappingAcceptedBooking(
        tx,
        lockedRequest.itemId,
        startDate,
        endDate,
        lockedRequest.id
      );

      if (overlap) {
        throw new AppError(
          'Cannot accept request: item already has an overlapping accepted booking',
          409
        );
      }

      await tx.borrowRequest.update({
        where: { id: lockedRequest.id },
        data: { status: 'ACCEPTED' },
      });

      await tx.item.update({
        where: { id: lockedRequest.itemId },
        data: { status: 'BORROWED' },
      });

      const today = todayUtcDateOnly();
      const initialTxStatus = startDate > today ? 'SCHEDULED' : 'ACTIVE';

      await tx.transaction.create({
        data: {
          requestId: lockedRequest.id,
          itemId: lockedRequest.itemId,
          borrowerId: lockedRequest.borrowerId,
          ownerId: lockedRequest.item.ownerId,
          borrowDate: startDate,
          expectedReturnDate: endDate,
          status: initialTxStatus,
        },
      });

      return tx.borrowRequest.findUnique({
        where: { id: lockedRequest.id },
        include: REQUEST_INCLUDE,
      });
    });

    res.status(200).json({
      success: true,
      message: 'Borrowing request accepted and transaction created',
      request: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function rejectBorrowRequest(req, res, next) {
  try {
    const requestId = parsePositiveIntId(req.params.id, 'request ID');

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { item: { select: { ownerId: true } } },
      });

      if (!existing) {
        throw new AppError('Borrowing request not found', 404);
      }
      if (existing.item.ownerId !== req.user.id) {
        throw new AppError('Only the item owner can reject this request', 403);
      }
      if (existing.status !== 'PENDING') {
        throw new AppError('Only pending requests can be rejected', 400);
      }

      return tx.borrowRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED' },
        include: REQUEST_INCLUDE,
      });
    });

    res.status(200).json({
      success: true,
      message: 'Borrowing request rejected',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelBorrowRequest(req, res, next) {
  try {
    const requestId = parsePositiveIntId(req.params.id, 'request ID');

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id: requestId },
      });

      if (!existing) {
        throw new AppError('Borrowing request not found', 404);
      }
      if (existing.borrowerId !== req.user.id) {
        throw new AppError('Only the borrower can cancel this request', 403);
      }
      if (existing.status !== 'PENDING') {
        throw new AppError('Only pending requests can be cancelled', 400);
      }

      return tx.borrowRequest.update({
        where: { id: requestId },
        data: { status: 'CANCELLED' },
        include: REQUEST_INCLUDE,
      });
    });

    res.status(200).json({
      success: true,
      message: 'Borrowing request cancelled',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
}
