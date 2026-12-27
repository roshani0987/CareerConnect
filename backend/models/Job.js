const mongoose = require('mongoose');

const JOB_CATEGORIES = [
  'Software Engineering',
  'Web Development',
  'Mobile Development',
  'Data Science',
  'AI & Machine Learning',
  'Cloud & DevOps',
  'Cybersecurity',
  'Design & UI/UX',
  'Product Management',
  'Marketing',
  'Finance',
  'Operations',
  'Human Resources',
  'Sales',
  'Other',
];

const JOB_TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract', 'Remote'];

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      minlength: [3, 'Job title must be at least 3 characters'],
      maxlength: [120, 'Job title cannot exceed 120 characters'],
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      minlength: [2, 'Company name must be at least 2 characters'],
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      trim: true,
      minlength: [20, 'Job description must be at least 20 characters'],
      maxlength: [5000, 'Job description cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      enum: {
        values: JOB_CATEGORIES,
        message: 'Invalid job category',
      },
      index: true,
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
      index: true,
    },
    jobType: {
      type: String,
      required: [true, 'Job type is required'],
      trim: true,
      enum: {
        values: JOB_TYPES,
        message: 'Job type must be Full-time, Part-time, Internship, Contract, or Remote',
      },
      index: true,
    },
    skills: {
      type: [{ type: String, trim: true, maxlength: 50 }],
      default: [],
    },
    salary: {
      type: String,
      required: [true, 'Salary or stipend is required'],
      trim: true,
      maxlength: [100, 'Salary/stipend cannot exceed 100 characters'],
    },
    experience: {
      type: String,
      trim: true,
      default: 'Fresher / Entry Level',
      maxlength: [100, 'Experience cannot exceed 100 characters'],
    },
    deadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
      index: true,
    },
    recruiterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recruiter reference is required'],
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

jobSchema.index({
  title: 'text',
  company: 'text',
  description: 'text',
  skills: 'text',
});
jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ category: 1, jobType: 1, createdAt: -1 });
jobSchema.index({ recruiterId: 1, createdAt: -1 });

jobSchema.statics.CATEGORIES = JOB_CATEGORIES;
jobSchema.statics.JOB_TYPES = JOB_TYPES;

module.exports = mongoose.model('Job', jobSchema);
