const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const adminOnly = require('../middleware/adminOnly');
const {
  getDoctors, createDoctor, updateDoctor, deleteDoctor
} = require('../controllers/doctorController');

router.get('/', auth, adminOnly, getDoctors);
router.post('/', auth, adminOnly, createDoctor);
router.patch('/:id', auth, adminOnly, updateDoctor);
router.delete('/:id', auth, adminOnly, deleteDoctor);

module.exports = router;