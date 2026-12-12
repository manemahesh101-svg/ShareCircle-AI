import prisma from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { parsePagination, parsePositiveIntId } from '../utils/itemValidation.js';

const SAFE_REVIEW_USER_SELECT = {
  id: true,
  name: true,
  city: true,
  area: true,
  profileImage: true,
  createdAt: true,
};

const REVIEW_INCLUDE = {
  reviewer: { select: SAFE_REVIEW_USER_SELECT },
  reviewedUser: { select: SAFE_REVIEW_USER_SELECT },
  transaction: {
    select: {
      id: true,
      borrowDate: true,
      expectedReturnDate: true,
      actualReturnDate: true,
      item: {
        select: {
          id: true,
          title: true,
          category: true,
        },
      },
    },
  },
};

export async function getUserRatingSummary(userId) {
  const agg = await prisma.review.aggregate({
    where: { reviewedUserId: userId },
    _avg: { rating: true },
    _count: { id: true },
  });

  const totalReviews = agg._count?.id || 0;
  const averageRating = agg._avg?.rating ? Math.round(agg._avg.rating * 10) / 10 : 0;

  return {
    averageRating,
    totalReviews,
  };
}

export async function createReview(req, res, next) {
  try {
    const transactionId = parsePositiveIntId(req.body?.transactionId, 'transaction ID');
    const rating = Number(req.body?.rating);
    const rawComment = req.body?.comment;
    const comment =
      rawComment !== undefined && rawComment !== null ? String(rawComment).trim() : '';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError('Rating must be a whole number between 1 and 5 stars', 400);
    }

    if (comment.length > 1000) {
      throw new AppError('Review comment must be 1000 characters or fewer', 400);
    }

    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!transaction) {
      throw new AppError('Transaction not found', 404);
    }

    const isBorrower = transaction.borrowerId === req.user.id;
    const isOwner = transaction.ownerId === req.user.id;

    if (!isBorrower && !isOwner) {
      throw new AppError('Only participants of this transaction can submit a review', 403);
    }

    if (transaction.status !== 'COMPLETED') {
      throw new AppError('Reviews can only be submitted after the transaction is completed', 400);
    }

    const reviewedUserId = isBorrower ? transaction.ownerId : transaction.borrowerId;

    if (reviewedUserId === req.user.id) {
      throw new AppError('You cannot review yourself', 400);
    }

    const existing = await prisma.review.findUnique({
      where: {
        transactionId_reviewerId: {
          transactionId,
          reviewerId: req.user.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new AppError('You have already submitted a review for this transaction', 409);
    }

    const review = await prisma.review.create({
      data: {
        transactionId,
        reviewerId: req.user.id,
        reviewedUserId,
        rating,
        comment: comment || null,
      },
      include: REVIEW_INCLUDE,
    });

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      review,
    });
  } catch (error) {
    next(error);
  }
}

export async function getReviewsForUser(req, res, next) {
  try {
    const userId = parsePositiveIntId(req.params.userId, 'user ID');
    const { page, limit, skip } = parsePagination(req.query);

    const publicUser = await prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_REVIEW_USER_SELECT,
    });

    if (!publicUser) {
      throw new AppError('User profile not found', 404);
    }

    const [ratingSummary, total, reviews] = await Promise.all([
      getUserRatingSummary(userId),
      prisma.review.count({ where: { reviewedUserId: userId } }),
      prisma.review.findMany({
        where: { reviewedUserId: userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: REVIEW_INCLUDE,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      user: publicUser,
      ratingSummary,
      reviews,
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

export async function getMyReviews(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const type = String(req.query.type || 'received').trim().toLowerCase();

    if (type !== 'received' && type !== 'given') {
      throw new AppError('Review type filter must be "received" or "given"', 400);
    }

    const where =
      type === 'given' ? { reviewerId: req.user.id } : { reviewedUserId: req.user.id };

    const [ratingSummary, total, reviews] = await Promise.all([
      getUserRatingSummary(req.user.id),
      prisma.review.count({ where }),
      prisma.review.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: REVIEW_INCLUDE,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      type,
      ratingSummary,
      reviews,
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
