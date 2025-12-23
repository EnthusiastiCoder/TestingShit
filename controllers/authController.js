const asyncHandler = require('../middleware/asyncHandler');
const Receptionist = require('../models/Receptionist');
// OTPs are stored in-memory to avoid persisting short-lived secrets in the database
// Map key: receptionist id (string) -> { code, expiresAt: Date, attempts, timeoutId }
const OTP_STORE = new Map();
const generateToken = require('../utils/generateToken');
const Mailgun = require('mailgun.js');
const formData = require('form-data');
const mailgun = new Mailgun(formData);
const mg = mailgun.client({ username: 'api', key: process.env.MAILGUN_API_KEY });

const OTP_EXPIRY_MINUTES = 5;
const OTP_MAX_ATTEMPTS = 5;

function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
}

const Referrer = require('../models/Referrer');
const RadiologyTest = require('../models/RadiologyTest');
const PathologyTest = require('../models/PathologyTest');

exports.requestOtp = asyncHandler(async (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ message: 'username required' });

  const user = await Receptionist.findOne({ username }).populate('center');
  if (!user) return res.status(404).json({ message: 'User not found' });

  // check for existing non-used OTP that hasn't expired (in-memory)
  const now = new Date();
  const key = String(user._id);
  let entry = OTP_STORE.get(key);
  let code;
  let expiresAt;
  if (entry && entry.expiresAt > now) {
    // reset attempts when user explicitly requests OTP again
    entry.attempts = 0;
    OTP_STORE.set(key, entry);
    code = entry.code;
    expiresAt = entry.expiresAt;
  } else {
    code = generateCode();
    expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    // schedule removal when expired
    const ttl = expiresAt.getTime() - Date.now();
    const timeoutId = setTimeout(() => {
      OTP_STORE.delete(key);
    }, Math.max(0, ttl));
    entry = { code, expiresAt, attempts: 0, timeoutId };
    OTP_STORE.set(key, entry);
  }

  // send email to configured recipient
  const to = process.env.OTP_EMAIL_RECIPIENT;
  const from = process.env.MAILGUN_FROM_EMAIL;
  const domain = process.env.MAILGUN_DOMAIN;
  if (!to || !from || !domain || !process.env.MAILGUN_API_KEY) {
    console.warn('OTP email not fully configured. OTP not sent by email.');
    return res.json({ message: 'OTP generated', otp: code, expiresAt });
  }

  const secondsLeft = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
  const mm = Math.floor(secondsLeft / 60).toString().padStart(2, '0');
  const ss = (secondsLeft % 60).toString().padStart(2, '0');
  const remaining = `${mm} minutes ${ss} seconds`;

  await mg.messages.create(domain, {
    from,
    to: [to],
    subject: `OTP for ${process.env.APP_NAME || 'App'} — ${user.name} (${user.username})`,
    text: `Receptionist: ${user.name}\nUsername: ${user.username}\n\nYour OTP: ${code}\nValid for ${remaining}`
  });

  res.json({ message: 'OTP sent', expiresAt });
});

exports.verifyOtp = asyncHandler(async (req, res) => {
  const { username, otp } = req.body;
  if (!username || !otp) return res.status(400).json({ message: 'username and otp required' });

  const user = await Receptionist.findOne({ username }).populate('center');
  if (!user) return res.status(404).json({ message: 'User not found' });

  const now = new Date();
  // look up in-memory OTP
  const key = String(user._id);
  const entry = OTP_STORE.get(key);
  if (!entry || entry.expiresAt <= now) return res.status(401).json({ message: 'Invalid or expired OTP' });

  const provided = String(otp).trim();
  if (entry.code === provided) {
    // consume OTP
    if (entry.timeoutId) clearTimeout(entry.timeoutId);
    OTP_STORE.delete(key);

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateToken(user._id, user.center?._id);

    let centerSanitized = null;
    if (user.center) {
      const c = user.center;
      centerSanitized = {
        name: c.name,
        address: c.address,
        doctors: c.doctors.map(d => ({ name: d.name, visitAmt: d.visitAmt }))
      };
    }

    // fetch dropdown/autofill lists to match /auth/me payload
    const [referrers, radiologyTests, pathologyTests] = await Promise.all([
      Referrer.find({}).lean(),
      RadiologyTest.find({}).lean(),
      PathologyTest.find({}).lean()
    ]);

    // sanitize lists (no _id) — only fields frontend needs
    const referrersSanitized = (referrers || []).map((r, i) => ({ key: `ref-${i}`, name: r.name, phone: r.phone }));
    const radiologySanitized = (radiologyTests || []).map((t, i) => ({ key: `rad-${i}`, name: t.name, price: t.price || 0, lab: t.lab || '', labPhone: t.labPhone || '' }));
    const pathologySanitized = (pathologyTests || []).map((t, i) => ({ key: `pat-${i}`, name: t.name, internalPrice: t.internalPrice || 0, externalPrice: t.externalPrice || 0, vialRequirement: t.vialRequirement || '', lab: t.lab || '', labPhone: t.labPhone || '' }));

    return res.json({
      token,
      receptionist: { id: user._id, name: user.name, center: centerSanitized, role: user.role },
      referrers: referrersSanitized,
      radiologyTests: radiologySanitized,
      pathologyTests: pathologySanitized
    });
  }

  // wrong code: increment attempts and possibly invalidate
  entry.attempts = (entry.attempts || 0) + 1;
  if (entry.attempts >= OTP_MAX_ATTEMPTS) {
    // invalidate the OTP so user must request a new one
    if (entry.timeoutId) clearTimeout(entry.timeoutId);
    OTP_STORE.delete(key);
    return res.status(429).json({ message: 'Too many attempts. OTP has been reset. Request a new OTP.' });
  }

  OTP_STORE.set(key, entry);
  const attemptsLeft = OTP_MAX_ATTEMPTS - entry.attempts;
  return res.status(401).json({ message: `Invalid OTP. ${attemptsLeft} attempt(s) remaining.` });
});

// GET /auth/me - return current receptionist and center (protected)
exports.getMe = asyncHandler(async (req, res) => {
  // authMiddleware sets req.user
  const user = req.user;
  if (!user) return res.status(401).json({ message: 'Not authorized' });

  // sanitize center: trust DB schema and return stored doctors
  let centerSanitized = null;
  if (user.center) {
    const c = user.center;
    centerSanitized = { name: c.name, address: c.address, doctors: c.doctors.map(d => ({ name: d.name, visitAmt: d.visitAmt })) };
  }

  // fetch dropdown/autofill lists: referrers, radiology tests, pathology tests
  const [referrers, radiologyTests, pathologyTests] = await Promise.all([
    Referrer.find({}).lean(),
    RadiologyTest.find({}).lean(),
    PathologyTest.find({}).lean()
  ]);

  // sanitize lists to only fields frontend needs and add safe numeric keys
  const referrersSanitized = (referrers || []).map((r, i) => ({ key: `ref-${i}`, name: r.name, phone: r.phone }));
  const radiologySanitized = (radiologyTests || []).map((t, i) => ({ key: `rad-${i}`, name: t.name, price: t.price || 0, lab: t.lab || '', labPhone: t.labPhone || '' }));
  const pathologySanitized = (pathologyTests || []).map((t, i) => ({ key: `pat-${i}`, name: t.name, internalPrice: t.internalPrice || 0, externalPrice: t.externalPrice || 0, vialRequirement: t.vialRequirement || '', lab: t.lab || '', labPhone: t.labPhone || '' }));

  return res.json({
    receptionist: { id: user._id, name: user.name, center: centerSanitized, role: user.role },
    referrers: referrersSanitized,
    radiologyTests: radiologySanitized,
    pathologyTests: pathologySanitized
  });
});