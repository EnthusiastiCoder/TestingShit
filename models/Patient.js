const mongoose = require('mongoose');
const { Schema } = mongoose;

const PatientSchema = new Schema({
  phone: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true, index: true },

  gender: { type: String, enum: ['Male', 'Female', 'Others'], required: true },
  dob: { type: Date, required: true },
  certainDOB: { type: Boolean, default: true },

  address: { type: String },
  
}, { timestamps: true });

// Unique combination
PatientSchema.index({ name: 1, phone: 1 }, { unique: true });

// Full text search on names
PatientSchema.index({ name: "text" });

module.exports = mongoose.model('Patient', PatientSchema);