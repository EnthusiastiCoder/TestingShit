const asyncHandler = require('../middleware/asyncHandler');
const PathologyTest = require('../models/PathologyTest');
const logUsage = require('../utils/logUsage');

exports.getPathologyTests = asyncHandler(async (req, res) => {
  const tests = await PathologyTest.find().sort({ name: 1 });
  res.json(tests);
});

exports.createPathologyTest = asyncHandler(async (req, res) => {
  const test = await PathologyTest.create(req.body);
  (async () => { try { await logUsage(req, { action: 'create', entityType: 'PathologyTest', entityId: test._id, before: null, after: test.toObject ? test.toObject() : test }); } catch(e){} })();
  res.json(test);
});

exports.updatePathologyTest = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await PathologyTest.findById(id).lean();
  const test = await PathologyTest.findByIdAndUpdate(id, req.body, { new: true });
  (async () => { try { await logUsage(req, { action: 'update', entityType: 'PathologyTest', entityId: id, before, after: test && test.toObject ? test.toObject() : test }); } catch(e){} })();
  res.json(test);
});

exports.deletePathologyTest = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await PathologyTest.findById(id).lean();
  await PathologyTest.findByIdAndDelete(id);
  (async () => { try { await logUsage(req, { action: 'delete', entityType: 'PathologyTest', entityId: id, before, after: null }); } catch(e){} })();
  res.json({ message: 'Pathology test deleted' });
});
