const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const Application = require('../models/Application');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { removeFileSafe, sanitizeOriginalFilename } = require('../middleware/upload');

const normalizeSkills = (skills) => {
  if (!Array.isArray(skills)) return [];
  const seen = new Set();
  const result = [];
  for (const item of skills) {
    const clean = String(item || '').trim().slice(0, 50);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      result.push(clean);
    }
  }
  return result.slice(0, 50);
};

const calculateProfileCompletion = (user) => {
  const checks = [
    Boolean(user.name),
    Boolean(user.profile?.headline),
    Boolean(user.profile?.phone),
    Boolean(user.profile?.location),
    Boolean(user.profile?.bio),
    Array.isArray(user.skills) && user.skills.length > 0,
    Array.isArray(user.education) && user.education.length > 0,
    Array.isArray(user.profile?.experience) && user.profile.experience.length > 0,
    Boolean(user.resume?.filename),
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
};

// GET /api/students/profile
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password');
  if (!user) {
    throw new ApiError(404, 'Student profile not found.');
  }

  res.status(200).json({
    success: true,
    user: user.toSafeObject(),
    profileCompletion: calculateProfileCompletion(user),
  });
});

// PUT /api/students/profile
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'Student profile not found.');
  }

  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    user.name = req.body.name.trim();
  }

  if (req.body.profile && typeof req.body.profile === 'object') {
    const allowedProfileFields = [
      'headline',
      'phone',
      'location',
      'bio',
      'website',
      'linkedin',
      'github',
    ];

    for (const field of allowedProfileFields) {
      if (req.body.profile[field] !== undefined) {
        user.profile[field] = String(req.body.profile[field] || '').trim();
      }
    }

    if (Array.isArray(req.body.profile.experience)) {
      user.profile.experience = req.body.profile.experience
        .filter((item) => item && item.title && item.company)
        .map((item) => ({
          title: String(item.title).trim().slice(0, 120),
          company: String(item.company).trim().slice(0, 120),
          location: String(item.location || '').trim().slice(0, 120),
          startDate: String(item.startDate || '').trim().slice(0, 30),
          endDate: item.current ? 'Present' : String(item.endDate || '').trim().slice(0, 30),
          current: Boolean(item.current),
          description: String(item.description || '').trim().slice(0, 1000),
        }));
    }
  }

  if (req.body.skills !== undefined) {
    user.skills = normalizeSkills(req.body.skills);
  }

  if (Array.isArray(req.body.education)) {
    user.education = req.body.education
      .filter((item) => item && item.institution && item.degree)
      .map((item) => ({
        institution: String(item.institution).trim().slice(0, 150),
        degree: String(item.degree).trim().slice(0, 120),
        fieldOfStudy: String(item.fieldOfStudy || '').trim().slice(0, 120),
        startYear: String(item.startYear || '').trim().slice(0, 10),
        endYear: String(item.endYear || '').trim().slice(0, 20),
        grade: String(item.grade || '').trim().slice(0, 40),
        description: String(item.description || '').trim().slice(0, 500),
      }));
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: user.toSafeObject(),
    profileCompletion: calculateProfileCompletion(user),
  });
});

// POST /api/students/resume
const uploadResume = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please select a PDF resume file to upload.');
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    removeFileSafe(req.file.path);
    throw new ApiError(404, 'Student account not found.');
  }

  const oldFilename = user.resume?.filename;

  user.resume = {
    filename: req.file.filename,
    originalName: sanitizeOriginalFilename(req.file.originalname),
    mimeType: 'application/pdf',
    size: req.file.size,
    uploadedAt: new Date(),
  };

  await user.save();

  // Only remove the old file if no Application references it
  if (oldFilename && oldFilename !== req.file.filename) {
    const usedByApplication = await Application.exists({ 'resume.filename': oldFilename });
    if (!usedByApplication) {
      removeFileSafe(path.join(env.uploadsDir, path.basename(oldFilename)));
    }
  }

  res.status(200).json({
    success: true,
    message: 'Resume uploaded successfully.',
    resume: user.resume,
    profileCompletion: calculateProfileCompletion(user),
  });
});

// GET /api/students/resume
const downloadMyResume = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('resume');
  if (!user || !user.resume?.filename) {
    throw new ApiError(404, 'No resume uploaded yet.');
  }

  const safeFilename = path.basename(user.resume.filename);
  const filePath = path.resolve(env.uploadsDir, safeFilename);
  if (!filePath.startsWith(path.resolve(env.uploadsDir) + path.sep) || !fs.existsSync(filePath)) {
    throw new ApiError(404, 'Resume file could not be found on the server.');
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${sanitizeOriginalFilename(user.resume.originalName)}"`
  );
  res.sendFile(filePath);
});

// GET /api/students/dashboard
const getDashboardStats = asyncHandler(async (req, res) => {
  const studentId = req.user._id;

  const [statusAgg, recentApplications] = await Promise.all([
    Application.aggregate([
      { $match: { studentId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({ studentId })
      .sort({ appliedAt: -1 })
      .limit(5)
      .populate('jobId', 'title company location jobType salary deadline status'),
  ]);

  const counts = {
    total: 0,
    Applied: 0,
    'Under Review': 0,
    Selected: 0,
    Rejected: 0,
  };

  for (const row of statusAgg) {
    if (row._id in counts) {
      counts[row._id] = row.count;
      counts.total += row.count;
    }
  }

  res.status(200).json({
    success: true,
    stats: counts,
    profileCompletion: calculateProfileCompletion(req.user),
    recentApplications,
  });
});

module.exports = {
  getProfile,
  updateProfile,
  uploadResume,
  downloadMyResume,
  getDashboardStats,
};
