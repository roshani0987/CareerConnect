const path = require('path');
const dotenv = require('dotenv');

// Load backend/.env first, fallback to root .env
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const parseOrigins = (value) => {
  if (!value) {
    return [
      'http://localhost:5000',
      'http://127.0.0.1:5000',
      'http://localhost:5500',
      'http://127.0.0.1:5500',
    ];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT, 10) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/careerconnect',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'careerconnect_dev_jwt_secret_change_in_production_2026'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  rateLimitWindowMs:
    Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  rateLimitMax: Number.parseInt(process.env.RATE_LIMIT_MAX, 10) || 300,
  authRateLimitMax: Number.parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || 30,
  maxFileSizeBytes:
    (Number.parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 5) * 1024 * 1024,
  uploadsDir: path.resolve(__dirname, '..', 'uploads'),
};

if (env.nodeEnv === 'production' && (!env.jwtSecret || env.jwtSecret.length < 32)) {
  throw new Error(
    'FATAL: JWT_SECRET must be set to a strong string (32+ characters) in production.'
  );
}

module.exports = env;
