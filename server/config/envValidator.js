/**
 * Environment Variables Validator for Campus360
 * Shree Devi Institute of Technology (SDIT), Mangalore
 * 
 * Verifies critical configuration on startup to prevent silent failures in production.
 */

const validateEnv = () => {
  const errors = [];
  const warnings = [];

  // 1. Check Port
  const port = process.env.PORT || 5000;
  if (isNaN(Number(port)) || Number(port) <= 0 || Number(port) > 65535) {
    errors.push(`Invalid PORT specified: "${process.env.PORT}". Must be a valid port number between 1 and 65535.`);
  }

  // 2. Check MongoDB URI
  if (!process.env.MONGODB_URI || !process.env.MONGODB_URI.trim()) {
    errors.push('MONGODB_URI environment variable is required and must not be empty.');
  } else if (!process.env.MONGODB_URI.startsWith('mongodb://') && !process.env.MONGODB_URI.startsWith('mongodb+srv://')) {
    errors.push('MONGODB_URI must start with "mongodb://" or "mongodb+srv://".');
  }

  // 3. Check JWT Secret
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || !jwtSecret.trim()) {
    errors.push('JWT_SECRET environment variable is missing. Authentication cannot function securely without a secret key.');
  } else if (process.env.NODE_ENV === 'production') {
    if (jwtSecret.length < 32) {
      errors.push('JWT_SECRET is too short for production use. It must be at least 32 characters long.');
    }
    if (jwtSecret === 'sdit_campus360_super_secret_jwt_key_2026') {
      warnings.push('⚠️ SECURITY WARNING: You are using the default development JWT_SECRET in production. Generate a random high-entropy secret using "openssl rand -hex 64".');
    }
  }

  // 4. Block demo-only environment variables in production
  if (process.env.NODE_ENV === 'production') {
    if (process.env.CAMPUS360_DB_MODE && process.env.CAMPUS360_DB_MODE.trim()) {
      errors.push('CAMPUS360_DB_MODE must be unset when NODE_ENV=production.');
    }
    if (process.env.DEMO_SEED_PASSWORD && process.env.DEMO_SEED_PASSWORD.trim()) {
      errors.push('DEMO_SEED_PASSWORD must be unset when NODE_ENV=production.');
    }
  }

  // 5. Output validation status
  if (warnings.length > 0) {
    warnings.forEach((w) => console.warn(w));
  }

  if (errors.length > 0) {
    console.error('\n❌ FATAL: Campus360 Configuration Validation Failed:');
    errors.forEach((err, idx) => console.error(`  ${idx + 1}. ${err}`));
    console.error('\nPlease verify your server/.env configuration before starting the server.\n');
    process.exit(1);
  }

  return {
    port: Number(port),
    nodeEnv: process.env.NODE_ENV || 'development',
    isValid: true,
  };
};

module.exports = validateEnv;
