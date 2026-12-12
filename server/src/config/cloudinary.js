import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import env from './env.js';
import { AppError } from '../middleware/errorHandler.js';

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const UPLOADS_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../uploads'
);

export function isCloudinaryConfigured() {
  return Boolean(
    env.cloudinaryCloudName &&
      env.cloudinaryApiKey &&
      env.cloudinaryApiSecret &&
      !env.cloudinaryCloudName.startsWith('your_') &&
      !env.cloudinaryApiKey.startsWith('your_') &&
      !env.cloudinaryApiSecret.startsWith('your_')
  );
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

export function validateHttpImageUrl(urlValue, fieldLabel = 'Image') {
  const trimmed = String(urlValue || '').trim();

  if (trimmed.startsWith('data:image/')) {
    throw new AppError(
      `${fieldLabel} files cannot be stored directly in the database; upload first`,
      400
    );
  }

  // Allow bundled public/images or uploads relative static assets
  if (/^\/(images|uploads)\/[a-zA-Z0-9/._-]+\.(png|jpe?g|webp|gif)$/i.test(trimmed)) {
    if (trimmed.length > 500) {
      throw new AppError(`${fieldLabel} URL must be 500 characters or fewer`, 400);
    }
    return trimmed;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw new AppError(`${fieldLabel} must be a valid HTTP/HTTPS URL`, 400);
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new AppError(`${fieldLabel} URL must start with http:// or https://`, 400);
  }

  if (trimmed.length > 500) {
    throw new AppError(`${fieldLabel} URL must be 500 characters or fewer`, 400);
  }

  return trimmed;
}

async function saveBufferLocally(buffer, mimeType, subfolder, baseUrl) {
  const ext = MIME_EXTENSIONS[mimeType];
  if (!ext) {
    throw new AppError('Unsupported image format. Use JPEG, PNG, or WebP.', 400);
  }
  if (!buffer || buffer.length === 0) {
    throw new AppError('Uploaded image file is empty', 400);
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new AppError('Image file must be 5 MB or smaller', 400);
  }

  const targetDir = path.join(UPLOADS_ROOT, subfolder);
  await fs.mkdir(targetDir, { recursive: true });

  const filename = `${crypto.randomUUID()}${ext}`;
  await fs.writeFile(path.join(targetDir, filename), buffer);

  const normalizedBase = String(baseUrl || '').replace(/\/+$/, '');
  return `${normalizedBase}/uploads/${subfolder}/${filename}`;
}

export async function resolveProfileImage(imageInput, baseUrl = '') {
  if (imageInput === undefined) return undefined;
  if (imageInput === null || String(imageInput).trim() === '') return null;

  const trimmed = String(imageInput).trim();

  if (trimmed.startsWith('data:image/')) {
    if (isCloudinaryConfigured()) {
      const result = await cloudinary.uploader.upload(trimmed, {
        folder: 'sharecircle/profiles',
        transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }],
      });
      return result.secure_url;
    }

    const match = trimmed.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      throw new AppError('Invalid profile image data format', 400);
    }

    const buffer = Buffer.from(match[2], 'base64');
    return saveBufferLocally(buffer, match[1].toLowerCase(), 'profiles', baseUrl);
  }

  return validateHttpImageUrl(trimmed, 'Profile image');
}

function uploadBufferToCloudinary(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width: 1200, height: 900, crop: 'limit', quality: 'auto' }],
      },
      (error, result) => {
        if (error) {
          return reject(new AppError('Failed to upload image to Cloudinary', 502));
        }
        return resolve(result.secure_url);
      }
    );

    stream.end(buffer);
  });
}

export async function uploadItemImages(files, baseUrl = '') {
  if (isCloudinaryConfigured()) {
    const uploads = files.map((file) =>
      uploadBufferToCloudinary(file.buffer, 'sharecircle/items')
    );
    return Promise.all(uploads);
  }

  const localUploads = files.map((file) =>
    saveBufferLocally(file.buffer, file.mimetype, 'items', baseUrl)
  );
  return Promise.all(localUploads);
}
