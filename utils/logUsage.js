// Lightweight usage logging helper. Best-effort: it swallows internal errors so it
// never interferes with controller logic. Call it in background (non-blocking) or
// await it inside try/catch if you prefer.
const UsageLog = require('../models/UsageLog');

/**
 * @param {Object} req - express request (used to extract actor, ip, ua, center)
 * @param {Object} data - { action, entityType, entityId, before, after, centerId }
 */
async function logUsage(req, data = {}) {
  try {
    const actor = (req && req.user) ? {
      id: req.user._id || req.user.id || null,
      name: req.user.name || req.user.username || null,
      role: req.user.role || null
    } : null;

    const ip = (req && (req.ip || req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']))) || null;
    const userAgent = (req && req.headers && req.headers['user-agent']) || '';

    const doc = {
      actor,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId || null,
      center: data.centerId || (req && req.centerId) || (req && req.user && req.user.center) || null,
      before: (typeof data.before !== 'undefined') ? data.before : null,
      after: (typeof data.after !== 'undefined') ? data.after : null,
      meta: { ip, userAgent }
    };

    // Best-effort create; do not throw to callers
    await UsageLog.create(doc);
  } catch (err) {
    // Never throw. Log internally for operators to inspect.
    // Keep console logging simple so it surfaces in common hosting logs.
    try { console.error('[UsageLog] failed to write log', err && err.message ? err.message : err); } catch (e) { /* swallow */ }
  }
}

module.exports = logUsage;
