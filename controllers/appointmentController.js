const asyncHandler = require('../middleware/asyncHandler');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Center = require('../models/Center');
const logUsage = require('../utils/logUsage');

exports.createAppointment = asyncHandler(async (req, res) => {
  const data = req.body || {};
  data.createdBy = req.user && req.user._id;
  data.center = req.centerId;

  // Patient handling: strict schema. Client must send `patient` as an object.
  if (!data.patient || typeof data.patient !== 'object') {
    return res.status(400).json({ message: 'patient object is required in the request body' });
  }

  // normalize incoming fields from data.patient
  const incoming = data.patient || {};
  const patient = {
    name: (incoming.name || '').trim(),
    phone: (incoming.phone || '').trim(),
    gender: incoming.gender,
    dob: incoming.dob,
    certainDOB: (typeof incoming.certainDOB === 'boolean') ? incoming.certainDOB : false,
    address: incoming.address || ''
  };

  // minimal required fields
  if (!patient.name || !patient.phone) {
    return res.status(400).json({ message: 'patient.name and patient.phone are required' });
  }

  // Try to find existing patient by exact name + phone
  let foundPatient = await Patient.findOne({ name: patient.name, phone: patient.phone });
  if (foundPatient) {
    // If incoming address is provided and different, update stored address. If address missing, do nothing.
    const updates = {};
    if (patient.address && patient.address !== (foundPatient.address || '')) updates.address = patient.address;
    // allow updating stored dob / certainDOB from appointment form if provided
    if (patient.dob && String(patient.dob) !== String(foundPatient.dob || '')) updates.dob = patient.dob;
    if (typeof incoming.certainDOB === 'boolean' && incoming.certainDOB !== Boolean(foundPatient.certainDOB)) updates.certainDOB = incoming.certainDOB;
    if (Object.keys(updates).length) {
      try { await Patient.findByIdAndUpdate(foundPatient._id, updates); } catch (e) { /* ignore update errors */ }
    }
  } else {
    // Not found: to create a patient we require gender, dob and address to be present
    if (!patient.gender || !patient.dob || !patient.address) {
      return res.status(400).json({ message: 'Patient not found. To create a new patient, please provide gender, dob and address in addition to name and phone.' });
    }

    try {
      foundPatient = await Patient.create({
        name: patient.name,
        phone: patient.phone,
        gender: patient.gender,
        dob: patient.dob,
        certainDOB: patient.certainDOB,
        address: patient.address
      });
    } catch (err) {
      return res.status(400).json({ message: 'Failed to create patient. Ensure provided patient fields are valid.' });
    }
  }

  // attach the canonical patient snapshot to the appointment payload (no DB ids stored on appointment)
  data.patient = {
    name: patient.name,
    phone: patient.phone,
    gender: patient.gender,
    dob: patient.dob,
    certainDOB: patient.certainDOB,
    address: patient.address
  };

  // Referrer: accept a simple object { name, phone } for autofill (no ids)
  if (data.referrer) {
    if (typeof data.referrer === 'object') {
      const name = data.referrer.name || '';
      const phone = data.referrer.phone || '';
      data.referrer = { name: String(name).trim(), phone: String(phone).trim() };
    } else {
      return res.status(400).json({ message: 'referrer must be an object like { name, phone } — referrer ids are not accepted' });
    }
  } else if (data.referrerSnapshot) {
    // migrate legacy snapshot to referrer
    const rs = data.referrerSnapshot || {};
    data.referrer = { name: rs.name || '', phone: rs.phone || '' };
    delete data.referrerSnapshot;
  }

  // Normalize referrer: if missing or both fields are empty, store explicitly as null
  if (!data.referrer || typeof data.referrer !== 'object') {
    data.referrer = null;
  } else {
    // trim values and coerce empty to null
    const name = String(data.referrer.name || '').trim();
    const phone = String(data.referrer.phone || '').trim();
    if (!name && !phone) {
      data.referrer = null;
    } else {
      data.referrer = { name, phone };
    }
  }

  // Radiology tests: strict — accept array of snapshot objects (no ids/strings)
  if (Array.isArray(data.radiologyTests) && data.radiologyTests.length) {
    const radSnapshots = [];
    for (const t of data.radiologyTests) {
      // require object shape and at least name + price
      if (!t || typeof t !== 'object' || typeof t.name !== 'string' || (typeof t.price !== 'number' && typeof t.price !== 'string')) {
        return res.status(400).json({ message: 'radiologyTests must be an array of objects like { name: string, price: number, lab?: string, labPhone?: string }' });
      }
      const price = Number(t.price || 0);
      const snap = {
        name: t.name,
        price,
        lab: t.lab || t.labName || '',
        labPhone: t.labPhone || ''
      };
      radSnapshots.push(snap);
    }
    data.radiologyTests = radSnapshots;
  }
  

  // Pathology tests: strict — accept array of snapshot objects (no ids/strings)
  if (Array.isArray(data.pathologyTests) && data.pathologyTests.length) {
    const pathSnapshots = [];
    for (const t of data.pathologyTests) {
      // require object shape and name + price or selectedType
      if (!t || typeof t !== 'object' || typeof t.name !== 'string' || (typeof t.price !== 'number' && typeof t.price !== 'string')) {
        return res.status(400).json({ message: 'pathologyTests must be an array of objects like { name: string, selectedType: "internal"|"external", price: number, vial?: string, internalPrice?: number, externalPrice?: number, lab?: string, labPhone?: string }' });
      }
      const selectedType = t.selectedType || 'external';
      if (!['internal','external'].includes(selectedType)) {
        return res.status(400).json({ message: 'pathologyTests.selectedType must be "internal" or "external"' });
      }
  const price = Number(t.price || 0);
      const snap = {
        name: t.name,
        vial: t.vial || '',
        internalPrice: Number(t.internalPrice || 0),
        externalPrice: Number(t.externalPrice || 0),
        selectedType,
        price,
        lab: t.lab || '',
        labPhone: t.labPhone || ''
      };
      pathSnapshots.push(snap);
    }
    data.pathologyTests = pathSnapshots;
  }
  

  // Move barcode if provided (legacy -> pathologyBarcode)
  if (data.barcode && !data.pathologyBarcode) {
    data.pathologyBarcode = data.barcode;
    delete data.barcode;
  }

  // OPD doctors: require strict schema and validate against center's doctor entries
  if (Array.isArray(data.opdDoctors) && data.opdDoctors.length) {
    const center = await Center.findById(data.center).lean();
    if (!center) {
      return res.status(400).json({ message: 'Center not found for appointment' });
    }
    if (!Array.isArray(center.doctors)) {
      return res.status(400).json({ message: 'Center has no doctors configured' });
    }

    // Validate shape strictly: each item must be an object with doctorName (string) and visitAmt (number)
    for (const item of data.opdDoctors) {
      if (!item || typeof item !== 'object' || typeof item.doctorName !== 'string' || (typeof item.visitAmt !== 'number' && typeof item.visitAmt !== 'string')) {
        return res.status(400).json({ message: 'opdDoctors must be an array of objects like { doctorName: string, visitAmt: number }' });
      }

      const doctorName = item.doctorName;
      const providedAmt = Number(item.visitAmt);
      const found = center.doctors.find(x => x && x.name === doctorName);
      if (!found) {
        return res.status(400).json({ message: `Unknown doctor '${doctorName}' for this center` });
      }

      const centerAmt = Number(found.visitAmt || 0);
      if (providedAmt !== centerAmt) {
        return res.status(400).json({ message: `visitAmt for doctor '${doctorName}' does not match center record` });
      }
    }

    // Input is valid and matches center records; normalize to snapshots
    data.opdDoctors = data.opdDoctors.map(d => ({ doctorName: d.doctorName, visitAmt: Number(d.visitAmt) }));
  }

  // compute visiting bill from normalized opdDoctors if present
  const computeVisitingBill = () => {
    if (!Array.isArray(data.opdDoctors) || !data.opdDoctors.length) return 0;
    return data.opdDoctors.reduce((s, it) => s + (Number(it.visitAmt) || 0), 0);
  };

  // create appointment
  // Ensure billing object exists and populate per-section final amounts
  data.billing = data.billing || {};
  // radiologyFinalAmt/pathologyFinalAmt may be supplied at top-level or in billing
  const radFinal = (typeof data.radiologyFinalAmt !== 'undefined') ? Number(data.radiologyFinalAmt || 0) : (Number(data.radiologyFinalAmt) || 0);
  const pathFinal = (typeof data.pathologyFinalAmt !== 'undefined') ? Number(data.pathologyFinalAmt || 0) : (Number(data.pathologyFinalAmt) || 0);
  const visitFinal = (typeof data.billing.visitingFinalAmt !== 'undefined') ? Number(data.billing.visitingFinalAmt || 0) : computeVisitingBill();

  data.billing.visitingFinalAmt = visitFinal;
  data.billing.radiologyFinalAmt = (typeof data.billing.radiologyFinalAmt !== 'undefined') ? Number(data.billing.radiologyFinalAmt || 0) : radFinal;
  data.billing.pathologyFinalAmt = (typeof data.billing.pathologyFinalAmt !== 'undefined') ? Number(data.billing.pathologyFinalAmt || 0) : pathFinal;

  // billAmt: default to sum of per-section finals if not explicitly provided
  if (typeof data.billing.billAmt === 'undefined' || data.billing.billAmt === null) {
    data.billing.billAmt = (Number(data.billing.visitingFinalAmt || 0) + Number(data.billing.radiologyFinalAmt || 0) + Number(data.billing.pathologyFinalAmt || 0));
  }
  // finalAmt remains as provided or defaults to 0
  data.billing.finalAmt = (typeof data.billing.finalAmt !== 'undefined') ? Number(data.billing.finalAmt || 0) : 0;

  const appt = await Appointment.create(data);
  // Fire-and-forget usage log (full snapshot). Run in background and never block response.
  (async () => {
    try {
      const after = appt && appt.toObject ? appt.toObject() : appt;
      await logUsage(req, { action: 'create', entityType: 'Appointment', entityId: appt._id, before: null, after, centerId: data.center });
    } catch (e) { /* intentionally swallow */ }
  })();
  res.json(appt);
});

// Helper: parse ISO date or return null
function parseDateSafe(val) {
  if (!val) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

// escape regex special chars for building safe RegExp from user input
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

exports.getVisibleAppointments = asyncHandler(async (req, res) => {
  // Default window: last 1 day -> 1 week ahead
  const now = new Date();
  const defaultStart = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 1 day ago
  const defaultEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 1 week ahead

  // allow optional query params (ISO strings)
  const qStart = parseDateSafe(req.query.startDate) || defaultStart;
  const qEnd = parseDateSafe(req.query.endDate) || defaultEnd;

  // If user is admin, allow optional centers filter (comma-separated ids)
  const isAdmin = req.user && req.user.role === 'admin';

  // build base query. For non-admins we apply a default date window or provided start/end.
  // Admins should see all appointments by default; only apply appointmentDate filter for admins
  // when they explicitly pass startDate or endDate query params.
  let query = {};
  if (!isAdmin) {
    // Non-admin/receptionist: only appointments for their center and date window
    query.appointmentDate = { $gte: qStart, $lte: qEnd };
    // centerScope middleware sets req.centerId (string). Use that.
    query.center = req.centerId;
  } else {
    // admin: optional centers filter
    if (req.query.centers) {
      const raw = String(req.query.centers || '');
      const ids = raw.split(',').map(x => x.trim()).filter(Boolean);
      if (ids.length) query.center = { $in: ids };
    }
    // If admin provided startDate or endDate explicitly, apply a filter accordingly
    if (req.query.startDate || req.query.endDate) {
      const af = {};
      if (req.query.startDate) af.$gte = qStart;
      if (req.query.endDate) af.$lte = qEnd;
      if (Object.keys(af).length) query.appointmentDate = af;
    }
  }

  // Search: optional free-text `q` query param. Perform case-insensitive partial matches
  // across common snapshot/text fields in the appointment document.
  const rawQ = (req.query.q || '').trim();
  if (rawQ) {
    const re = new RegExp(escapeRegex(rawQ), 'i');
    const orClause = [
      { 'patient.name': re },
      { 'patient.phone': re },
      { 'patient.address': re },
      { remark: re },
      { 'referrer.name': re },
      { 'referrer.phone': re },
      { 'radiologyTests.name': re },
      { 'radiologyTests.lab': re },
      { 'radiologyTests.labPhone': re },
      { 'pathologyTests.name': re },
      { 'pathologyTests.lab': re },
      { 'pathologyTests.labPhone': re },
      { 'pathologyTests.vial': re },
      { 'pathologyTests.vialRequirement': re },
      { 'opdDoctors.doctorName': re },
      { 'files.originalName': re },
      { pathologyBarcode: re },
      { 'center.name': re }
    ];

    // If the query looks like a number, also match numeric price/billing fields exactly
    const maybeNum = Number(rawQ.replace(/[^0-9.\-]/g, ''));
    if (!Number.isNaN(maybeNum)) {
      const n = maybeNum;
      orClause.push(
        { 'radiologyTests.price': n },
        { 'pathologyTests.price': n },
        { 'billing.finalAmt': n },
        { 'billing.billAmt': n },
        { 'billing.visitingFinalAmt': n },
        { 'billing.radiologyFinalAmt': n },
        { 'billing.pathologyFinalAmt': n }
      );
    }

    // Combine with existing query via $and so we keep center / date filters intact
    if (Object.keys(query).length) {
      query = { $and: [query, { $or: orClause }] };
    } else {
      query = { $or: orClause };
    }
  }

  // fetch appointments sorted by appointmentDate (earliest first)
  // populate center for admin so we can group by center in the response
  const findQuery = Appointment.find(query).sort({ appointmentDate: 1 }).populate('createdBy');
  if (isAdmin) findQuery.populate('center');

  const appts = await findQuery.lean();

  if (!isAdmin) {
    return res.json(appts);
  }

  // For admin: group appointments by center
  const groups = {};
  for (const a of appts) {
    const cId = a.center && a.center._id ? String(a.center._id) : 'unknown';
    if (!groups[cId]) groups[cId] = { center: a.center || null, appointments: [] };
    groups[cId].appointments.push(a);
  }

  // convert to array preserving center metadata
  const result = Object.keys(groups).map(k => groups[k]);

  res.json({ centers: result });
});

exports.updateAppointment = asyncHandler(async (req, res) => {
  const id = req.params.id;
  if (!id) return res.status(400).json({ message: 'Appointment id required' });

  const appt = await Appointment.findById(id);
  if (!appt) return res.status(404).json({ message: 'Appointment not found' });

  // capture before snapshot for audit
  const beforeSnapshot = appt && appt.toObject ? appt.toObject() : JSON.parse(JSON.stringify(appt));

  // authorization: non-admins may only modify appointments for their center
  const isAdmin = req.user && req.user.role === 'admin';
  if (!isAdmin) {
    if (!req.centerId) return res.status(403).json({ message: 'Center scope missing' });
    if (String(appt.center) !== String(req.centerId)) {
      return res.status(403).json({ message: 'Not allowed to modify appointments from other centers' });
    }
  }

  const data = req.body || {};

  // If patient object provided, validate and ensure patient exists or create
  if (data.patient && typeof data.patient === 'object') {
    const incoming = data.patient || {};
    const patient = {
      name: (incoming.name || '').trim(),
      phone: (incoming.phone || '').trim(),
      gender: incoming.gender,
      dob: incoming.dob,
      certainDOB: (typeof incoming.certainDOB === 'boolean') ? incoming.certainDOB : false,
      address: incoming.address || ''
    };

    if (!patient.name || !patient.phone) {
      return res.status(400).json({ message: 'patient.name and patient.phone are required' });
    }

    let foundPatient = await Patient.findOne({ name: patient.name, phone: patient.phone });
    if (foundPatient) {
      const updates = {};
      if (patient.address && patient.address !== (foundPatient.address || '')) updates.address = patient.address;
      // allow updating stored dob / certainDOB from appointment form when editing
      if (patient.dob && String(patient.dob) !== String(foundPatient.dob || '')) updates.dob = patient.dob;
      if (typeof incoming.certainDOB === 'boolean' && incoming.certainDOB !== Boolean(foundPatient.certainDOB)) updates.certainDOB = incoming.certainDOB;
      if (Object.keys(updates).length) {
        try { await Patient.findByIdAndUpdate(foundPatient._id, updates); } catch (e) { }
      }
    } else {
      // Creating a new patient requires gender, dob and address
      if (!patient.gender || !patient.dob || !patient.address) {
        return res.status(400).json({ message: 'Patient not found. To create a new patient, please provide gender, dob and address in addition to name and phone.' });
      }
      try {
        foundPatient = await Patient.create({
          name: patient.name,
          phone: patient.phone,
          gender: patient.gender,
          dob: patient.dob,
          certainDOB: patient.certainDOB,
          address: patient.address
        });
      } catch (err) {
        return res.status(400).json({ message: 'Failed to create patient. Ensure provided patient fields are valid.' });
      }
    }

    // attach snapshot
    appt.patient = {
      name: patient.name,
      phone: patient.phone,
      gender: patient.gender,
      dob: patient.dob,
      certainDOB: patient.certainDOB,
      address: patient.address
    };
  }

  // Allowed fields to update (shallow merge). We avoid allowing center change.
  const allowed = ['remark','opdDoctors','radiologyTests','pathologyTests','radiologyFinalAmt','pathologyFinalAmt','pathologyBarcode','billing','referrer','appointmentDate','appointmentTime','completed','files'];
  for (const k of allowed) {
    if (k in data) {
      appt[k] = data[k];
    }
  }

  await appt.save();
  const out = await Appointment.findById(appt._id).populate('createdBy').lean();

  // Fire-and-forget usage log for update
  (async () => {
    try {
      await logUsage(req, { action: 'update', entityType: 'Appointment', entityId: id, before: beforeSnapshot, after: out, centerId: appt.center });
    } catch (e) { /* intentionally swallow */ }
  })();
  res.json(out);
});