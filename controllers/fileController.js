const path = require('path');
const fs = require('fs');
const os = require('os');
const PDFDocument = require('pdfkit');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// helper to upload local file to cloudinary and remove it
// uploadOptions (optional) will be merged into the uploader options so callers
// can request e.g. { type: 'authenticated' } when uploading prescriptions
async function uploadToCloudinary(localPath, publicIdPrefix = 'appointments', uploadOptions = {}) {
  return new Promise((resolve, reject) => {
    const opts = Object.assign({ folder: publicIdPrefix, resource_type: 'auto' }, uploadOptions || {});
    cloudinary.uploader.upload(localPath, opts, (error, result) => {
      // remove local file regardless
      try { if (fs.existsSync(localPath)) fs.unlinkSync(localPath); } catch (e) {}
      if (error) return reject(error);
      resolve(result);
    });
  });
}

// Upload handler: expects req.file (multer single)
exports.uploadSingle = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

  const file = req.file;
  const ext = path.extname(file.originalname).toLowerCase();
  const tmpPath = file.path; // tmp file in OS tmp dir

  try {
    // Determine requested type early so we can treat PDFs correctly
    const requestedType = (req.body && req.body.type) ? String(req.body.type).toLowerCase() : '';

    // If file is already a PDF, upload directly. If it's a prescription, mark upload as private (for expiring signed URLs).
    if (file.mimetype === 'application/pdf' || ext === '.pdf') {
      const uploadOpts = requestedType === 'prescription' ? { type: 'private', resource_type: 'image', format: 'pdf' } : {};
      const result = await uploadToCloudinary(tmpPath, 'appointments', uploadOpts);
      return res.json({ url: result.secure_url, raw: result });
    }

    // Only convert images to PDF when explicitly requested (e.g., prescription uploads)
    if (requestedType !== 'prescription') {
      // For non-prescription uploads (photos etc), upload as private for secure access
      const result = await uploadToCloudinary(tmpPath, 'appointments', { type: 'private', resource_type: 'image' });
      return res.json({ url: result.secure_url, raw: result });
    }

    // For prescription uploads, convert images to PDF in tmp dir and upload
    const pdfName = path.join(os.tmpdir(), file.filename + '.pdf');
    const doc = new PDFDocument({ autoFirstPage: false });
    const stream = fs.createWriteStream(pdfName);
    doc.pipe(stream);

    // Add a page and embed image from tmpPath
    doc.addPage({ size: 'A4' });
    try {
      doc.image(tmpPath, { fit: [520, 760], align: 'center', valign: 'center' });
    } catch (e) {
      doc.fontSize(12).text('Could not embed image: ' + (e.message || ''));
    }
    doc.end();

    await new Promise((resolve, reject) => stream.on('finish', resolve).on('error', reject));

    // remove original uploaded file
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) {}

    // upload generated PDF. For prescriptions we mark the upload as
    // 'private' (not 'authenticated') so we can use private_download_url with expires_at for 30s expiry.
    const result = await uploadToCloudinary(pdfName, 'appointments', { type: 'private', resource_type: 'image', format: 'pdf' });
    return res.json({ url: result.secure_url, raw: result });
  } catch (err) {
    console.error('Upload error', err);
    // cleanup tmp file(s)
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) {}
    return res.status(500).json({ message: 'Upload failed', error: err.message || err });
  }
};

// Generate a signed delivery URL for a private Cloudinary asset with 30-second expiry.
// Accepts JSON body { publicId, format }. Expiry is fixed at 30 seconds for security.
// Format parameter helps determine if it's a PDF or image.
exports.getSignedUrl = async (req, res) => {
  try {
    const body = req.body || {};
    const publicId = body.publicId || req.query.publicId;
    const format = body.format || req.query.format || 'pdf'; // default to pdf for prescriptions
    if (!publicId) return res.status(400).json({ message: 'publicId required' });

    // Fixed 30-second expiry for security
    const duration = 30;
    const expiresAt = Math.floor(Date.now() / 1000) + duration;

    // Use cloudinary.utils.private_download_url for private assets with expiry.
    // For PDFs, use format 'pdf'. For images (photos), use the actual format or omit it.
    const url = cloudinary.utils.private_download_url(publicId, format, {
      expires_at: expiresAt,
      resource_type: 'image',
      attachment: false // inline display instead of forcing download
    });
    
    return res.json({ url, expiresAt, expiresIn: duration });
  } catch (err) {
    console.error('Signed URL generation failed', err);
    return res.status(500).json({ message: 'Failed to generate signed url', error: err.message || err });
  }
};

// Delete a previously uploaded file by its Cloudinary public_id
exports.deleteSingle = async (req, res) => {
  try {
    const publicId = req.body && req.body.publicId;
    if (!publicId) return res.status(400).json({ message: 'publicId required' });

    cloudinary.api.delete_resources([publicId], (error, result) => {
      if (error) {
        console.error('Cloudinary delete error', error);
        return res.status(500).json({ message: 'Delete failed', error: error.message || error });
      }
      return res.json({ ok: true, result });
    });
  } catch (err) {
    console.error('Delete handler error', err);
    return res.status(500).json({ message: 'Delete failed', error: err.message || err });
  }
};
