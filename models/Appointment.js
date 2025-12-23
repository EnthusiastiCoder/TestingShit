const mongoose = require('mongoose');
const { Schema } = mongoose;

const PaymentSchema = new Schema({
  amount: { type: Number },
  method: { 
    type: String, 
    enum: ['cash', 'card', 'upi'], 
    default: 'cash' 
  },
  date: { type: Date, default: Date.now },
  txnId: { type: String }
}, { _id: false });

const BillingSchema = new Schema({
  billAmt: { type: Number, default: 0 },
  finalAmt: { type: Number, default: 0 },
  visitingFinalAmt: { type: Number, default: 0 },
  radiologyFinalAmt: { type: Number, default: 0 },
  pathologyFinalAmt: { type: Number, default: 0 },
  payments: [PaymentSchema]
}, { _id: false });

const AppointmentSchema = new Schema({
  center: { type: Schema.Types.ObjectId, ref: 'Center', required: true, index: true },

  // patient snapshot (no DB ids) — store patient snapshot under `patient`
  patient: {
    name: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    gender: { type: String, enum: ['Male','Female','Others'] },
    dob: { type: Date },
  certainDOB: { type: Boolean, default: false },
    address: { type: String }
  },

  remark: { type: String },

  // OPD doctors with visit amt snapshot (doctor name and visit amount stored per-center)
  opdDoctors: [{
    doctorName: { type: String },
    visitAmt: { type: Number, default: 0 }
  }],

  // Radiology section (snapshots)
  radiologyTests: [{
    name: { type: String },
    price: { type: Number, default: 0 },
    lab: { type: String },
    labPhone: { type: String }
  }],
  radiologyFinalAmt: { type: Number, default: 0 },

  // Pathology section (snapshots)
  pathologyTests: [{
    name: { type: String },
    vial: { type: String },
    internalPrice: { type: Number, default: 0 },
    externalPrice: { type: Number, default: 0 },
    selectedType: { type: String, enum: ['internal','external'], default: 'external' },
    price: { type: Number, default: 0 },
    lab: { type: String },
    labPhone: { type: String }
  }],
  pathologyBarcode: { type: String },
  pathologyFinalAmt: { type: Number, default: 0 },

  completed: { type: Boolean, default: false },

  billing: BillingSchema,

  // referrer snapshot (no ids) — simple object for autofill
  referrer: {
    name: { type: String },
    phone: { type: String }
  },

  // appointment date and time split
  appointmentDate: { type: Date, required: true, index: true },
  appointmentTime: { type: String },

  // files - prescription and photos (may be original or converted pdf links)
  files: [{
    type: { type: String, enum: ['photo','prescription'] },
    url: { type: String },
    originalName: { type: String },
    // store Cloudinary public_id when available so server can later generate
    // signed delivery URLs or delete the resource.
    publicId: { type: String }
  }],

  createdBy: { type: Schema.Types.ObjectId, ref: 'Receptionist' },
}, { timestamps: true });

AppointmentSchema.index({ remark: 'text', pathologyTests: 'text' });

module.exports = mongoose.model('Appointment', AppointmentSchema);