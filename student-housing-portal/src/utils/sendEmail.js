const nodemailer = require('nodemailer');

/**
 * Sends an email using SMTP credentials from environment variables.
 * Used for: email verification, password reset, owner verification notices.
 *
 * @param {Object} options
 * @param {string} options.to - recipient email
 * @param {string} options.subject - email subject
 * @param {string} options.html - HTML body
 */
const sendEmail = async ({ to, subject, html }) => {
  // If SMTP isn't configured (e.g. local dev), log instead of throwing,
  // so the rest of the flow (e.g. registration) doesn't break.
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.warn('[Email] SMTP not configured. Skipping email send. Would have sent:', { to, subject });
    return { skipped: true };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  });

  return info;
};

module.exports = sendEmail;
