const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { searchByPhone, createPatient } = require('../controllers/patientController');

router.get('/', auth, searchByPhone);
router.post('/', auth, createPatient);

module.exports = router;