const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const adminOnly = require('../middleware/adminOnly');
const { getPathologyTests, createPathologyTest, updatePathologyTest, deletePathologyTest } = require('../controllers/pathologyTestController');

router.get('/', auth, adminOnly, getPathologyTests);
router.post('/', auth, adminOnly, createPathologyTest);
router.put('/:id', auth, adminOnly, updatePathologyTest);
router.delete('/:id', auth, adminOnly, deletePathologyTest);

module.exports = router;
