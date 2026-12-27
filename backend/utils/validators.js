const { body, param } = require('express-validator');
const Job = require('../models/Job');
const Application = require('../models/Application');

const objectIdParam = (name = 'id') => [
  param(name).isMongoId().withMessage(`Invalid ${name} format.`),
];

const registerRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required.')
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required.')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters long.')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one letter and one number.'),
  body('confirmPassword')
    .optional()
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
  body('role')
    .trim()
    .toLowerCase()
    .notEmpty()
    .withMessage('Role is required.')
    .isIn(['student', 'recruiter'])
    .withMessage('Role must be either student or recruiter. Admin accounts cannot be created publicly.'),
];

const loginRules = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
];

const isValidOptionalUrl = (value) => {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch (_err) {
    throw new Error('Please enter a valid URL.');
  }
};

const studentProfileRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters.'),
  body('profile.headline').optional().trim().isLength({ max: 140 }),
  body('profile.phone').optional().trim().isLength({ max: 25 }),
  body('profile.location').optional().trim().isLength({ max: 120 }),
  body('profile.bio').optional().trim().isLength({ max: 1500 }),
  body('profile.website').optional().custom(isValidOptionalUrl),
  body('profile.linkedin').optional().custom(isValidOptionalUrl),
  body('profile.github').optional().custom(isValidOptionalUrl),
  body('skills')
    .optional()
    .isArray({ max: 50 })
    .withMessage('Skills must be a list of up to 50 items.'),
  body('skills.*').optional().trim().isLength({ min: 1, max: 50 }),
  body('education').optional().isArray({ max: 20 }),
  body('education.*.institution')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Institution name is required.')
    .isLength({ max: 150 }),
  body('education.*.degree')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Degree is required.')
    .isLength({ max: 120 }),
  body('profile.experience').optional().isArray({ max: 20 }),
  body('profile.experience.*.title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Experience title is required.')
    .isLength({ max: 120 }),
  body('profile.experience.*.company')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Experience company is required.')
    .isLength({ max: 120 }),
];

const recruiterProfileRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters.'),
  body('profile.designation').optional().trim().isLength({ max: 120 }),
  body('profile.phone').optional().trim().isLength({ max: 25 }),
  body('profile.location').optional().trim().isLength({ max: 120 }),
  body('profile.bio').optional().trim().isLength({ max: 1500 }),
  body('profile.linkedin').optional().custom(isValidOptionalUrl),
  body('profile.companyName').optional().trim().isLength({ max: 120 }),
  body('profile.companyWebsite').optional().custom(isValidOptionalUrl),
  body('profile.companySize').optional().trim().isLength({ max: 60 }),
  body('profile.companyIndustry').optional().trim().isLength({ max: 100 }),
  body('profile.companyLocation').optional().trim().isLength({ max: 120 }),
  body('profile.companyDescription').optional().trim().isLength({ max: 2000 }),
];

const createJobRules = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Job title is required.')
    .isLength({ min: 3, max: 120 })
    .withMessage('Job title must be between 3 and 120 characters.'),
  body('company')
    .trim()
    .notEmpty()
    .withMessage('Company name is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Company name must be between 2 and 120 characters.'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Job description is required.')
    .isLength({ min: 20, max: 5000 })
    .withMessage('Job description must be between 20 and 5000 characters.'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required.')
    .isIn(Job.CATEGORIES)
    .withMessage('Please select a valid job category.'),
  body('location')
    .trim()
    .notEmpty()
    .withMessage('Location is required.')
    .isLength({ max: 120 }),
  body('jobType')
    .trim()
    .notEmpty()
    .withMessage('Job type is required.')
    .isIn(Job.JOB_TYPES)
    .withMessage('Please select a valid job type.'),
  body('skills')
    .optional()
    .custom((value) => Array.isArray(value) || typeof value === 'string')
    .withMessage('Skills must be an array or comma-separated string.'),
  body('salary')
    .trim()
    .notEmpty()
    .withMessage('Salary or stipend is required.')
    .isLength({ max: 100 }),
  body('experience').optional().trim().isLength({ max: 100 }),
  body('deadline')
    .notEmpty()
    .withMessage('Application deadline is required.')
    .isISO8601()
    .withMessage('Please provide a valid deadline date.'),
  body('status').optional().isIn(['open', 'closed']),
];

const updateJobRules = [
  ...objectIdParam('id'),
  body('title').optional().trim().isLength({ min: 3, max: 120 }),
  body('company').optional().trim().isLength({ min: 2, max: 120 }),
  body('description').optional().trim().isLength({ min: 20, max: 5000 }),
  body('category').optional().trim().isIn(Job.CATEGORIES),
  body('location').optional().trim().isLength({ min: 1, max: 120 }),
  body('jobType').optional().trim().isIn(Job.JOB_TYPES),
  body('skills')
    .optional()
    .custom((value) => Array.isArray(value) || typeof value === 'string'),
  body('salary').optional().trim().isLength({ min: 1, max: 100 }),
  body('experience').optional().trim().isLength({ max: 100 }),
  body('deadline').optional().isISO8601(),
  body('status').optional().isIn(['open', 'closed']),
];

const createApplicationRules = [
  body('jobId')
    .notEmpty()
    .withMessage('Job ID is required.')
    .isMongoId()
    .withMessage('Invalid job ID format.'),
  body('coverLetter').optional().trim().isLength({ max: 3000 }),
];

const updateApplicationStatusRules = [
  ...objectIdParam('id'),
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Application status is required.')
    .isIn(Application.STATUSES)
    .withMessage('Status must be Applied, Under Review, Selected, or Rejected.'),
  body('notes').optional().trim().isLength({ max: 1000 }),
];

module.exports = {
  objectIdParam,
  registerRules,
  loginRules,
  studentProfileRules,
  recruiterProfileRules,
  createJobRules,
  updateJobRules,
  createApplicationRules,
  updateApplicationStatusRules,
};
