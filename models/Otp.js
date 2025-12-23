const mongoose = require('mongoose');
const { Schema } = mongoose;

const OtpSchema = new Schema({
  receptionist: { type: Schema.Types.ObjectId, ref: 'Receptionist', required: true },
  code: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  used: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  usedBy: { type: Schema.Types.ObjectId, ref: 'Receptionist' }
});

OtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Otp', OtpSchema);
