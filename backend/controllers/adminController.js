const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../middleware/validate');

// GET /api/admin/stats
const getStats = asyncHandler(async (_req, res) => {
  const [
    totalStudents,
    totalRecruiters,
    totalAdmins,
    totalJobs,
    openJobs,
    totalApplications,
    statusAgg,
    recentUsers,
    recentJobs,
    recentApplications,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'recruiter' }),
    User.countDocuments({ role: 'admin' }),
    Job.countDocuments(),
    Job.countDocuments({ status: 'open' }),
    Application.countDocuments(),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    User.find().select('-password').sort({ createdAt: -1 }).limit(5).lean(),
    Job.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('recruiterId', 'name email profile.companyName')
      .lean(),
    Application.find()
      .sort({ appliedAt: -1 })
      .limit(5)
      .populate('studentId', 'name email')
      .populate('jobId', 'title company')
      .lean(),
  ]);

  const statusCounts = {
    Applied: 0,
    'Under Review': 0,
    Selected: 0,
    Rejected: 0,
  };
  for (const row of statusAgg) {
    if (row._id in statusCounts) {
      statusCounts[row._id] = row.count;
    }
  }

  res.status(200).json({
    success: true,
    stats: {
      totalStudents,
      totalRecruiters,
      totalAdmins,
      totalUsers: totalStudents + totalRecruiters + totalAdmins,
      totalJobs,
      openJobs,
      closedJobs: totalJobs - openJobs,
      totalApplications,
      appliedApplications: statusCounts.Applied,
      underReviewApplications: statusCounts['Under Review'],
      selectedApplications: statusCounts.Selected,
      rejectedApplications: statusCounts.Rejected,
    },
    recentActivity: {
      users: recentUsers,
      jobs: recentJobs,
      applications: recentApplications,
    },
  });
});

// GET /api/admin/users
const getUsers = asyncHandler(async (req, res) => {
  const { role, search } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (role && ['student', 'recruiter', 'admin'].includes(role)) {
    filter.role = role;
  }
  if (search && String(search).trim()) {
    const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [
      { name: safeRegex },
      { email: safeRegex },
      { 'profile.companyName': safeRegex },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

// PATCH /api/admin/users/:id/status
const toggleUserStatus = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot deactivate your own admin account.');
  }

  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
  await user.save();

  res.status(200).json({
    success: true,
    message: `User account ${user.isActive ? 'activated' : 'deactivated'} successfully.`,
    user: user.toSafeObject(),
  });
});

// DELETE /api/admin/users/:id
const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot delete your own admin account.');
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (user.role === 'recruiter') {
    const recruiterJobs = await Job.find({ recruiterId: user._id }).select('_id').lean();
    const jobIds = recruiterJobs.map((j) => j._id);
    if (jobIds.length > 0) {
      await Application.deleteMany({ jobId: { $in: jobIds } });
      await Job.deleteMany({ _id: { $in: jobIds } });
    }
  } else if (user.role === 'student') {
    await Application.deleteMany({ studentId: user._id });
  }

  await User.deleteOne({ _id: user._id });

  res.status(200).json({
    success: true,
    message: 'User and associated records deleted successfully.',
  });
});

// GET /api/admin/jobs
const getJobs = asyncHandler(async (req, res) => {
  const { search, status, jobType } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (status && ['open', 'closed'].includes(status)) {
    filter.status = status;
  }
  if (jobType && Job.JOB_TYPES.includes(jobType)) {
    filter.jobType = jobType;
  }
  if (search && String(search).trim()) {
    const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ title: safeRegex }, { company: safeRegex }, { location: safeRegex }];
  }

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('recruiterId', 'name email profile.companyName')
      .lean(),
    Job.countDocuments(filter),
  ]);

  const jobIds = jobs.map((j) => j._id);
  const countAgg = await Application.aggregate([
    { $match: { jobId: { $in: jobIds } } },
    { $group: { _id: '$jobId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(countAgg.map((r) => [r._id.toString(), r.count]));

  res.status(200).json({
    success: true,
    jobs: jobs.map((job) => ({
      ...job,
      applicantCount: countMap.get(job._id.toString()) || 0,
    })),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

// GET /api/admin/applications
const getApplications = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (status && Application.STATUSES.includes(status)) {
    filter.status = status;
  }

  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ appliedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('studentId', 'name email')
      .populate('jobId', 'title company jobType location')
      .lean(),
    Application.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    applications,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

module.exports = {
  getStats,
  getUsers,
  toggleUserStatus,
  deleteUser,
  getJobs,
  getApplications,
};
