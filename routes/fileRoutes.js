const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const os = require('os');
const { uploadSingle, getSignedUrl } = require('../controllers/fileController');
const auth = require('../middleware/authMiddleware');

// store uploads in uploads/ with generated filename (no ext)
// Use system temp dir for temporary storage; we will upload to Cloudinary and delete temp files
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, os.tmpdir());
  },
  filename: function (req, file, cb) {
    const base = Date.now() + '-' + Math.random().toString(36).slice(2,8);
    cb(null, base);
  }
});
const upload = multer({ storage });

// single file upload
router.post('/single', upload.single('file'), uploadSingle);

// delete uploaded resource by public id (body: { publicId })
router.post('/delete', express.json(), (req, res, next) => {
  // forward to controller
  try { return require('../controllers/fileController').deleteSingle(req, res, next); } catch (e) { next(e); }
});

// Generate a short-lived signed delivery URL for an authenticated asset
// Protected: require auth
router.post('/signed-url', express.json(), auth, getSignedUrl);

module.exports = router;
