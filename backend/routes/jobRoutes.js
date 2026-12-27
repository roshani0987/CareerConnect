const express = require('express');
const {
  getPublicStats,
  getJobsMeta,
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
} = require('../controllers/jobController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { objectIdParam, createJobRules, updateJobRules } = require('../utils/validators');

const router = express.Router();

router.get('/stats/public', getPublicStats);
router.get('/meta', getJobsMeta);
router.get('/', optionalAuth, getJobs);
router.get('/:id', optionalAuth, objectIdParam('id'), validate, getJobById);

router.post('/', protect, authorize('recruiter'), createJobRules, validate, createJob);
router.put(
  '/:id',
  protect,
  authorize('recruiter', 'admin'),
  updateJobRules,
  validate,
  updateJob
);
router.delete(
  '/:id',
  protect,
  authorize('recruiter', 'admin'),
  objectIdParam('id'),
  validate,
  deleteJob
);

module.exports = router;
