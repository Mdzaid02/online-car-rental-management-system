const multer = require('multer');
const path   = require('path');
const fs     = require('fs');

// Ensure upload directories exist on startup
const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};
ensureDir('uploads/documents');
ensureDir('uploads/photos');

// ── Allowed MIME types ────────────────────────────────────────────────────
const ALLOWED_DOCS  = new Set(['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']);
const ALLOWED_PHOTO = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

// ── Shared filename generator ─────────────────────────────────────────────
const makeFilename = (file, prefix = '') => {
  const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  const ext    = file.fieldname === 'livePhoto'
    ? '.jpg'
    : path.extname(file.originalname).toLowerCase() || '.bin';
  return `${prefix}${unique}${ext}`;
};

// ── Combined storage: routes documents & photos to different folders ───────
const combinedStorage = multer.diskStorage({
  destination: (_req, file, cb) => {
    cb(null, file.fieldname === 'livePhoto' ? 'uploads/photos/' : 'uploads/documents/');
  },
  filename: (_req, file, cb) => {
    const prefix = file.fieldname === 'livePhoto' ? 'selfie-' : '';
    cb(null, makeFilename(file, prefix));
  },
});

// ── File filter — multer v2 ───────────────────────────────────────────────
const combinedFilter = (_req, file, cb) => {
  if (file.fieldname === 'livePhoto') {
    if (ALLOWED_PHOTO.has(file.mimetype)) return cb(null, true);
    return cb(new Error('Live photo must be JPEG, PNG, or WebP'));
  }
  if (ALLOWED_DOCS.has(file.mimetype)) return cb(null, true);
  cb(new Error('Documents must be JPG, PNG, or PDF'));
};

// ── Main upload handler: all three files in one request ──────────────────
const uploadAll = multer({
  storage:    combinedStorage,
  fileFilter: combinedFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per file
    files:    3,                // dlFile + idFile + livePhoto
  },
}).fields([
  { name: 'dlFile',    maxCount: 1 },
  { name: 'idFile',    maxCount: 1 },
  { name: 'livePhoto', maxCount: 1 },
]);

// ── Single document upload (utility) ────────────────────────────────────
const uploadDocuments = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, 'uploads/documents/'),
    filename:    (_req, file, cb) => cb(null, makeFilename(file)),
  }),
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_DOCS.has(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG, or PDF files allowed'));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
}).fields([
  { name: 'dlFile', maxCount: 1 },
  { name: 'idFile', maxCount: 1 },
]);

// ── Single photo upload (utility) ────────────────────────────────────────
const uploadPhoto = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, 'uploads/photos/'),
    filename:    (_req, file, cb) => cb(null, makeFilename(file, 'selfie-')),
  }),
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_PHOTO.has(file.mimetype)) return cb(null, true);
    cb(new Error('Only image files accepted for live photo'));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('livePhoto');

module.exports = { uploadAll, uploadDocuments, uploadPhoto };
