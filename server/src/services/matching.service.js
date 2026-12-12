import prisma from '../config/prisma.js';
import { ITEM_CATEGORIES } from '../constants/itemConstants.js';
import { calculateHaversineDistanceKm } from '../utils/locationUtils.js';
import { SAFE_OWNER_SELECT } from '../utils/itemDiscovery.js';
import { todayUtcDateOnly, toUtcDateOnly } from '../utils/requestValidation.js';

const STOP_WORDS = new Set([
  'i',
  'me',
  'my',
  'we',
  'our',
  'need',
  'want',
  'looking',
  'look',
  'search',
  'find',
  'borrow',
  'rent',
  'get',
  'use',
  'for',
  'a',
  'an',
  'the',
  'of',
  'to',
  'in',
  'on',
  'at',
  'near',
  'nearby',
  'around',
  'close',
  'location',
  'area',
  'city',
  'neighborhood',
  'please',
  'with',
  'some',
  'any',
  'day',
  'days',
  'week',
  'weeks',
  'night',
  'nights',
  'weekend',
  'couple',
  'machine',
]);

const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fourteen: 14,
};

const SYNONYM_GROUPS = [
  ['drill', 'driller', 'hammer drill', 'cordless drill', 'power drill', 'screwdriver'],
  ['ladder', 'step ladder', 'stepladder', 'scaffold'],
  ['wrench', 'spanner', 'pliers', 'toolbox', 'tool', 'tools', 'saw', 'hammer'],
  ['laptop', 'notebook', 'macbook', 'thinkpad', 'chromebook', 'ultrabook', 'computer'],
  ['camera', 'dslr', 'mirrorless', 'lens', 'tripod'],
  ['projector', 'beamer', 'screen'],
  ['speaker', 'bluetooth speaker', 'soundbar', 'audio', 'microphone', 'headphones'],
  ['book', 'books', 'novel', 'textbook', 'textbooks', 'manual', 'guide', 'reader', 'java', 'programming'],
  ['bicycle', 'bike', 'cycle', 'mtb', 'mountain bike', 'mountain bicycle', 'road bike', 'hybrid bike', 'scooter'],
  ['badminton', 'racket', 'racquet', 'tennis', 'cricket', 'football', 'sports', 'fitness', 'dumbbell', 'dumbbells', 'yoga', 'tent', 'camping'],
  ['mixer', 'blender', 'grinder', 'microwave', 'oven', 'toaster', 'air fryer', 'vacuum', 'iron', 'kettle', 'coffee', 'espresso', 'appliance', 'appliances'],
  ['guitar', 'acoustic', 'keyboard', 'piano', 'violin', 'instrument', 'music'],
  ['chair', 'desk', 'study table', 'office chair', 'furniture', 'table'],
];

const CATEGORY_KEYWORDS = {
  Tools: [
    'drill',
    'driller',
    'hammer',
    'screwdriver',
    'wrench',
    'spanner',
    'saw',
    'ladder',
    'stepladder',
    'toolbox',
    'tool',
    'tools',
    'cutter',
    'pliers',
    'sander',
    'bosch',
    'stanley',
    'electric screwdriver',
    'cordless drill',
  ],
  Laptops: [
    'laptop',
    'laptops',
    'macbook',
    'thinkpad',
    'notebook',
    'chromebook',
    'ultrabook',
    'dell',
    'hp',
    'lenovo',
  ],
  Electronics: [
    'electronics',
    'camera',
    'dslr',
    'mirrorless',
    'projector',
    'speaker',
    'bluetooth',
    'headphones',
    'earbuds',
    'microphone',
    'monitor',
    'tablet',
    'ipad',
    'calculator',
    'scientific',
    'console',
    'playstation',
    'charger',
    'tripod',
    'canon',
    'sony',
    'epson',
    'jbl',
  ],
  Books: [
    'book',
    'books',
    'novel',
    'textbook',
    'textbooks',
    'java',
    'programming',
    'fiction',
    'nonfiction',
    'study',
    'guide',
    'encyclopedia',
    'reading',
  ],
  'Sports Equipment': [
    'sports',
    'badminton',
    'racket',
    'racquet',
    'tennis',
    'cricket',
    'bat',
    'football',
    'basketball',
    'dumbbell',
    'dumbbells',
    'weights',
    'yoga',
    'fitness',
    'yonex',
    'golf',
    'helmet',
  ],
  Bicycles: [
    'bicycle',
    'bicycles',
    'bike',
    'cycle',
    'mtb',
    'trek',
    'btwin',
    'decathlon',
    'road bike',
    'hybrid bike',
  ],
  'Home Appliances': [
    'appliance',
    'appliances',
    'mixer',
    'blender',
    'kitchenaid',
    'microwave',
    'oven',
    'toaster',
    'vacuum',
    'cleaner',
    'iron',
    'kettle',
    'air fryer',
    'coffee',
    'heater',
    'fan',
  ],
  Other: [
    'tent',
    'camping',
    'suitcase',
    'luggage',
    'chair',
    'office chair',
    'table',
    'study table',
    'desk',
    'guitar',
    'acoustic',
    'instrument',
    'umbrella',
    'board game',
  ],
};

const RELATED_CATEGORIES = {
  Tools: ['Home Appliances', 'Other'],
  Laptops: ['Electronics'],
  Electronics: ['Laptops', 'Home Appliances'],
  Books: ['Other'],
  'Sports Equipment': ['Bicycles', 'Other'],
  Bicycles: ['Sports Equipment', 'Other'],
  'Home Appliances': ['Electronics', 'Tools'],
  Other: ['Tools', 'Sports Equipment'],
};

export function normalizeSearchText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractRequestedDurationDays(normalizedText) {
  if (!normalizedText) return null;

  const numericMatch = normalizedText.match(/\b(\d+)\s*(day|days|night|nights|week|weeks)\b/);
  if (numericMatch) {
    const value = Number.parseInt(numericMatch[1], 10);
    const unit = numericMatch[2];
    return unit.startsWith('week') ? value * 7 : value;
  }

  for (const [word, num] of Object.entries(NUMBER_WORDS)) {
    const wordRegex = new RegExp(`\\b${word}\\s+(day|days|night|nights|week|weeks)\\b`);
    const match = normalizedText.match(wordRegex);
    if (match) {
      return match[1].startsWith('week') ? num * 7 : num;
    }
  }

  if (/\ba couple of days\b|\bweekend\b/.test(normalizedText)) return 2;
  if (/\ba week\b|\bone week\b/.test(normalizedText)) return 7;

  return null;
}

function expandSynonyms(tokens) {
  const expanded = new Set(tokens);
  const fullPhrase = tokens.join(' ');

  for (const group of SYNONYM_GROUPS) {
    const matched = group.some(
      (term) => expanded.has(term) || (term.includes(' ') && fullPhrase.includes(term))
    );
    if (matched) {
      for (const term of group) {
        expanded.add(term);
        for (const sub of term.split(' ')) {
          expanded.add(sub);
        }
      }
    }
  }

  return Array.from(expanded);
}

export function detectCategory(normalizedText, expandedTokens, explicitCategory) {
  if (explicitCategory && ITEM_CATEGORIES.includes(explicitCategory)) {
    return explicitCategory;
  }

  let bestCategory = null;
  let bestHits = 0;

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let hits = 0;
    for (const kw of keywords) {
      if (kw.includes(' ')) {
        if (normalizedText.includes(kw)) hits += 2;
      } else if (expandedTokens.includes(kw)) {
        hits += 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestCategory = category;
    }
  }

  return bestCategory;
}

export function parseUserRequirement(rawQuery, context = {}) {
  const normalized = normalizeSearchText(rawQuery);
  const durationDays =
    context.durationDays !== undefined && context.durationDays !== null && context.durationDays !== ''
      ? Number(context.durationDays)
      : extractRequestedDurationDays(normalized);

  // Remove duration phrases so "two" doesn't pollute item keywords
  const cleanedForKeywords = normalized
    .replace(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|fourteen)\s+(day|days|night|nights|week|weeks)\b/g, ' ')
    .replace(/\ba couple of days\b/g, ' ');

  const rawTokens = cleanedForKeywords
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

  const uniqueTokens = Array.from(new Set(rawTokens));
  const expandedKeywords = expandSynonyms(uniqueTokens);
  const category = detectCategory(normalized, expandedKeywords, context.category);

  const intent = /\b(lend|share|list|give)\b/.test(normalized) ? 'Share' : 'Borrow';

  const mentionsNearby = /\b(near|nearby|around|my location|close)\b/.test(normalized);
  const locationLabel =
    [context.area, context.city].filter(Boolean).join(', ') ||
    (mentionsNearby ? "User's nearby area" : 'Any neighborhood');

  const itemName =
    uniqueTokens.length > 0
      ? uniqueTokens
          .slice(0, 3)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      : category || 'Any available item';

  return {
    rawQuery: String(rawQuery || '').trim(),
    normalizedQuery: normalized,
    itemName,
    keywords: uniqueTokens,
    expandedKeywords,
    category,
    durationDays: Number.isFinite(durationDays) && durationDays > 0 ? durationDays : null,
    location: locationLabel,
    intent,
  };
}

function computeCategorySimilarityScore(item, parsed) {
  const titleNorm = normalizeSearchText(item.title);
  const descNorm = normalizeSearchText(item.description);
  const categoryMatch = Boolean(parsed.category && item.category === parsed.category);
  const relatedMatch = Boolean(
    parsed.category && RELATED_CATEGORIES[parsed.category]?.includes(item.category)
  );

  // If user didn't pass text keywords (e.g., general recommendations)
  if (parsed.keywords.length === 0) {
    if (categoryMatch) return 100;
    if (relatedMatch) return 65;
    return 75;
  }

  let directKeywordHits = 0;
  for (const kw of parsed.keywords) {
    if (titleNorm.includes(kw)) {
      directKeywordHits += 2;
    } else if (descNorm.includes(kw)) {
      directKeywordHits += 1;
    }
  }

  let synonymHits = 0;
  for (const syn of parsed.expandedKeywords) {
    if (parsed.keywords.includes(syn)) continue;
    if (titleNorm.includes(syn) || descNorm.includes(syn)) {
      synonymHits += 1;
    }
  }

  const maxDirectPoints = parsed.keywords.length * 2;
  const directRatio = Math.min(1, directKeywordHits / maxDirectPoints);

  let score = 0;
  if (directKeywordHits > 0) {
    score += Math.round(directRatio * 70);
  } else if (synonymHits > 0) {
    score += Math.min(55, 35 + synonymHits * 10);
  }

  if (categoryMatch) {
    score += 30;
  } else if (relatedMatch) {
    score += 15;
  }

  return Math.min(100, score);
}

function computeLocationScore(item, context) {
  const refLat = typeof context.lat === 'number' ? context.lat : null;
  const refLng = typeof context.lng === 'number' ? context.lng : null;
  const ownerLat = item.owner?.latitude;
  const ownerLng = item.owner?.longitude;

  let distanceKm = null;
  let score = 50;

  if (
    refLat !== null &&
    refLng !== null &&
    typeof ownerLat === 'number' &&
    typeof ownerLng === 'number'
  ) {
    distanceKm = calculateHaversineDistanceKm(refLat, refLng, ownerLat, ownerLng);
    if (distanceKm <= 1) score = 100;
    else if (distanceKm <= 3) score = 90;
    else if (distanceKm <= 5) score = 78;
    else if (distanceKm <= 10) score = 62;
    else if (distanceKm <= 25) score = 40;
    else score = Math.max(10, Math.round(100 - distanceKm * 2.5));
  } else if (context.area || context.city) {
    const itemArea = normalizeSearchText(item.area);
    const itemCity = normalizeSearchText(item.city);
    const userArea = normalizeSearchText(context.area);
    const userCity = normalizeSearchText(context.city);

    if (userArea && itemArea && itemArea === userArea && (!userCity || itemCity === userCity)) {
      score = 95;
    } else if (userCity && itemCity && itemCity === userCity) {
      score = 72;
    } else {
      score = 25;
    }
  }

  return { locationScore: score, distanceKm };
}

function computeAvailabilityScore(item) {
  if (item.status !== 'AVAILABLE') return 0;

  const today = todayUtcDateOnly();
  const availStart = toUtcDateOnly(item.availabilityStart, 'availabilityStart');
  const availEnd = toUtcDateOnly(item.availabilityEnd, 'availabilityEnd');

  if (availEnd < today) return 0;
  if (availStart <= today) return 100;

  const daysUntilStart = Math.round((availStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (daysUntilStart <= 7) return 75;
  return 55;
}

function computeDurationScore(item, requestedDays) {
  const maxDays = Number(item.maxBorrowDays) || 1;
  if (!requestedDays) {
    if (maxDays >= 7) return 90;
    if (maxDays >= 3) return 75;
    return 60;
  }

  const today = todayUtcDateOnly();
  const availStart = toUtcDateOnly(item.availabilityStart, 'availabilityStart');
  const availEnd = toUtcDateOnly(item.availabilityEnd, 'availabilityEnd');
  const effectiveStart = availStart > today ? availStart : today;
  const windowDays = Math.max(
    0,
    Math.round((availEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24))
  );

  if (maxDays >= requestedDays && windowDays >= requestedDays) {
    return 100;
  }

  if (maxDays >= requestedDays - 2 && windowDays >= requestedDays - 2) {
    return 60;
  }

  return 25;
}

function buildRecommendationReason({ item, parsed, breakdown, distanceKm }) {
  const reasons = [];

  if (breakdown.categorySimilarity >= 70) {
    reasons.push(`Strong keyword & ${item.category} match`);
  } else if (breakdown.categorySimilarity >= 30) {
    reasons.push(`Matches ${item.category} category`);
  } else {
    reasons.push(`Alternative in ${item.category}`);
  }

  if (distanceKm !== null) {
    reasons.push(distanceKm < 0.1 ? 'Very close (< 0.1 km)' : `~${distanceKm} km away`);
  } else if (item.area) {
    reasons.push(`Located in ${item.area}, ${item.city}`);
  }

  if (breakdown.availabilityScore === 100) {
    reasons.push('Available immediately');
  } else if (breakdown.availabilityScore > 0) {
    reasons.push(`Available from ${String(item.availabilityStart).slice(0, 10)}`);
  }

  if (parsed.durationDays) {
    if (item.maxBorrowDays >= parsed.durationDays) {
      reasons.push(`Supports ${parsed.durationDays}-day borrow (max ${item.maxBorrowDays} days)`);
    } else {
      reasons.push(`Max borrow ${item.maxBorrowDays} days (requested ${parsed.durationDays})`);
    }
  } else {
    reasons.push(`Borrow up to ${item.maxBorrowDays} days`);
  }

  return reasons.join(' • ');
}

function sanitizeAndScoreItem(item, parsed, context) {
  const categorySimilarity = computeCategorySimilarityScore(item, parsed);
  const { locationScore, distanceKm } = computeLocationScore(item, context);
  const availabilityScore = computeAvailabilityScore(item);
  const durationScore = computeDurationScore(item, parsed.durationDays);

  const finalScore = Math.round(
    categorySimilarity * 0.4 +
      locationScore * 0.25 +
      availabilityScore * 0.2 +
      durationScore * 0.15
  );

  const breakdown = {
    categorySimilarity,
    locationScore,
    availabilityScore,
    durationScore,
  };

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
    item: {
      ...item,
      owner: safeOwner,
      distanceKm,
    },
    matchPercentage: finalScore,
    scoreBreakdown: breakdown,
    reason: buildRecommendationReason({ item, parsed, breakdown, distanceKm }),
  };
}

export async function findSmartMatches({ query = '', user = null, context = {}, limit = 12 } = {}) {
  const resolvedContext = {
    city: context.city || user?.city || '',
    area: context.area || user?.area || '',
    lat:
      context.lat !== undefined && context.lat !== null && context.lat !== ''
        ? Number(context.lat)
        : typeof user?.latitude === 'number'
          ? user.latitude
          : null,
    lng:
      context.lng !== undefined && context.lng !== null && context.lng !== ''
        ? Number(context.lng)
        : typeof user?.longitude === 'number'
          ? user.longitude
          : null,
    category: context.category,
    durationDays: context.durationDays,
  };

  const parsedQuery = parseUserRequirement(query, resolvedContext);
  const today = todayUtcDateOnly();

  const where = {
    status: 'AVAILABLE',
    availabilityEnd: { gte: today },
    ...(user?.id ? { ownerId: { not: user.id } } : {}),
  };

  const availableListings = await prisma.item.findMany({
    where,
    take: 150,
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
  });

  const scoredAvailable = availableListings
    .map((item) => sanitizeAndScoreItem(item, parsedQuery, resolvedContext))
    .sort((a, b) => b.matchPercentage - a.matchPercentage);

  const hasKeywords = parsedQuery.keywords.length > 0;
  let recommendations = [];
  let alternatives = [];

  if (!hasKeywords && !parsedQuery.category) {
    recommendations = scoredAvailable.slice(0, limit);
  } else {
    // Primary recommendations: strong or partial item/category matches
    recommendations = scoredAvailable
      .filter((entry) =>
        hasKeywords
          ? entry.scoreBreakdown.categorySimilarity >= 35
          : entry.scoreBreakdown.categorySimilarity >= 30
      )
      .slice(0, limit);

    // If exact/strong matches are unavailable, suggest available alternatives
    const hasExactMatch = recommendations.some(
      (entry) => entry.scoreBreakdown.categorySimilarity >= 65
    );

    if (recommendations.length === 0 || !hasExactMatch) {
      const recIds = new Set(recommendations.map((r) => r.item.id));
      const relatedCats = parsedQuery.category
        ? RELATED_CATEGORIES[parsedQuery.category] || []
        : [];

      alternatives = scoredAvailable
        .filter((entry) => !recIds.has(entry.item.id))
        .filter(
          (entry) =>
            !parsedQuery.category ||
            entry.item.category === parsedQuery.category ||
            relatedCats.includes(entry.item.category) ||
            recommendations.length === 0
        )
        .slice(0, 6)
        .map((entry) => ({
          ...entry,
          reason: `Suggested alternative • ${entry.reason}`,
        }));
    }
  }

  return {
    parsedQuery,
    recommendations,
    alternatives,
  };
}
