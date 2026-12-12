import prisma from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { parsePagination, parsePositiveIntId } from '../utils/itemValidation.js';
import { todayUtcDateOnly, toUtcDateOnly } from '../utils/requestValidation.js';

export const TRANSACTION_STATUSES = [
  'SCHEDULED',
  'ACTIVE',
  'RETURN_REQUESTED',
  'COMPLETED',
  'OVERDUE',
  'CANCELLED',
];

const ACTIVE_LIFECYCLE_STATUSES = ['SCHEDULED', 'ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'];
const HISTORY_STATUSES = ['COMPLETED', 'CANCELLED'];

const SAFE_PARTICIPANT_SELECT = {
  id: true,
  name: true,
  city: true,
  area: true,
  profileImage: true,
};

const TRANSACTION_INCLUDE = {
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
      maxBorrowDays: true,
      status: true,
    },
  },
  borrower: { select: SAFE_PARTICIPANT_SELECT },
  owner: { select: SAFE_PARTICIPANT_SELECT },
  request: {
    select: {
      id: true,
      startDate: true,
      endDate: true,
      message: true,
      status: true,
      createdAt: true,
    },
  },
  reviews: {
    select: {
      id: true,
      reviewerId: true,
      rating: true,
      comment: true,
      createdAt: true,
    },
  },
};

function enrichTransaction(tx) {
  const today = todayUtcDateOnly();
  const expected = toUtcDateOnly(tx.expectedReturnDate, 'expected return date');
  const isOverdue = ACTIVE_LIFECYCLE_STATUSES.includes(tx.status) && expected < today;
  return {
    ...tx,
    isOverdue,
  };
}

async function syncLifecycleStatuses(scopeWhere, client = prisma) {
  const today = todayUtcDateOnly();

  await client.transaction.updateMany({
    where: {
      ...scopeWhere,
      status: 'SCHEDULED',
      borrowDate: { lte: today },
      expectedReturnDate: { gte: today },
    },
    data: { status: 'ACTIVE' },
  });

  await client.transaction.updateMany({
    where: {
      ...scopeWhere,
      status: { in: ['SCHEDULED', 'ACTIVE'] },
      expectedReturnDate: { lt: today },
    },
    data: { status: 'OVERDUE' },
  });
}

async function listTransactions(req, res, next, mode) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { status } = req.query;

    let baseWhere;
    if (mode === 'borrowed') {
      baseWhere = { borrowerId: req.user.id };
    } else if (mode === 'lent') {
      baseWhere = { ownerId: req.user.id };
    } else if (mode === 'active') {
      baseWhere = {
        OR: [{ borrowerId: req.user.id }, { ownerId: req.user.id }],
        status: { in: ACTIVE_LIFECYCLE_STATUSES },
      };
    } else {
      baseWhere = {
        OR: [{ borrowerId: req.user.id }, { ownerId: req.user.id }],
        status: { in: HISTORY_STATUSES },
      };
    }

    await syncLifecycleStatuses(
      mode === 'borrowed'
        ? { borrowerId: req.user.id }
        : mode === 'lent'
          ? { ownerId: req.user.id }
          : { OR: [{ borrowerId: req.user.id }, { ownerId: req.user.id }] }
    );

    const where = { ...baseWhere };
    if (status && status !== 'ALL') {
      const normalized = String(status).trim().toUpperCase();
      if (!TRANSACTION_STATUSES.includes(normalized)) {
        throw new AppError(`Invalid transaction status filter: ${status}`, 400);
      }
      where.status = normalized;
    }

    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
        include: TRANSACTION_INCLUDE,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      transactions: transactions.map(enrichTransaction),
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

export function getBorrowedTransactions(req, res, next) {
  return listTransactions(req, res, next, 'borrowed');
}

export function getLentTransactions(req, res, next) {
  return listTransactions(req, res, next, 'lent');
}

export function getActiveTransactions(req, res, next) {
  return listTransactions(req, res, next, 'active');
}

export function getTransactionHistory(req, res, next) {
  return listTransactions(req, res, next, 'history');
}

export async function getTransactionById(req, res, next) {
  try {
    const transactionId = parsePositiveIntId(req.params.id, 'transaction ID');

    await syncLifecycleStatuses({ id: transactionId });

    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
      include: TRANSACTION_INCLUDE,
    });

    if (!transaction) {
      throw new AppError('Transaction not found', 404);
    }

    if (transaction.borrowerId !== req.user.id && transaction.ownerId !== req.user.id) {
      throw new AppError('You are not authorized to access this transaction', 403);
    }

    res.status(200).json({
      success: true,
      transaction: enrichTransaction(transaction),
    });
  } catch (error) {
    next(error);
  }
}

export async function requestReturn(req, res, next) {
  try {
    const transactionId = parsePositiveIntId(req.params.id, 'transaction ID');

    const updated = await prisma.$transaction(async (tx) => {
      await syncLifecycleStatuses({ id: transactionId }, tx);

      const existing = await tx.transaction.findUnique({
        where: { id: transactionId },
      });

      if (!existing) {
        throw new AppError('Transaction not found', 404);
      }

      if (existing.borrowerId !== req.user.id) {
        throw new AppError('Only the borrower can initiate return confirmation', 403);
      }

      if (!['SCHEDULED', 'ACTIVE', 'OVERDUE'].includes(existing.status)) {
        throw new AppError(
          `Cannot initiate return when transaction status is ${existing.status}`,
          400
        );
      }

      return tx.transaction.update({
        where: { id: transactionId },
        data: { status: 'RETURN_REQUESTED' },
        include: TRANSACTION_INCLUDE,
      });
    });

    res.status(200).json({
      success: true,
      message: 'Return confirmation requested. Waiting for owner confirmation.',
      transaction: enrichTransaction(updated),
    });
  } catch (error) {
    next(error);
  }
}

export async function confirmReturn(req, res, next) {
  try {
    const transactionId = parsePositiveIntId(req.params.id, 'transaction ID');

    const updated = await prisma.$transaction(async (tx) => {
      await syncLifecycleStatuses({ id: transactionId }, tx);

      const existing = await tx.transaction.findUnique({
        where: { id: transactionId },
      });

      if (!existing) {
        throw new AppError('Transaction not found', 404);
      }

      if (existing.ownerId !== req.user.id) {
        throw new AppError('Only the item owner can confirm the return', 403);
      }

      await tx.$queryRaw`SELECT id, status FROM items WHERE id = ${existing.itemId} FOR UPDATE`;

      const lockedTx = await tx.transaction.findUnique({
        where: { id: transactionId },
      });

      if (!['RETURN_REQUESTED', 'ACTIVE', 'OVERDUE'].includes(lockedTx.status)) {
        throw new AppError(
          `Cannot confirm return when transaction status is ${lockedTx.status}`,
          400
        );
      }

      const completedTx = await tx.transaction.update({
        where: { id: transactionId },
        data: {
          status: 'COMPLETED',
          actualReturnDate: new Date(),
        },
        include: TRANSACTION_INCLUDE,
      });

      const otherActive = await tx.transaction.findFirst({
        where: {
          itemId: lockedTx.itemId,
          id: { not: lockedTx.id },
          status: { in: ACTIVE_LIFECYCLE_STATUSES },
        },
        select: { id: true },
      });

      const item = await tx.item.findUnique({
        where: { id: lockedTx.itemId },
        select: { id: true, status: true },
      });

      if (!otherActive && item && item.status === 'BORROWED') {
        await tx.item.update({
          where: { id: item.id },
          data: { status: 'AVAILABLE' },
        });
        completedTx.item.status = 'AVAILABLE';
      }

      return completedTx;
    });

    res.status(200).json({
      success: true,
      message: 'Item return confirmed and transaction completed',
      transaction: enrichTransaction(updated),
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelTransaction(req, res, next) {
  try {
    const transactionId = parsePositiveIntId(req.params.id, 'transaction ID');

    const updated = await prisma.$transaction(async (tx) => {
      await syncLifecycleStatuses({ id: transactionId }, tx);

      const existing = await tx.transaction.findUnique({
        where: { id: transactionId },
      });

      if (!existing) {
        throw new AppError('Transaction not found', 404);
      }

      if (existing.borrowerId !== req.user.id && existing.ownerId !== req.user.id) {
        throw new AppError('You are not authorized to cancel this transaction', 403);
      }

      if (existing.status !== 'SCHEDULED') {
        throw new AppError('Only scheduled transactions can be cancelled before borrowing starts', 400);
      }

      await tx.$queryRaw`SELECT id, status FROM items WHERE id = ${existing.itemId} FOR UPDATE`;

      const cancelledTx = await tx.transaction.update({
        where: { id: transactionId },
        data: { status: 'CANCELLED' },
        include: TRANSACTION_INCLUDE,
      });

      await tx.borrowRequest.update({
        where: { id: existing.requestId },
        data: { status: 'CANCELLED' },
      });

      const otherActive = await tx.transaction.findFirst({
        where: {
          itemId: existing.itemId,
          id: { not: existing.id },
          status: { in: ACTIVE_LIFECYCLE_STATUSES },
        },
        select: { id: true },
      });

      const item = await tx.item.findUnique({
        where: { id: existing.itemId },
        select: { id: true, status: true },
      });

      if (!otherActive && item && item.status === 'BORROWED') {
        await tx.item.update({
          where: { id: item.id },
          data: { status: 'AVAILABLE' },
        });
        cancelledTx.item.status = 'AVAILABLE';
      }

      return cancelledTx;
    });

    res.status(200).json({
      success: true,
      message: 'Scheduled transaction cancelled',
      transaction: enrichTransaction(updated),
    });
  } catch (error) {
    next(error);
  }
}
