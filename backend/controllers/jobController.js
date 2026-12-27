const Job = require('../models/Job');
const User = require('../models/User');
const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../middleware/validate');

const parseSkills = (skills) => {
  if (!skills) return [];
  const raw = Array.isArray(skills) ? skills : String(skills).split(',');
  const seen = new Set();
  const result = [];
  for (const item of raw) {
    const clean = String(item || '').trim().slice(0, 50);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      result.push(clean);
    }
  }
  return result.slice(0, 30);
};

// GET /api/jobs/stats/public
const getPublicStats = asyncHandler(async (_req, res) => {
  const [openJobs, companies, students, applications] = await Promise.all([
    Job.countDocuments({ status: 'open' }),
    Job.distinct('company'),
    User.countDocuments({ role: 'student' }),
    Application.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      openJobs,
      companies: companies.length,
      students,
      applications,
    },
  });
});

// GET /api/jobs/meta
const getJobsMeta = asyncHandler(async (_req, res) => {
  const locations = await Job.distinct('location', { status: 'open' });
  res.status(200).json({
    success: true,
    categories: Job.CATEGORIES,
    jobTypes: Job.JOB_TYPES,
    locations: locations.sort(),
  });
});

// GET /api/jobs
const getJobs = asyncHandler(async (req, res) => {
  const {
    q,
    search,
    title,
    company,
    category,
    location,
    jobType,
    status = 'open',
    sort = 'latest',
  } = req.query;

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 9));
  const skip = (page - 1) * limit;

  const filter = {};

  if (status === 'open' || status === 'closed') {
    filter.status = status;
  }

  const keyword = String(q || search || '').trim();
  if (keyword) {
    const safeRegex = new RegExp(escapeRegex(keyword), 'i');
    filter.$or = [
      { title: safeRegex },
      { company: safeRegex },
      { description: safeRegex },
      { skills: safeRegex },
      { location: safeRegex },
    ];
  }

  if (title && String(title).trim()) {
    filter.title = new RegExp(escapeRegex(String(title).trim()), 'i');
  }

  if (company && String(company).trim()) {
    filter.company = new RegExp(escapeRegex(String(company).trim()), 'i');
  }

  if (category && String(category).trim() && category !== 'all') {
    filter.category = String(category).trim();
  }

  if (location && String(location).trim() && location !== 'all') {
    filter.location = new RegExp(escapeRegex(String(location).trim()), 'i');
  }

  if (jobType && String(jobType).trim() && jobType !== 'all') {
    filter.jobType = String(jobType).trim();
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'oldest') sortOption = { createdAt: 1 };
  if (sort === 'deadline') sortOption = { deadline: 1 };

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .populate('recruiterId', 'name profile.companyName profile.companyIndustry')
      .lean(),
    Job.countDocuments(filter),
  ]);

  let appliedJobIds = new Set();
  if (req.user && req.user.role === 'student' && jobs.length > 0) {
    const apps = await Application.find({
      studentId: req.user._id,
      jobId: { $in: jobs.map((j) => j._id) },
    })
      .select('jobId')
      .lean();
    appliedJobIds = new Set(apps.map((a) => a.jobId.toString()));
  }

  const enrichedJobs = jobs.map((job) => ({
    ...job,
    hasApplied: appliedJobIds.has(job._id.toString()),
  }));

  res.status(200).json({
    success: true,
    jobs: enrichedJobs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      hasNextPage: skip + jobs.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// GET /api/jobs/:id
const getJobById = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id)
    .populate(
      'recruiterId',
      'name profile.designation profile.companyName profile.companyWebsite profile.companySize profile.companyIndustry profile.companyLocation profile.companyDescription'
    )
    .lean();

  if (!job) {
    throw new ApiError(404, 'Job opportunity not found.');
  }

  const applicantCount = await Application.countDocuments({ jobId: job._id });

  let myApplication = null;
  if (req.user && req.user.role === 'student') {
    myApplication = await Application.findOne({
      studentId: req.user._id,
      jobId: job._id,
    })
      .select('status appliedAt resume coverLetter')
      .lean();
  }

  res.status(200).json({
    success: true,
    job: {
      ...job,
      applicantCount,
      hasApplied: Boolean(myApplication),
      myApplication,
    },
  });
});

// POST /api/jobs
const createJob = asyncHandler(async (req, res) => {
  const {
    title,
    company,
    description,
    category,
    location,
    jobType,
    skills,
    salary,
    experience,
    deadline,
    status,
  } = req.body;

  const deadlineDate = new Date(deadline);
  if (Number.isNaN(deadlineDate.getTime())) {
    throw new ApiError(400, 'Please provide a valid application deadline.');
  }

  const job = await Job.create({
    title: String(title).trim(),
    company: String(company).trim(),
    description: String(description).trim(),
    category: String(category).trim(),
    location: String(location).trim(),
    jobType: String(jobType).trim(),
    skills: parseSkills(skills),
    salary: String(salary).trim(),
    experience: String(experience || 'Fresher / Entry Level').trim(),
    deadline: deadlineDate,
    status: status === 'closed' ? 'closed' : 'open',
    recruiterId: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Opportunity published successfully.',
    job,
  });
});

// PUT /api/jobs/:id
const updateJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    throw new ApiError(404, 'Job opportunity not found.');
  }

  const isOwner = job.recruiterId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You are only allowed to edit your own job listings.');
  }

  const editableFields = [
    'title',
    'company',
    'description',
    'category',
    'location',
    'jobType',
    'salary',
    'experience',
    'status',
  ];

  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      job[field] = String(req.body[field]).trim();
    }
  }

  if (req.body.skills !== undefined) {
    job.skills = parseSkills(req.body.skills);
  }

  if (req.body.deadline !== undefined) {
    const deadlineDate = new Date(req.body.deadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      throw new ApiError(400, 'Please provide a valid deadline date.');
    }
    job.deadline = deadlineDate;
  }

  await job.save();

  res.status(200).json({
    success: true,
    message: 'Job listing updated successfully.',
    job,
  });
});

// DELETE /api/jobs/:id
const deleteJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    throw new ApiError(404, 'Job opportunity not found.');
  }

  const isOwner = job.recruiterId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You are only allowed to delete your own job listings.');
  }

  await Promise.all([
    Application.deleteMany({ jobId: job._id }),
    Job.deleteOne({ _id: job._id }),
  ]);

  res.status(200).json({
    success: true,
    message: 'Job listing deleted successfully.',
  });
});

module.exports = {
  getPublicStats,
  getJobsMeta,
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
};
