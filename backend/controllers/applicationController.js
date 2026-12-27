const path = require('path');
const fs = require('fs');
const Job = require('../models/Job');
const Application = require('../models/Application');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { removeFileSafe, sanitizeOriginalFilename } = require('../middleware/upload');

// POST /api/applications
const applyToJob = asyncHandler(async (req, res) => {
  const { jobId, coverLetter } = req.body;

  const job = await Job.findById(jobId);
  if (!job) {
    if (req.file) removeFileSafe(req.file.path);
    throw new ApiError(404, 'Job opportunity not found.');
  }

  if (job.status !== 'open') {
    if (req.file) removeFileSafe(req.file.path);
    throw new ApiError(400, 'This opportunity is no longer accepting applications.');
  }

  const endOfDeadline = new Date(job.deadline);
  endOfDeadline.setHours(23, 59, 59, 999);
  if (endOfDeadline < new Date()) {
    if (req.file) removeFileSafe(req.file.path);
    throw new ApiError(400, 'The application deadline for this opportunity has passed.');
  }

  const existing = await Application.findOne({
    studentId: req.user._id,
    jobId: job._id,
  });
  if (existing) {
    if (req.file) removeFileSafe(req.file.path);
    throw new ApiError(409, 'You have already applied to this opportunity.');
  }

  let resumeData;
  if (req.file) {
    resumeData = {
      filename: req.file.filename,
      originalName: sanitizeOriginalFilename(req.file.originalname),
      mimeType: 'application/pdf',
      size: req.file.size,
      uploadedAt: new Date(),
    };
  } else if (req.user.resume && req.user.resume.filename) {
    resumeData = {
      filename: req.user.resume.filename,
      originalName: req.user.resume.originalName || 'resume.pdf',
      mimeType: req.user.resume.mimeType || 'application/pdf',
      size: req.user.resume.size || 0,
      uploadedAt: req.user.resume.uploadedAt || new Date(),
    };
  } else {
    throw new ApiError(
      400,
      'Please upload a PDF resume or add one to your student profile before applying.'
    );
  }

  // Always force initial status to 'Applied' regardless of request body
  const application = await Application.create({
    studentId: req.user._id,
    jobId: job._id,
    resume: resumeData,
    coverLetter: String(coverLetter || '').trim().slice(0, 3000),
    status: 'Applied',
    appliedAt: new Date(),
  });

  const populated = await Application.findById(application._id).populate(
    'jobId',
    'title company location jobType salary deadline'
  );

  res.status(201).json({
    success: true,
    message: 'Application submitted successfully.',
    application: populated,
  });
});

// GET /api/applications/my-applications
const getMyApplications = asyncHandler(async (req, res) => {
  const filter = { studentId: req.user._id };
  if (req.query.status && Application.STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const applications = await Application.find(filter)
    .sort({ appliedAt: -1 })
    .populate('jobId', 'title company category location jobType salary deadline status');

  res.status(200).json({
    success: true,
    count: applications.length,
    applications,
  });
});

// GET /api/applications/recruiter
const getRecruiterApplications = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ recruiterId: req.user._id }).select('_id title').lean();
  const jobIds = jobs.map((j) => j._id);

  const filter = { jobId: { $in: jobIds } };
  if (req.query.jobId) {
    const ownsJob = jobIds.some((id) => id.toString() === String(req.query.jobId));
    if (!ownsJob) {
      throw new ApiError(403, 'You are not authorized to view applicants for this job.');
    }
    filter.jobId = req.query.jobId;
  }

  if (req.query.status && Application.STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const applications = await Application.find(filter)
    .sort({ appliedAt: -1 })
    .populate('studentId', 'name email profile skills education resume')
    .populate('jobId', 'title company location jobType salary deadline');

  res.status(200).json({
    success: true,
    count: applications.length,
    applications,
  });
});

// GET /api/applications/job/:jobId
const getJobApplications = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.jobId);
  if (!job) {
    throw new ApiError(404, 'Job opportunity not found.');
  }

  const isOwner = job.recruiterId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You are not authorized to view applicants for this listing.');
  }

  const filter = { jobId: job._id };
  if (req.query.status && Application.STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const applications = await Application.find(filter)
    .sort({ appliedAt: -1 })
    .populate('studentId', 'name email profile skills education resume')
    .populate('jobId', 'title company location jobType salary deadline');

  res.status(200).json({
    success: true,
    job: {
      _id: job._id,
      title: job.title,
      company: job.company,
      jobType: job.jobType,
    },
    count: applications.length,
    applications,
  });
});

// PATCH /api/applications/:id/status
const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { status, notes } = req.body;

  if (!Application.STATUSES.includes(status)) {
    throw new ApiError(
      400,
      'Invalid status. Allowed values: Applied, Under Review, Selected, Rejected.'
    );
  }

  const application = await Application.findById(req.params.id).populate('jobId');
  if (!application) {
    throw new ApiError(404, 'Application not found.');
  }

  const isOwner =
    application.jobId &&
    application.jobId.recruiterId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new ApiError(
      403,
      'Only the recruiter who owns this listing or an admin can update application status.'
    );
  }

  application.status = status;
  if (notes !== undefined) {
    application.notes = String(notes).trim().slice(0, 1000);
  }
  await application.save();

  const updated = await Application.findById(application._id)
    .populate('studentId', 'name email profile skills education')
    .populate('jobId', 'title company location jobType salary deadline');

  res.status(200).json({
    success: true,
    message: `Application status updated to "${status}".`,
    application: updated,
  });
});

// GET /api/applications/:id/resume
const downloadApplicationResume = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).populate(
    'jobId',
    'recruiterId'
  );
  if (!application) {
    throw new ApiError(404, 'Application not found.');
  }

  const isStudentOwner = application.studentId.toString() === req.user._id.toString();
  const isRecruiterOwner =
    application.jobId &&
    application.jobId.recruiterId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isStudentOwner && !isRecruiterOwner && !isAdmin) {
    throw new ApiError(403, 'You are not authorized to access this resume.');
  }

  const filename = application.resume?.filename;
  if (!filename) {
    throw new ApiError(404, 'No resume attached to this application.');
  }

  const safeFilename = path.basename(filename);
  const filePath = path.resolve(env.uploadsDir, safeFilename);
  if (!filePath.startsWith(path.resolve(env.uploadsDir) + path.sep) || !fs.existsSync(filePath)) {
    throw new ApiError(404, 'Resume file could not be found on the server.');
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${sanitizeOriginalFilename(application.resume.originalName)}"`
  );
  res.sendFile(filePath);
});

module.exports = {
  applyToJob,
  getMyApplications,
  getRecruiterApplications,
  getJobApplications,
  updateApplicationStatus,
  downloadApplicationResume,
};
