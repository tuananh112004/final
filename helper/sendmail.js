const nodemailer = require('nodemailer');
const logger = require('../helper/logger');

// Build transporter from environment with sensible fallbacks. Prefer explicit SMTP settings.
function buildTransporter() {
  const service = process.env.EMAIL_SERVICE; // e.g., 'gmail'
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  const host = process.env.EMAIL_HOST; // e.g., smtp.gmail.com
  const port = process.env.EMAIL_PORT ? Number(process.env.EMAIL_PORT) : undefined;
  const secure = process.env.EMAIL_SECURE === 'true';

  if (service && user && pass) {
    return nodemailer.createTransport({ service, auth: { user, pass } });
  }

  if (host && user && pass) {
    const opts = { host, auth: { user, pass } };
    if (port) opts.port = port;
    if (typeof secure === 'boolean') opts.secure = secure;
    return nodemailer.createTransport(opts);
  }

  // If only user+pass provided, try to infer common SMTP settings (e.g., Gmail)
  if (!service && !host && user && pass) {
    const lower = String(user).toLowerCase();
    // common Gmail shortcut
    if (lower.endsWith('@gmail.com')) {
      return nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    }

    // try a best-effort host guess (smtp.<domain>) using TLS on port 587
    const domain = user.split('@')[1];
    if (domain) {
      const guessHost = `smtp.${domain}`;
      const opts = { host: guessHost, port: port || 587, auth: { user, pass }, secure: secure || false };
      return nodemailer.createTransport(opts);
    }
  }

  // If no config found, throw to surface the configuration issue early
  throw new Error('Email transporter not configured. Set EMAIL_SERVICE+EMAIL_USER+EMAIL_PASS or EMAIL_HOST+EMAIL_USER+EMAIL_PASS in env');
}

// sendMail: returns the nodemailer info object on success, throws on failure
module.exports.sendMail = async (to, subject, html) => {
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  if (!from) {
    throw new Error('Sender email is not configured (EMAIL_FROM or EMAIL_USER)');
  }

  let transporter;
  try {
    transporter = buildTransporter();
  } catch (confErr) {
    // In development, don't fail hard: log and simulate a send so flows that rely on email (OTP) continue.
    logger.error('sendMail configuration error', confErr.message);
    if ((process.env.NODE_ENV || 'development') === 'production') {
      throw confErr;
    }
    logger.warn('sendMail: running in non-production mode with no SMTP config — emails will be simulated in logs');
    // return a simulated info object similar to nodemailer
    const fakeInfo = { simulated: true, to, subject, html };
    logger.info('Simulated email', fakeInfo);
    return fakeInfo;
  }

  const mailOptions = {
    from,
    to,
    subject,
    html
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info('Email sent', { to, response: info && (info.response || info) });
    return info;
  } catch (err) {
    logger.error('sendMail error', err && err.message ? err.message : err);
    throw err; // propagate so callers can handle/notify
  }
};