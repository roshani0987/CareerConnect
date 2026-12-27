const express = require('express');
const {
  getProfile,
  updateProfile,
  getMyJobs,
  getDashboardStats,
} = require('../controllers/recruiterController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { recruiterProfileRules } = require('../utils/validators');

const router = express.Router();

router.use(protect, authorize('recruiter'));

router.get('/dashboard', getDashboardStats);
router.get('/profile', getProfile);
router.put('/profile', recruiterProfileRules, validate, updateProfile);
router.get('/jobs', getMyJobs);

module.exports = router;
