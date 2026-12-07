const nodemailer = require('nodemailer');
const config = require('./env');

const isSmtpConfigured = Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);

let transporter = null;
if (isSmtpConfigured) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });
} else {
  transporter = nodemailer.createTransport({
    jsonTransport: true,
  });
}

async function sendEmail({ to, subject, html, text }) {
  try {
    const info = await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html,
    });
    if (!isSmtpConfigured) {
      console.log(`[Mailer:DevFallback] Email queued for ${to} | Subject: ${subject}`);
    }
    return { sent: true, mode: isSmtpConfigured ? 'smtp' : 'json_log', messageId: info.messageId };
  } catch (err) {
    console.error('[Mailer] Failed to send email:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = { sendEmail, isSmtpConfigured };
