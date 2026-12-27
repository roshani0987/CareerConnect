const express = require('express');
const {
  getProfile,
  updateProfile,
  uploadResume,
  downloadMyResume,
  getDashboardStats,
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');
const { uploadResume: uploadResumeMiddleware } = require('../middleware/upload');
const { validate } = require('../middleware/validate');
const { studentProfileRules } = require('../utils/validators');

const router = express.Router();

router.use(protect, authorize('student'));

router.get('/dashboard', getDashboardStats);
router.get('/profile', getProfile);
router.put('/profile', studentProfileRules, validate, updateProfile);
router.post('/resume', uploadResumeMiddleware, uploadResume);
router.get('/resume', downloadMyResume);

module.exports = router;
