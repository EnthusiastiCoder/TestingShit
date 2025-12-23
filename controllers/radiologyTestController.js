const asyncHandler = require('../middleware/asyncHandler');
const RadiologyTest = require('../models/RadiologyTest');
const logUsage = require('../utils/logUsage');

exports.getRadiologyTests = asyncHandler(async (req, res) => {
  const tests = await RadiologyTest.find().sort({ name: 1 });
  res.json(tests);
});

exports.createRadiologyTest = asyncHandler(async (req, res) => {
  const test = await RadiologyTest.create(req.body);
  (async () => {
    try { await logUsage(req, { action: 'create', entityType: 'RadiologyTest', entityId: test._id, before: null, after: test.toObject ? test.toObject() : test }); } catch(e){}
  })();
  res.json(test);
});

exports.updateRadiologyTest = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await RadiologyTest.findById(id).lean();
  const test = await RadiologyTest.findByIdAndUpdate(id, req.body, { new: true });
  (async () => {
    try { await logUsage(req, { action: 'update', entityType: 'RadiologyTest', entityId: id, before, after: test && test.toObject ? test.toObject() : test }); } catch(e){}
  })();
  res.json(test);
});

exports.deleteRadiologyTest = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await RadiologyTest.findById(id).lean();
  await RadiologyTest.findByIdAndDelete(id);
  (async () => {
    try { await logUsage(req, { action: 'delete', entityType: 'RadiologyTest', entityId: id, before, after: null }); } catch(e){}
  })();
  res.json({ message: "Radiology test deleted" });
});