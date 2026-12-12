import bcrypt from 'bcryptjs';
import prisma from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  clearAuthCookie,
  SAFE_USER_SELECT,
  setAuthCookie,
  signAuthToken,
} from '../utils/authUtils.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export async function register(req, res, next) {
  try {
    const { name, email, password, confirmPassword, city, area, phone } = req.body || {};

    const cleanName = String(name || '').trim();
    const cleanEmail = normalizeEmail(email);
    const cleanCity = String(city || '').trim();
    const cleanArea = String(area || '').trim();
    const cleanPhone = phone !== undefined && phone !== null ? String(phone).trim() : '';

    if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
      throw new AppError('Full name must be between 2 and 120 characters', 400);
    }
    if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 255) {
      throw new AppError('Please provide a valid email address', 400);
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      throw new AppError('Password must be between 6 and 128 characters', 400);
    }
    if (password !== confirmPassword) {
      throw new AppError('Password and confirm password do not match', 400);
    }
    if (!cleanCity || cleanCity.length > 100) {
      throw new AppError('City is required and must be 100 characters or fewer', 400);
    }
    if (!cleanArea || cleanArea.length > 150) {
      throw new AppError('Area is required and must be 150 characters or fewer', 400);
    }
    if (cleanPhone.length > 20) {
      throw new AppError('Phone number must be 20 characters or fewer', 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existingUser) {
      throw new AppError('An account with this email already exists', 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        phone: cleanPhone || null,
        city: cleanCity,
        area: cleanArea,
      },
      select: SAFE_USER_SELECT,
    });

    const token = signAuthToken(user.id);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      user,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);

    if (!EMAIL_REGEX.test(cleanEmail) || typeof password !== 'string' || !password) {
      throw new AppError('Email and password are required', 400);
    }

    const userRecord = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: {
        ...SAFE_USER_SELECT,
        password: true,
      },
    });

    if (!userRecord) {
      throw new AppError('Invalid email or password', 401);
    }

    const isPasswordValid = await bcrypt.compare(password, userRecord.password);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401);
    }

    const { password: _passwordHash, ...safeUser } = userRecord;
    const token = signAuthToken(safeUser.id);
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res) {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
}

export function getMe(req, res) {
  res.status(200).json({
    success: true,
    user: req.user,
  });
}
