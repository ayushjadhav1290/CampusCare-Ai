const Notification = require('../models/Notification');
const { sendEmail } = require('../config/mailer');

async function notifyUser({
  user,
  type = 'system',
  title,
  message,
  link = '/matches',
  relatedItemId,
  relatedMatchId,
  sendMail = true,
}) {
  let emailSent = false;

  if (sendMail && user && user.email) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0;">Campus Care AI Notification</h2>
        <p style="color: #334155; font-size: 16px;">Hello ${user.name || 'Campus Member'},</p>
        <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border-left: 4px solid #4f46e5;">
          <strong style="color: #0f172a;">${title}</strong>
          <p style="color: #475569; margin: 8px 0 0 0;">${message}</p>
        </div>
        <p style="color: #64748b; font-size: 13px; margin-top: 20px;">
          Log into Campus Care AI to review details and complete next steps.
        </p>
      </div>
    `;
    const mailResult = await sendEmail({
      to: user.email,
      subject: `[Campus Care AI] ${title}`,
      text: `${title}\n\n${message}`,
      html,
    });
    emailSent = Boolean(mailResult.sent);
  }

  const notification = await Notification.create({
    user: user._id || user.id,
    type,
    title,
    message,
    link,
    relatedItemId,
    relatedMatchId,
    emailSent,
  });

  return notification;
}

module.exports = { notifyUser };
