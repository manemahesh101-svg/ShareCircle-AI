import { AppError } from '../middleware/errorHandler.js';

const EARTH_RADIUS_KM = 6371;

export function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function parseCoordinates(rawLat, rawLng) {
  if (rawLat === undefined && rawLng === undefined) {
    return { latitude: undefined, longitude: undefined };
  }
  if (rawLat === null && rawLng === null) {
    return { latitude: null, longitude: null };
  }
  if (rawLat === '' && rawLng === '') {
    return { latitude: null, longitude: null };
  }

  const latitude = Number(rawLat);
  const longitude = Number(rawLng);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new AppError('Invalid latitude or longitude coordinates', 400);
  }

  return { latitude, longitude };
}

export function calculateHaversineDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function getBoundingBox(lat, lng, radiusKm) {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(0.01, Math.abs(Math.cos(toRadians(lat))));
  const lngDelta = radiusKm / (111.32 * cosLat);

  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLng: Math.max(-180, lng - lngDelta),
    maxLng: Math.min(180, lng + lngDelta),
  };
}
