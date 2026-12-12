import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export const COOKIE_NAME = 'sharecircle_token';

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  city: true,
  area: true,
  latitude: true,
  longitude: true,
  profileImage: true,
  role: true,
  createdAt: true,
};

function getJwtSecret() {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server', 500);
  }
  return env.jwtSecret;
}

export function getCookieOptions() {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function signAuthToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    expiresIn: env.jwtExpiresIn || '7d',
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, getCookieOptions());
}

export function clearAuthCookie(res) {
  const { maxAge: _maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie(COOKIE_NAME, clearOptions);
}

export function extractTokenFromRequest(req) {
  const rawCookie = req.headers.cookie;
  if (rawCookie) {
    const pairs = rawCookie.split(';');
    for (const pair of pairs) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const name = pair.slice(0, idx).trim();
      if (name === COOKIE_NAME) {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      }
    }
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}
