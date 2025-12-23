const asyncHandler = require('../middleware/asyncHandler');
const Patient = require('../models/Patient');
const logUsage = require('../utils/logUsage');

exports.searchByPhone = asyncHandler(async (req, res) => {
  const { phone } = req.query;
  const patients = await Patient.find({ phone });
  res.json(patients);
});

exports.createPatient = asyncHandler(async (req, res) => {
  const patient = await Patient.create(req.body);
  (async () => { try { await logUsage(req, { action: 'create', entityType: 'Patient', entityId: patient._id, before: null, after: patient.toObject ? patient.toObject() : patient }); } catch(e){} })();
  res.json(patient);
});