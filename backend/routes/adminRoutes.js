const express = require('express');
const {
  getStats,
  getUsers,
  toggleUserStatus,
  deleteUser,
  getJobs,
  getApplications,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { objectIdParam } = require('../utils/validators');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/stats', getStats);
router.get('/users', getUsers);
router.patch('/users/:id/status', objectIdParam('id'), validate, toggleUserStatus);
router.delete('/users/:id', objectIdParam('id'), validate, deleteUser);
router.get('/jobs', getJobs);
router.get('/applications', getApplications);

module.exports = router;
