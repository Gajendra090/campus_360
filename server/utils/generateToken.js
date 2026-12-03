const jwt = require('jsonwebtoken');

/**
 * Generates a signed JSON Web Token (JWT)
 * @param {string} id - The MongoDB _id of the user
 * @param {string} role - The user's role (student, faculty, hod, admin)
 * @param {number} tokenVersion - Current revocation counter for user sessions
 * @returns {string} The signed JWT token string
 */
const generateToken = (id, role, tokenVersion = 0) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured in .env');
  }

  return jwt.sign(
    { id, role, tv: tokenVersion },
    process.env.JWT_SECRET,
    {
      expiresIn: '7d',
    }
  );
};

module.exports = generateToken;
