import { Prisma } from '@prisma/client';
import prisma from '../config/prisma.js';
import {
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
  ITEM_STATUSES,
} from '../constants/itemConstants.js';
import { AppError } from '../middleware/errorHandler.js';
import { parsePagination } from './itemValidation.js';
import {
  calculateHaversineDistanceKm,
  getBoundingBox,
  parseCoordinates,
} from './locationUtils.js';

export const SAFE_OWNER_SELECT = {
  id: true,
  name: true,
  city: true,
  area: true,
  profileImage: true,
};

function startOfTodayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function parseDiscoveryFilters(query = {}, currentUser = null) {
  const { page, limit, skip } = parsePagination(query);
  const {
    category,
    condition,
    search,
    status,
    city,
    area,
    availableOnly,
    availableFrom,
    availableTo,
    sort = 'recent',
    lat,
    lng,
    radiusKm,
  } = query;

  if (category && category !== 'All' && !ITEM_CATEGORIES.includes(category)) {
    throw new AppError(`Invalid category filter: ${category}`, 400);
  }

  let normalizedCondition;
  if (condition && condition !== 'ALL') {
    normalizedCondition = String(condition).trim().toUpperCase();
    if (!ITEM_CONDITIONS.includes(normalizedCondition)) {
      throw new AppError(`Invalid condition filter: ${condition}`, 400);
    }
  }

  let normalizedStatus;
  if (status && status !== 'ALL') {
    normalizedStatus = String(status).trim().toUpperCase();
    if (!ITEM_STATUSES.includes(normalizedStatus)) {
      throw new AppError(`Invalid status filter: ${status}`, 400);
    }
  }

  const isAvailableOnly = availableOnly === 'true' || availableOnly === true;
  let parsedFrom = null;
  let parsedTo = null;
  let requestedDays = null;

  if (availableFrom) {
    parsedFrom = new Date(availableFrom);
    if (Number.isNaN(parsedFrom.getTime())) {
      throw new AppError('Invalid availableFrom date', 400);
    }
  }

  if (availableTo) {
    parsedTo = new Date(availableTo);
    if (Number.isNaN(parsedTo.getTime())) {
      throw new AppError('Invalid availableTo date', 400);
    }
  }

  if (parsedFrom && parsedTo) {
    if (parsedTo < parsedFrom) {
      throw new AppError('Availability end date must be on or after start date', 400);
    }
    const diffMs = parsedTo.getTime() - parsedFrom.getTime();
    requestedDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1);
  }

  const normalizedSort = String(sort || 'recent').trim().toLowerCase();
  if (normalizedSort !== 'recent' && normalizedSort !== 'nearest') {
    throw new AppError('Sort must be either "recent" or "nearest"', 400);
  }

  let refLat = null;
  let refLng = null;
  if (lat !== undefined || lng !== undefined) {
    if (lat === undefined || lng === undefined || lat === '' || lng === '') {
      throw new AppError('Both lat and lng are required when filtering by coordinates', 400);
    }
    const coords = parseCoordinates(lat, lng);
    refLat = coords.latitude;
    refLng = coords.longitude;
  } else if (
    typeof currentUser?.latitude === 'number' &&
    typeof currentUser?.longitude === 'number'
  ) {
    refLat = currentUser.latitude;
    refLng = currentUser.longitude;
  }

  let parsedRadiusKm = null;
  if (radiusKm !== undefined && radiusKm !== '') {
    parsedRadiusKm = Number(radiusKm);
    if (!Number.isFinite(parsedRadiusKm) || parsedRadiusKm <= 0 || parsedRadiusKm > 500) {
      throw new AppError('Search radius must be between 0.1 and 500 km', 400);
    }
  }

  return {
    page,
    limit,
    skip,
    category: category && category !== 'All' ? category : undefined,
    condition: normalizedCondition,
    status: normalizedStatus,
    search: search && String(search).trim() ? String(search).trim() : undefined,
    city: city && String(city).trim() ? String(city).trim() : undefined,
    area: area && String(area).trim() ? String(area).trim() : undefined,
    isAvailableOnly,
    parsedFrom,
    parsedTo,
    requestedDays,
    sort: normalizedSort,
    refLat,
    refLng,
    radiusKm: parsedRadiusKm,
  };
}

function buildPrismaWhere(filters) {
  const where = {};
  const today = startOfTodayUtc();

  if (filters.category) where.category = filters.category;
  if (filters.condition) where.condition = filters.condition;
  if (filters.city) where.city = { contains: filters.city };
  if (filters.area) where.area = { contains: filters.area };

  if (filters.isAvailableOnly || filters.parsedFrom || filters.parsedTo) {
    where.status = 'AVAILABLE';
    where.availabilityEnd = { gte: filters.parsedTo || today };
    if (filters.parsedFrom) {
      where.availabilityStart = { lte: filters.parsedFrom };
    }
    if (filters.requestedDays) {
      where.maxBorrowDays = { gte: filters.requestedDays };
    }
  } else if (filters.status) {
    where.status = filters.status;
  }

  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search } },
      { description: { contains: filters.search } },
    ];
  }

  return where;
}

function attachDistanceAndSanitizeOwner(item, refLat, refLng) {
  const ownerLat = item.owner?.latitude;
  const ownerLng = item.owner?.longitude;
  const distanceKm =
    refLat !== null && refLng !== null
      ? calculateHaversineDistanceKm(refLat, refLng, ownerLat, ownerLng)
      : null;

  const safeOwner = item.owner
    ? {
        id: item.owner.id,
        name: item.owner.name,
        city: item.owner.city,
        area: item.owner.area,
        profileImage: item.owner.profileImage,
      }
    : undefined;

  return {
    ...item,
    owner: safeOwner,
    distanceKm,
  };
}

function buildRawSqlWhereConditions(filters, boundingBox) {
  const conditions = [Prisma.sql`1 = 1`];
  const today = startOfTodayUtc();

  if (filters.category) {
    conditions.push(Prisma.sql`i.category = ${filters.category}`);
  }
  if (filters.condition) {
    conditions.push(Prisma.sql`i.condition = ${filters.condition}`);
  }
  if (filters.city) {
    const cityPattern = `%${filters.city}%`;
    conditions.push(Prisma.sql`i.city LIKE ${cityPattern}`);
  }
  if (filters.area) {
    const areaPattern = `%${filters.area}%`;
    conditions.push(Prisma.sql`i.area LIKE ${areaPattern}`);
  }
  if (filters.isAvailableOnly || filters.parsedFrom || filters.parsedTo) {
    conditions.push(Prisma.sql`i.status = 'AVAILABLE'`);
    conditions.push(Prisma.sql`i.availabilityEnd >= ${filters.parsedTo || today}`);
    if (filters.parsedFrom) {
      conditions.push(Prisma.sql`i.availabilityStart <= ${filters.parsedFrom}`);
    }
    if (filters.requestedDays) {
      conditions.push(Prisma.sql`i.maxBorrowDays >= ${filters.requestedDays}`);
    }
  } else if (filters.status) {
    conditions.push(Prisma.sql`i.status = ${filters.status}`);
  }
  if (filters.search) {
    const searchPattern = `%${filters.search}%`;
    conditions.push(
      Prisma.sql`(i.title LIKE ${searchPattern} OR i.description LIKE ${searchPattern})`
    );
  }
  if (boundingBox) {
    conditions.push(Prisma.sql`u.latitude IS NOT NULL AND u.longitude IS NOT NULL`);
    conditions.push(Prisma.sql`u.latitude BETWEEN ${boundingBox.minLat} AND ${boundingBox.maxLat}`);
    conditions.push(Prisma.sql`u.longitude BETWEEN ${boundingBox.minLng} AND ${boundingBox.maxLng}`);
  }

  return Prisma.join(conditions, ' AND ');
}

export async function discoverItems(query = {}, currentUser = null) {
  const filters = parseDiscoveryFilters(query, currentUser);
  const hasCoords = filters.refLat !== null && filters.refLng !== null;
  const useCoordinateSql = hasCoords && (filters.sort === 'nearest' || filters.radiusKm !== null);

  let total = 0;
  let items = [];

  if (useCoordinateSql) {
    const box = filters.radiusKm
      ? getBoundingBox(filters.refLat, filters.refLng, filters.radiusKm)
      : null;
    const whereSql = buildRawSqlWhereConditions(filters, box);
    const distanceExpr = Prisma.sql`(6371 * ACOS(LEAST(1, GREATEST(-1,
      COS(RADIANS(${filters.refLat})) * COS(RADIANS(u.latitude)) *
      COS(RADIANS(u.longitude) - RADIANS(${filters.refLng})) +
      SIN(RADIANS(${filters.refLat})) * SIN(RADIANS(u.latitude))
    ))))`;

    const radiusClause = filters.radiusKm
      ? Prisma.sql`AND ${distanceExpr} <= ${filters.radiusKm}`
      : Prisma.empty;

    const orderByClause =
      filters.sort === 'nearest'
        ? Prisma.sql`ORDER BY (u.latitude IS NULL OR u.longitude IS NULL) ASC, ${distanceExpr} ASC, i.createdAt DESC`
        : Prisma.sql`ORDER BY i.createdAt DESC`;

    const [countRows, idRows] = await Promise.all([
      prisma.$queryRaw`
        SELECT COUNT(*) AS total
        FROM items i
        INNER JOIN users u ON i.ownerId = u.id
        WHERE ${whereSql} ${radiusClause}
      `,
      prisma.$queryRaw`
        SELECT i.id
        FROM items i
        INNER JOIN users u ON i.ownerId = u.id
        WHERE ${whereSql} ${radiusClause}
        ${orderByClause}
        LIMIT ${filters.limit} OFFSET ${filters.skip}
      `,
    ]);

    total = Number(countRows?.[0]?.total || 0);
    const orderedIds = idRows.map((row) => Number(row.id));

    if (orderedIds.length > 0) {
      const fetched = await prisma.item.findMany({
        where: { id: { in: orderedIds } },
        include: {
          owner: {
            select: {
              ...SAFE_OWNER_SELECT,
              latitude: true,
              longitude: true,
            },
          },
        },
      });

      const byId = new Map(fetched.map((row) => [row.id, row]));
      items = orderedIds
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((item) => attachDistanceAndSanitizeOwner(item, filters.refLat, filters.refLng));
    }
  } else {
    const where = buildPrismaWhere(filters);
    const [countResult, foundItems] = await Promise.all([
      prisma.item.count({ where }),
      prisma.item.findMany({
        where,
        skip: filters.skip,
        take: filters.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          owner: {
            select: {
              ...SAFE_OWNER_SELECT,
              latitude: true,
              longitude: true,
            },
          },
        },
      }),
    ]);

    total = countResult;
    items = foundItems.map((item) =>
      attachDistanceAndSanitizeOwner(item, filters.refLat, filters.refLng)
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / filters.limit));

  return {
    items,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1,
    },
    location: {
      hasCoordinates: hasCoords,
      radiusKm: filters.radiusKm,
      sort: filters.sort,
    },
  };
}
