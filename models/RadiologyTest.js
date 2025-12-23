const mongoose = require('mongoose');
const { Schema } = mongoose;

const RadiologyTestSchema = new Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, default: 0 },
  lab: { type: String },
  labPhone: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('RadiologyTest', RadiologyTestSchema);