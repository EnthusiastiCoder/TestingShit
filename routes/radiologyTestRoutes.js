const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const adminOnly = require('../middleware/adminOnly');
const {
  getRadiologyTests,
  createRadiologyTest,
  updateRadiologyTest,
  deleteRadiologyTest
} = require('../controllers/radiologyTestController');

router.get('/', auth, adminOnly, getRadiologyTests);
router.post('/', auth, adminOnly, createRadiologyTest);
router.patch('/:id', auth, adminOnly, updateRadiologyTest);
router.delete('/:id', auth, adminOnly, deleteRadiologyTest);

module.exports = router;