const nodemailer = require('nodemailer');

const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host) {
    return null;
  }

  const transportConfig = {
    host,
    port,
    secure,
  };

  if (user && pass) {
    transportConfig.auth = { user, pass };
  }

  return nodemailer.createTransport(transportConfig);
};

/**
 * Send a password reset link to the user's registered email address.
 * Never logs reset tokens or full reset URLs.
 */
const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn('Password reset email skipped: SMTP_HOST is not configured.');
    return { sent: false, skipped: true };
  }

  const fromAddress =
    process.env.SMTP_FROM ||
    process.env.SMTP_USER ||
    'Campus360 <no-reply@campus360.local>';

  const safeName = name || 'Campus360 User';

  await transporter.sendMail({
    from: fromAddress,
    to,
    subject: 'Campus360 Password Reset Request (Expires in 15 Minutes)',
    text:
      `Hello ${safeName},\n\n` +
      `We received a request to reset your Campus360 password.\n` +
      `Open the following single-use link within 15 minutes to set a new password:\n\n` +
      `${resetUrl}\n\n` +
      `If you did not request this, you can safely ignore this email.\n` +
      `— Campus360 (SDIT Mangalore)`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1e293b;">
        <h2 style="color: #312e81;">Campus360 Password Reset</h2>
        <p>Hello ${safeName},</p>
        <p>We received a request to reset your Campus360 account password.</p>
        <p>Click the button below to choose a new password. This single-use link expires in <strong>15 minutes</strong>:</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b;">
          If the button does not work, copy and paste this URL into your browser:<br />
          <span style="word-break: break-all;">${resetUrl}</span>
        </p>
        <p style="font-size: 12px; color: #64748b;">
          If you did not request a password reset, please ignore this email. Your password will remain unchanged.
        </p>
      </div>
    `,
  });

  return { sent: true, skipped: false };
};

module.exports = {
  sendPasswordResetEmail,
};
