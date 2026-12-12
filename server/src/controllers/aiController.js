import { AppError } from '../middleware/errorHandler.js';
import { findSmartMatches } from '../services/matching.service.js';
import { parseCoordinates } from '../utils/locationUtils.js';

export async function matchItems(req, res, next) {
  try {
    const { query, city, area, lat, lng, category, durationDays } = req.body || {};

    if (!query || !String(query).trim()) {
      throw new AppError('Please enter a search query describing what you need', 400);
    }
    if (String(query).trim().length > 300) {
      throw new AppError('Search query must be 300 characters or fewer', 400);
    }

    let coords = { latitude: undefined, longitude: undefined };
    if (lat !== undefined || lng !== undefined) {
      if (lat === undefined || lng === undefined || lat === '' || lng === '') {
        throw new AppError('Both lat and lng must be provided together', 400);
      }
      coords = parseCoordinates(lat, lng);
    }

    const result = await findSmartMatches({
      query: String(query).trim(),
      user: req.user,
      context: {
        city,
        area,
        lat: coords.latitude,
        lng: coords.longitude,
        category,
        durationDays,
      },
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getRecommendations(req, res, next) {
  try {
    const { query = '', city, area, lat, lng, category, durationDays } = req.query || {};

    let coords = { latitude: undefined, longitude: undefined };
    if (lat !== undefined || lng !== undefined) {
      if (lat === undefined || lng === undefined || lat === '' || lng === '') {
        throw new AppError('Both lat and lng must be provided together', 400);
      }
      coords = parseCoordinates(lat, lng);
    }

    const result = await findSmartMatches({
      query: String(query).trim(),
      user: req.user,
      context: {
        city,
        area,
        lat: coords.latitude,
        lng: coords.longitude,
        category,
        durationDays,
      },
      limit: 6,
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
