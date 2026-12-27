const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/recruiters/profile
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password');
  if (!user) {
    throw new ApiError(404, 'Recruiter profile not found.');
  }

  res.status(200).json({
    success: true,
    user: user.toSafeObject(),
  });
});

// PUT /api/recruiters/profile
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'Recruiter profile not found.');
  }

  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    user.name = req.body.name.trim();
  }

  if (req.body.profile && typeof req.body.profile === 'object') {
    const allowedFields = [
      'designation',
      'phone',
      'location',
      'bio',
      'linkedin',
      'companyName',
      'companyWebsite',
      'companySize',
      'companyIndustry',
      'companyLocation',
      'companyDescription',
    ];

    for (const field of allowedFields) {
      if (req.body.profile[field] !== undefined) {
        user.profile[field] = String(req.body.profile[field] || '').trim();
      }
    }
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Recruiter profile updated successfully.',
    user: user.toSafeObject(),
  });
});

// GET /api/recruiters/jobs
const getMyJobs = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ recruiterId: req.user._id })
    .sort({ createdAt: -1 })
    .lean();

  const jobIds = jobs.map((j) => j._id);
  const countsAgg = await Application.aggregate([
    { $match: { jobId: { $in: jobIds } } },
    {
      $group: {
        _id: { jobId: '$jobId', status: '$status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map();
  for (const row of countsAgg) {
    const id = row._id.jobId.toString();
    if (!countMap.has(id)) {
      countMap.set(id, {
        total: 0,
        Applied: 0,
        'Under Review': 0,
        Selected: 0,
        Rejected: 0,
      });
    }
    const entry = countMap.get(id);
    entry[row._id.status] = row.count;
    entry.total += row.count;
  }

  const enriched = jobs.map((job) => ({
    ...job,
    applicantStats: countMap.get(job._id.toString()) || {
      total: 0,
      Applied: 0,
      'Under Review': 0,
      Selected: 0,
      Rejected: 0,
    },
  }));

  res.status(200).json({
    success: true,
    count: enriched.length,
    jobs: enriched,
  });
});

// GET /api/recruiters/dashboard
const getDashboardStats = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ recruiterId: req.user._id }).select('_id status').lean();
  const jobIds = jobs.map((j) => j._id);

  const [statusAgg, recentApplications] = await Promise.all([
    Application.aggregate([
      { $match: { jobId: { $in: jobIds } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({ jobId: { $in: jobIds } })
      .sort({ appliedAt: -1 })
      .limit(6)
      .populate('studentId', 'name email profile.headline profile.location skills')
      .populate('jobId', 'title company jobType'),
  ]);

  const applicationStats = {
    total: 0,
    Applied: 0,
    'Under Review': 0,
    Selected: 0,
    Rejected: 0,
  };

  for (const row of statusAgg) {
    if (row._id in applicationStats) {
      applicationStats[row._id] = row.count;
      applicationStats.total += row.count;
    }
  }

  res.status(200).json({
    success: true,
    stats: {
      totalJobs: jobs.length,
      openJobs: jobs.filter((j) => j.status === 'open').length,
      closedJobs: jobs.filter((j) => j.status === 'closed').length,
      ...applicationStats,
    },
    recentApplications,
  });
});

module.exports = {
  getProfile,
  updateProfile,
  getMyJobs,
  getDashboardStats,
};
