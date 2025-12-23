const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const adminOnly = require('../middleware/adminOnly');
const {
  getReferrers,
  createReferrer,
  updateReferrer,
  deleteReferrer
} = require('../controllers/referrerController');

router.get('/', auth, adminOnly, getReferrers);
router.post('/', auth, adminOnly, createReferrer);
router.patch('/:id', auth, adminOnly, updateReferrer);
router.delete('/:id', auth, adminOnly, deleteReferrer);

module.exports = router;