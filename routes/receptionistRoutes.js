const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const adminOnly = require('../middleware/adminOnly');
const {
  getReceptionists,
  createReceptionist,
  deleteReceptionist
} = require('../controllers/receptionistController');

const { updateReceptionist } = require('../controllers/receptionistController');

router.get('/', auth, adminOnly, getReceptionists);
router.post('/', auth, adminOnly, createReceptionist);
router.delete('/:id', auth, adminOnly, deleteReceptionist);
router.patch('/:id', auth, adminOnly, updateReceptionist);

module.exports = router;