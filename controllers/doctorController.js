const asyncHandler = require('../middleware/asyncHandler');
const Doctor = require('../models/Doctor');
const logUsage = require('../utils/logUsage');

exports.getDoctors = asyncHandler(async (req, res) => {
  const doctors = await Doctor.find().sort({ name: 1 });
  res.json(doctors);
});

exports.createDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.create(req.body);
  (async () => { try { await logUsage(req, { action: 'create', entityType: 'Doctor', entityId: doctor._id, before: null, after: doctor.toObject ? doctor.toObject() : doctor }); } catch(e){} })();
  res.json(doctor);
});

exports.updateDoctor = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await Doctor.findById(id).lean();
  const doctor = await Doctor.findByIdAndUpdate(id, req.body, { new: true });
  (async () => { try { await logUsage(req, { action: 'update', entityType: 'Doctor', entityId: id, before, after: doctor && doctor.toObject ? doctor.toObject() : doctor }); } catch(e){} })();
  res.json(doctor);
});

exports.deleteDoctor = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const before = await Doctor.findById(id).lean();
  await Doctor.findByIdAndDelete(id);
  (async () => { try { await logUsage(req, { action: 'delete', entityType: 'Doctor', entityId: id, before, after: null }); } catch(e){} })();
  res.json({ message: "Doctor deleted" });
});