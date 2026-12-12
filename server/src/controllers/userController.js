import prisma from '../config/prisma.js';
import { resolveProfileImage } from '../config/cloudinary.js';
import { AppError } from '../middleware/errorHandler.js';
import { SAFE_USER_SELECT } from '../utils/authUtils.js';
import { parseCoordinates } from '../utils/locationUtils.js';

export function getProfile(req, res) {
  res.status(200).json({
    success: true,
    user: req.user,
  });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, city, area, phone, profileImage, latitude, longitude } = req.body || {};
    const updateData = {};

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
        throw new AppError('Full name must be between 2 and 120 characters', 400);
      }
      updateData.name = cleanName;
    }

    if (city !== undefined) {
      const cleanCity = String(city).trim();
      if (!cleanCity || cleanCity.length > 100) {
        throw new AppError('City is required and must be 100 characters or fewer', 400);
      }
      updateData.city = cleanCity;
    }

    if (area !== undefined) {
      const cleanArea = String(area).trim();
      if (!cleanArea || cleanArea.length > 150) {
        throw new AppError('Area is required and must be 150 characters or fewer', 400);
      }
      updateData.area = cleanArea;
    }

    if (phone !== undefined) {
      const cleanPhone = phone === null ? '' : String(phone).trim();
      if (cleanPhone.length > 20) {
        throw new AppError('Phone number must be 20 characters or fewer', 400);
      }
      updateData.phone = cleanPhone || null;
    }

    if (profileImage !== undefined) {
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      updateData.profileImage = await resolveProfileImage(profileImage, baseUrl);
    }

    if (latitude !== undefined || longitude !== undefined) {
      if (latitude === undefined || longitude === undefined) {
        throw new AppError('Both latitude and longitude must be provided together', 400);
      }
      const coords = parseCoordinates(latitude, longitude);
      updateData.latitude = coords.latitude;
      updateData.longitude = coords.longitude;
    }

    if (Object.keys(updateData).length === 0) {
      throw new AppError('No profile fields provided to update', 400);
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: updateData,
      select: SAFE_USER_SELECT,
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
}
