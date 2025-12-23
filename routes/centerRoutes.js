const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const adminOnly = require('../middleware/adminOnly');
const {
  getCenters, getCenter, createCenter, updateCenter, deleteCenter,
  addDoctor, updateDoctor, deleteDoctor
} = require('../controllers/centerController');

router.get('/', auth, adminOnly, getCenters);
router.get('/:id', auth, adminOnly, getCenter);
router.post('/', auth, adminOnly, createCenter);
router.patch('/:id', auth, adminOnly, updateCenter);
router.delete('/:id', auth, adminOnly, deleteCenter);
// doctor subdoc management
router.post('/:id/doctors', auth, adminOnly, addDoctor);
router.patch('/:id/doctors/:doctorId', auth, adminOnly, updateDoctor);
router.delete('/:id/doctors/:doctorId', auth, adminOnly, deleteDoctor);

module.exports = router;