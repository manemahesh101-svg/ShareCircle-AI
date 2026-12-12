import prisma from '../config/prisma.js';
import { uploadItemImages } from '../config/cloudinary.js';
import { ITEM_STATUSES } from '../constants/itemConstants.js';
import { AppError } from '../middleware/errorHandler.js';
import { discoverItems, SAFE_OWNER_SELECT } from '../utils/itemDiscovery.js';
import {
  parseAvailabilityDates,
  parsePagination,
  parsePositiveIntId,
  validateItemPayload,
  validateMaxBorrowDays,
} from '../utils/itemValidation.js';

async function findOwnedItemOrThrow(itemId, userId) {
  const item = await prisma.item.findUnique({
    where: { id: itemId },
  });

  if (!item) {
    throw new AppError('Item listing not found', 404);
  }

  if (item.ownerId !== userId) {
    throw new AppError('You are not authorized to modify this item listing', 403);
  }

  return item;
}

export async function uploadImages(req, res, next) {
  try {
    if (!req.files || req.files.length === 0) {
      throw new AppError('Please select at least one image file to upload', 400);
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const urls = await uploadItemImages(req.files, baseUrl);
    res.status(200).json({
      success: true,
      images: urls,
    });
  } catch (error) {
    next(error);
  }
}

export async function createItem(req, res, next) {
  try {
    const data = validateItemPayload(req.body, { isPartial: false });

    const item = await prisma.item.create({
      data: {
        ...data,
        ownerId: req.user.id,
        status: 'AVAILABLE',
      },
      include: {
        owner: { select: SAFE_OWNER_SELECT },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Item listing created successfully',
      item,
    });
  } catch (error) {
    next(error);
  }
}

export async function getItems(req, res, next) {
  try {
    const result = await discoverItems(req.query, req.user);
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyItems(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { status } = req.query;

    const where = { ownerId: req.user.id };

    if (status && status !== 'ALL') {
      const normalizedStatus = String(status).toUpperCase();
      if (!ITEM_STATUSES.includes(normalizedStatus)) {
        throw new AppError(`Invalid status filter: ${status}`, 400);
      }
      where.status = normalizedStatus;
    }

    const [total, items] = await Promise.all([
      prisma.item.count({ where }),
      prisma.item.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          owner: { select: SAFE_OWNER_SELECT },
        },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      items,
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

export async function getItemById(req, res, next) {
  try {
    const itemId = parsePositiveIntId(req.params.id, 'item ID');

    const item = await prisma.item.findUnique({
      where: { id: itemId },
      include: {
        owner: { select: SAFE_OWNER_SELECT },
      },
    });

    if (!item) {
      throw new AppError('Item listing not found', 404);
    }

    res.status(200).json({
      success: true,
      item,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateItem(req, res, next) {
  try {
    const itemId = parsePositiveIntId(req.params.id, 'item ID');
    const existingItem = await findOwnedItemOrThrow(itemId, req.user.id);

    const data = validateItemPayload(req.body, {
      isPartial: true,
      existingItem,
    });

    if (Object.keys(data).length === 0) {
      throw new AppError('No fields provided to update', 400);
    }

    if (existingItem.status === 'BORROWED' && data.status && data.status !== 'BORROWED') {
      throw new AppError('Cannot change status while the item is currently borrowed', 400);
    }

    const updatedItem = await prisma.item.update({
      where: { id: itemId },
      data,
      include: {
        owner: { select: SAFE_OWNER_SELECT },
      },
    });

    res.status(200).json({
      success: true,
      message: 'Item listing updated successfully',
      item: updatedItem,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateItemStatus(req, res, next) {
  try {
    const itemId = parsePositiveIntId(req.params.id, 'item ID');
    const existingItem = await findOwnedItemOrThrow(itemId, req.user.id);

    if (existingItem.status === 'BORROWED') {
      throw new AppError('Cannot activate or deactivate an item that is currently borrowed', 400);
    }

    const requestedStatus = req.body?.status
      ? String(req.body.status).trim().toUpperCase()
      : existingItem.status === 'AVAILABLE'
        ? 'UNAVAILABLE'
        : 'AVAILABLE';

    if (requestedStatus !== 'AVAILABLE' && requestedStatus !== 'UNAVAILABLE') {
      throw new AppError('Status can only be set to AVAILABLE or UNAVAILABLE', 400);
    }

    const updatedItem = await prisma.item.update({
      where: { id: itemId },
      data: { status: requestedStatus },
      include: {
        owner: { select: SAFE_OWNER_SELECT },
      },
    });

    res.status(200).json({
      success: true,
      message:
        requestedStatus === 'AVAILABLE'
          ? 'Item listing activated'
          : 'Item listing deactivated',
      item: updatedItem,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateItemAvailability(req, res, next) {
  try {
    const itemId = parsePositiveIntId(req.params.id, 'item ID');
    const existingItem = await findOwnedItemOrThrow(itemId, req.user.id);

    const startVal =
      req.body?.availabilityStart !== undefined
        ? req.body.availabilityStart
        : existingItem.availabilityStart;
    const endVal =
      req.body?.availabilityEnd !== undefined
        ? req.body.availabilityEnd
        : existingItem.availabilityEnd;

    const { availabilityStart, availabilityEnd } = parseAvailabilityDates(startVal, endVal);
    const data = { availabilityStart, availabilityEnd };

    if (req.body?.maxBorrowDays !== undefined) {
      data.maxBorrowDays = validateMaxBorrowDays(req.body.maxBorrowDays);
    }

    const updatedItem = await prisma.item.update({
      where: { id: itemId },
      data,
      include: {
        owner: { select: SAFE_OWNER_SELECT },
      },
    });

    res.status(200).json({
      success: true,
      message: 'Item availability updated successfully',
      item: updatedItem,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteItem(req, res, next) {
  try {
    const itemId = parsePositiveIntId(req.params.id, 'item ID');
    const existingItem = await findOwnedItemOrThrow(itemId, req.user.id);

    if (existingItem.status === 'BORROWED') {
      throw new AppError('Cannot delete an item that is currently borrowed', 400);
    }

    await prisma.item.delete({
      where: { id: itemId },
    });

    res.status(200).json({
      success: true,
      message: 'Item listing deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}
