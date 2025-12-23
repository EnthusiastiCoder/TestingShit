const mongoose = require('mongoose');
const { Schema } = mongoose;

const PathologyTestSchema = new Schema({
  name: { type: String, required: true, trim: true },
  internalPrice: { type: Number, default: 0 },
  externalPrice: { type: Number, default: 0 },
  vialRequirement: { type: String },
  lab: { type: String },
  labPhone: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('PathologyTest', PathologyTestSchema);
