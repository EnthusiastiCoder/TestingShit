const mongoose = require('mongoose');
const { Schema } = mongoose;

const CenterSchema = new Schema({
  name: { type: String, required: true, trim: true },
  address: { type: String, required: true },

  // default visit amount for OPD doctors at this center
  // store per-center doctor info. Each entry is an object with doctor name and visitAmt
  doctors: [{
    name: { type: String, required: true },
    visitAmt: { type: Number, default: 0 }
  }],
}, { timestamps: true });

module.exports = mongoose.model('Center', CenterSchema);