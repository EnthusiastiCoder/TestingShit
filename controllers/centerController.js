const asyncHandler = require('../middleware/asyncHandler');
const Center = require('../models/Center');
const logUsage = require('../utils/logUsage');

exports.getCenters = asyncHandler(async (req, res) => {
  const centers = await Center.find().sort({ name: 1 });
  res.json(centers);
});

exports.getCenter = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.params.id);
  if (!center) return res.status(404).json({ message: 'Center not found' });
  res.json(center);
});

exports.createCenter = asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!body.name || !body.address) return res.status(400).json({ message: 'name and address are required' });
  // normalize doctors array
  if (Array.isArray(body.doctors)) {
    body.doctors = body.doctors.map(d => ({ name: String(d.name || '').trim(), visitAmt: Number(d.visitAmt || 0) }));
  }
  const center = await Center.create(body);
  (async () => { try { await logUsage(req, { action: 'create', entityType: 'Center', entityId: center._id, before: null, after: center.toObject ? center.toObject() : center }); } catch(e){} })();
  res.json(center);
});

exports.updateCenter = asyncHandler(async (req, res) => {
  const body = req.body || {};
  // sanitize doctors if present
  if (Array.isArray(body.doctors)) {
    body.doctors = body.doctors.map(d => ({ name: String(d.name || '').trim(), visitAmt: Number(d.visitAmt || 0) }));
  }
  // Fetch current doc to capture before snapshot. This ensures 'before' is accurate
  // even when the incoming update doesn't change any fields.
  const beforeCenter = await Center.findById(req.params.id).lean();
  if (!beforeCenter) return res.status(404).json({ message: 'Center not found' });

  const center = await Center.findByIdAndUpdate(req.params.id, body, { new: true });

  // Log center update with accurate before/after snapshots
  (async () => {
    try {
      const before = beforeCenter || null;
      const after = center && center.toObject ? center.toObject() : center;
      await logUsage(req, { action: 'update', entityType: 'Center', entityId: center._id, before, after });
    } catch (e) {}
  })();

  res.json(center);
});

exports.deleteCenter = asyncHandler(async (req, res) => {
  // Deleting centers is not allowed via the API. Return 403 to prevent accidental data loss.
  return res.status(403).json({ message: 'Deleting centers is not allowed' });
});

// Add a doctor to a center
exports.addDoctor = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.params.id);
  if (!center) return res.status(404).json({ message: 'Center not found' });
  const { name, visitAmt } = req.body || {};
  if (!name) return res.status(400).json({ message: 'doctor name required' });
  const before = center.toObject ? center.toObject() : JSON.parse(JSON.stringify(center));
  center.doctors.push({ name: String(name).trim(), visitAmt: Number(visitAmt || 0) });
  await center.save();
  const after = center.toObject ? center.toObject() : center;

  // try to identify the new doctor (last item)
  const newDoc = after.doctors && after.doctors.length ? after.doctors[after.doctors.length - 1] : null;
  (async () => { try { await logUsage(req, { action: 'create', entityType: 'Doctor', entityId: newDoc && newDoc._id ? newDoc._id : null, before: null, after: newDoc, centerId: center._id }); } catch(e){} })();
  res.json(center);
});

// Update a doctor by doctor subdoc id
exports.updateDoctor = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.params.id);
  if (!center) return res.status(404).json({ message: 'Center not found' });
  const docId = req.params.doctorId;
  // Always operate on the doctors array to avoid depending on Mongoose subdocument methods.
  const idx = center.doctors.findIndex(d => String(d._id) === String(docId));
  if (idx === -1) return res.status(404).json({ message: 'Doctor not found' });
  const { name, visitAmt } = req.body || {};
  const before = center.toObject ? center.toObject() : JSON.parse(JSON.stringify(center));
  if (name !== undefined) center.doctors[idx].name = String(name).trim();
  if (visitAmt !== undefined) center.doctors[idx].visitAmt = Number(visitAmt || 0);
  await center.save();
  const after = center.toObject ? center.toObject() : center;

  const beforeDoc = before.doctors && before.doctors.find(d => String(d._id) === String(docId)) || null;
  const afterDoc = after.doctors && after.doctors.find(d => String(d._id) === String(docId)) || null;
  (async () => { try { await logUsage(req, { action: 'update', entityType: 'Doctor', entityId: docId, before: beforeDoc, after: afterDoc, centerId: center._id }); } catch(e){} })();
  res.json(center);
});

// Delete doctor by subdoc id
exports.deleteDoctor = asyncHandler(async (req, res) => {
  const center = await Center.findById(req.params.id);
  if (!center) return res.status(404).json({ message: 'Center not found' });
  const docId = req.params.doctorId;
  // Use array filter approach consistently to remove the doctor entry.
  const exists = center.doctors.some(d => String(d._id) === String(docId));
  if (!exists) return res.status(404).json({ message: 'Doctor not found' });
  const before = center.toObject ? center.toObject() : JSON.parse(JSON.stringify(center));
  const docToDelete = before.doctors && before.doctors.find(d => String(d._id) === String(docId));
  center.doctors = center.doctors.filter(d => String(d._id) !== String(docId));
  await center.save();
  (async () => { try { await logUsage(req, { action: 'delete', entityType: 'Doctor', entityId: docId, before: docToDelete, after: null, centerId: center._id }); } catch(e){} })();
  res.json(center);
});