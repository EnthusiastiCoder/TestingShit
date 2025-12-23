const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const centerScope = require('../middleware/centerScope');
const { createAppointment, getVisibleAppointments, updateAppointment } = require('../controllers/appointmentController');

router.post('/', auth, centerScope, createAppointment);
router.get('/', auth, centerScope, getVisibleAppointments);
router.patch('/:id', auth, centerScope, updateAppointment);

module.exports = router;