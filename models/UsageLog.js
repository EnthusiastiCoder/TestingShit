const mongoose = require('mongoose');

const UsageLogSchema = new mongoose.Schema({
  actor: {
    id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    name: { type: String },
    role: { type: String }
  },
  action: { type: String, enum: ['create','update','delete'], required: true },
  entityType: { type: String, required: true },
  entityId: { type: mongoose.Schema.Types.Mixed },
  center: { type: mongoose.Schema.Types.ObjectId, ref: 'Center', required: false },
  before: { type: mongoose.Schema.Types.Mixed },
  after: { type: mongoose.Schema.Types.Mixed },
  meta: {
    ip: { type: String },
    userAgent: { type: String }
  },
  createdAt: { type: Date, default: Date.now }
}, { collection: 'usage_logs' });

module.exports = mongoose.model('UsageLog', UsageLogSchema);
