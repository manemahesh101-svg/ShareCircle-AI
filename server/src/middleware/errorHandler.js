import env from '../config/env.js';

export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Handle malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Invalid JSON payload';
  }

  // Handle known Prisma request & initialization errors without exposing database internals
  if (
    err.name === 'PrismaClientInitializationError' ||
    String(err.message || '').includes('Environment variable not found: DATABASE_URL')
  ) {
    statusCode = 503;
    message =
      'Database is not configured or unreachable. Set DATABASE_URL in server/.env, ensure MySQL is running, and run Prisma migrations.';
  } else if (err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with this unique value already exists';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Invalid reference to a related record';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record was not found';
  }

  if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);
  }

  const response = {
    success: false,
    message: statusCode >= 500 && env.nodeEnv === 'production' ? 'Internal server error' : message,
  };

  if (env.nodeEnv === 'development' && err.stack && statusCode >= 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}
