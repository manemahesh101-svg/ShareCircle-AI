import prisma from '../config/prisma.js';
import { AppError } from './errorHandler.js';
import {
  extractTokenFromRequest,
  SAFE_USER_SELECT,
  verifyAuthToken,
} from '../utils/authUtils.js';

async function resolveAuthenticatedUser(req) {
  const token = extractTokenFromRequest(req);
  if (!token) return null;

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch {
    throw new AppError('Invalid or expired session. Please log in again.', 401);
  }

  const userId = Number(decoded?.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError('Invalid authentication token.', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  });

  if (!user) {
    throw new AppError('Authenticated user account no longer exists.', 401);
  }

  return user;
}

export async function protect(req, res, next) {
  try {
    const user = await resolveAuthenticatedUser(req);
    if (!user) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function optionalAuth(req, res, next) {
  try {
    req.user = await resolveAuthenticatedUser(req);
  } catch {
    req.user = null;
  }
  return next();
}
