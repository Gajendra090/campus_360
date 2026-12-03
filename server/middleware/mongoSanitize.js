/**
 * MongoDB NoSQL Query Injection Sanitizer Middleware (Express 5 compatible)
 * Shree Devi Institute of Technology (SDIT), Mangalore
 *
 * Strips keys starting with '$' or containing '.' from req.body, req.params,
 * and req.query (re-defining req.query as an own property so Express 5's
 * getter does not re-parse an unsanitized query string).
 */

const sanitizeObject = (target) => {
  if (!target || typeof target !== 'object') return target;

  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i++) {
      if (target[i] !== null && typeof target[i] === 'object') {
        sanitizeObject(target[i]);
      }
    }
    return target;
  }

  const keys = Object.keys(target);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (key.startsWith('$') || key.includes('.')) {
      delete target[key];
    } else if (target[key] !== null && typeof target[key] === 'object') {
      sanitizeObject(target[key]);
    }
  }
  return target;
};

const cloneAndSanitize = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => cloneAndSanitize(item));
  }
  const clean = {};
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) continue;
    const val = obj[key];
    clean[key] = val !== null && typeof val === 'object' ? cloneAndSanitize(val) : val;
  }
  return clean;
};

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const mongoSanitize = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeObject(req.body);
  }

  if (req.params && typeof req.params === 'object') {
    sanitizeObject(req.params);
  }

  // Express 5 exposes req.query as a prototype getter returning a fresh object on every read.
  // Clone, sanitize, and shadow req.query with an own property on req.
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = cloneAndSanitize(req.query);
    Object.defineProperty(req, 'query', {
      value: cleanQuery,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }

  next();
};

mongoSanitize.escapeRegex = escapeRegex;
module.exports = mongoSanitize;
