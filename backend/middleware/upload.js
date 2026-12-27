const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

if (!fs.existsSync(env.uploadsDir)) {
  fs.mkdirSync(env.uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, env.uploadsDir);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() === '.pdf' ? '.pdf' : '.pdf';
    cb(null, `resume-${crypto.randomUUID()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isPdfMime = file.mimetype === 'application/pdf';
  const isPdfExt = ext === '.pdf';

  if (!isPdfMime || !isPdfExt) {
    return cb(new ApiError(400, 'Only PDF resume files (.pdf) are allowed.'));
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
});

const removeFileSafe = (filePath) => {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (_err) {
    // Best-effort cleanup
  }
};

// Verify PDF file signature (%PDF-) to reject spoofed non-PDF uploads
const verifyPdfMagicBytes = (req, _res, next) => {
  if (!req.file) return next();

  const filePath = req.file.path;
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(5);
    const bytesRead = fs.readSync(fd, buffer, 0, 5, 0);
    fs.closeSync(fd);

    const header = buffer.subarray(0, bytesRead).toString('ascii');
    if (header !== '%PDF-') {
      removeFileSafe(filePath);
      return next(new ApiError(400, 'Uploaded file is not a valid PDF document.'));
    }
    return next();
  } catch (_err) {
    removeFileSafe(filePath);
    return next(new ApiError(400, 'Unable to verify uploaded PDF file.'));
  }
};

const sanitizeOriginalFilename = (name) => {
  const base = path.basename(name || 'resume.pdf');
  return base.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'resume.pdf';
};

module.exports = {
  uploadResume: [upload.single('resume'), verifyPdfMagicBytes],
  removeFileSafe,
  sanitizeOriginalFilename,
};
