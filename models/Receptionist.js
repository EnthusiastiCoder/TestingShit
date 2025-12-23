const mongoose = require('mongoose');
const { Schema } = mongoose;

const ReceptionistSchema = new Schema({
  name: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, index: true },

  // Note: passwordless auth (OTP) — no passwordHash stored
  center: { type: Schema.Types.ObjectId, ref: 'Center', required: true },

  role: { type: String, default: 'receptionist' },
  lastLoginAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('Receptionist', ReceptionistSchema);