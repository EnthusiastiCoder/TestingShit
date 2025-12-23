require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const path = require('path');

const app = express();
connectDB();

app.set('trust proxy', 1);

const corsOptions = {
  origin: process.env.CORS_ORIGIN,
  credentials: true,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json());

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/patients', require('./routes/patientRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));
app.use('/api/doctors', require('./routes/doctorRoutes'));
app.use('/api/centers', require('./routes/centerRoutes'));
app.use('/api/radiology-tests', require('./routes/radiologyTestRoutes'));
app.use('/api/referrers', require('./routes/referrerRoutes'));
app.use('/api/receptionists', require('./routes/receptionistRoutes')); // optional admin
app.use('/api/files', require('./routes/fileRoutes'));
app.use('/api/pathology-tests', require('./routes/pathologyTestRoutes'));
// Admin-only usage logs (append-only)
app.use('/api/usage-logs', require('./routes/usageLogRoutes'));

app.get('/health', (req, res) => res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));