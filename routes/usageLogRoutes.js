const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const adminOnly = require('../middleware/adminOnly');
const auth = require('../middleware/authMiddleware');
const UsageLog = require('../models/UsageLog');

const router = express.Router();

// GET /api/usage-logs
// Admin-only. Supports basic pagination and optional filters: entityType, actorId, center
router.get('/', auth, adminOnly, asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(200, Math.max(10, Number(req.query.limit || 50)));
  const skip = (page - 1) * limit;

  const q = {};
  // support comma-separated lists in query params for entityType and action
  if (req.query.entityType) {
    const vals = String(req.query.entityType).split(',').map(s => s.trim()).filter(Boolean);
    if (vals.length === 1) q.entityType = vals[0];
    else q.entityType = { $in: vals };
  }
  if (req.query.actorId) q['actor.id'] = req.query.actorId;
  if (req.query.center) q.center = req.query.center;
  if (req.query.action) {
    const acts = String(req.query.action).split(',').map(s => s.trim()).filter(Boolean);
    if (acts.length === 1) q.action = acts[0];
    else q.action = { $in: acts };
  }

  const total = await UsageLog.countDocuments(q);
  const logs = await UsageLog.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean();

  res.json({ total, page, limit, logs });
}));

module.exports = router;
