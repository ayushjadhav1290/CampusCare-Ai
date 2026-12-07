const AuditLog = require('../models/AuditLog');

async function recordAudit({ actorId, action, targetType, targetId, details = {}, req = null }) {
  try {
    await AuditLog.create({
      actor: actorId,
      action,
      targetType,
      targetId: String(targetId),
      details,
      ipAddress: req ? req.ip || '' : '',
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err.message);
  }
}

module.exports = { recordAudit };
