const mongoose = require('mongoose');
const { Schema } = mongoose;

const ReferrerSchema = new Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Referrer', ReferrerSchema);