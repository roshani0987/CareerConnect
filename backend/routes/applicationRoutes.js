const express = require('express');
const {
  applyToJob,
  getMyApplications,
  getRecruiterApplications,
  getJobApplications,
  updateApplicationStatus,
  downloadApplicationResume,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/auth');
const { uploadResume } = require('../middleware/upload');
const { validate } = require('../middleware/validate');
const {
  objectIdParam,
  createApplicationRules,
  updateApplicationStatusRules,
} = require('../utils/validators');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorize('student'),
  uploadResume,
  createApplicationRules,
  validate,
  applyToJob
);

router.get('/my-applications', authorize('student'), getMyApplications);
router.get('/recruiter', authorize('recruiter'), getRecruiterApplications);
router.get(
  '/job/:jobId',
  authorize('recruiter', 'admin'),
  objectIdParam('jobId'),
  validate,
  getJobApplications
);
router.patch(
  '/:id/status',
  authorize('recruiter', 'admin'),
  updateApplicationStatusRules,
  validate,
  updateApplicationStatus
);
router.get(
  '/:id/resume',
  authorize('student', 'recruiter', 'admin'),
  objectIdParam('id'),
  validate,
  downloadApplicationResume
);

module.exports = router;
