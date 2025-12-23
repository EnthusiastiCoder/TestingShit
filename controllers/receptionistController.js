const asyncHandler = require('../middleware/asyncHandler');
const Receptionist = require('../models/Receptionist');
const logUsage = require('../utils/logUsage');

exports.getReceptionists = asyncHandler(async (req, res) => {
  const recs = await Receptionist.find().populate('center');
  res.json(recs);
});

exports.createReceptionist = asyncHandler(async (req, res) => {
  const { name, username } = req.body;

  // Force role to 'receptionist' regardless of client-supplied value
  const center = req.user && req.user.center ? req.user.center : req.body.center;

  try {
    const newRec = await Receptionist.create({
      name,
      username,
      center,
      role: 'receptionist'
    });
    // Log create
    (async () => {
      try { await logUsage(req, { action: 'create', entityType: 'Receptionist', entityId: newRec._id, before: null, after: newRec.toObject ? newRec.toObject() : newRec, centerId: newRec.center }); } catch(e){}
    })();
    res.json(newRec);
  } catch (err) {
    // Duplicate username -> send 403 Forbidden with friendly message
    if (err && err.code === 11000 && err.keyPattern && err.keyPattern.username) {
      return res.status(403).json({ message: 'Username already taken' });
    }
    throw err;
  }
});

exports.updateReceptionist = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const { name, username } = req.body;

  // Only allow updating name and username. Do not allow role changes or center changes here.
  try {
    const rec = await Receptionist.findById(id);
    if (!rec) return res.status(404).json({ message: 'Receptionist not found' });
    const before = rec.toObject ? rec.toObject() : JSON.parse(JSON.stringify(rec));

    rec.name = name || rec.name;
    rec.username = username || rec.username;
    // Allow admins to change the receptionist's center
    if (req.body.center) {
      rec.center = req.body.center;
    }
    await rec.save();

    // Log update (non-blocking)
    (async () => {
      try { await logUsage(req, { action: 'update', entityType: 'Receptionist', entityId: rec._id, before, after: rec.toObject ? rec.toObject() : rec, centerId: rec.center }); } catch(e){}
    })();
    res.json(rec);
  } catch (err) {
    if (err && err.code === 11000 && err.keyPattern && err.keyPattern.username) {
      return res.status(403).json({ message: 'Username already taken' });
    }
    throw err;
  }
});

exports.deleteReceptionist = asyncHandler(async (req, res) => {
  const targetId = req.params.id;
  // Prevent admins from deleting their own receptionist account
  if (req.user && String(req.user._id) === String(targetId)) {
    return res.status(400).json({ message: 'Cannot delete your own receptionist account' });
  }

  const rec = await Receptionist.findById(targetId);
  if (!rec) return res.status(404).json({ message: 'Receptionist not found' });
  const before = rec.toObject ? rec.toObject() : JSON.parse(JSON.stringify(rec));
  await Receptionist.findByIdAndDelete(targetId);

  // Log delete (non-blocking)
  (async () => {
    try { await logUsage(req, { action: 'delete', entityType: 'Receptionist', entityId: targetId, before, after: null, centerId: rec.center }); } catch(e){}
  })();

  res.json({ message: "Receptionist deleted" });
});