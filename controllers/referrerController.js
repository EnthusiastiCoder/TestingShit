const asyncHandler = require('../middleware/asyncHandler');
const Referrer = require('../models/Referrer');
const logUsage = require('../utils/logUsage');

exports.getReferrers = asyncHandler(async (req, res) => {
  const list = await Referrer.find().sort({ name: 1 });
  res.json(list);
});

exports.createReferrer = asyncHandler(async (req, res) => {
  const ref = await Referrer.create(req.body);
  (async () => { try { await logUsage(req, { action: 'create', entityType: 'Referrer', entityId: ref._id, before: null, after: ref.toObject ? ref.toObject() : ref }); } catch(e){} })();
  res.json(ref);
});

exports.updateReferrer = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await Referrer.findById(id).lean();
  const ref = await Referrer.findByIdAndUpdate(id, req.body, { new: true });
  (async () => { try { await logUsage(req, { action: 'update', entityType: 'Referrer', entityId: id, before, after: ref && ref.toObject ? ref.toObject() : ref }); } catch(e){} })();
  res.json(ref);
});

exports.deleteReferrer = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await Referrer.findById(id).lean();
  await Referrer.findByIdAndDelete(id);
  (async () => { try { await logUsage(req, { action: 'delete', entityType: 'Referrer', entityId: id, before, after: null }); } catch(e){} })();
  res.json({ message: "Referrer deleted" });
});