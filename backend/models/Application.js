const mongoose = require('mongoose');

const APPLICATION_STATUSES = ['Applied', 'Under Review', 'Selected', 'Rejected'];

const applicationResumeSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: [true, 'Resume filename is required'],
      trim: true,
    },
    originalName: {
      type: String,
      required: [true, 'Original resume name is required'],
      trim: true,
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
      trim: true,
    },
    size: {
      type: Number,
      default: 0,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: [true, 'Job reference is required'],
      index: true,
    },
    resume: {
      type: applicationResumeSchema,
      required: [true, 'Resume is required to apply'],
    },
    coverLetter: {
      type: String,
      trim: true,
      default: '',
      maxlength: [3000, 'Cover letter cannot exceed 3000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: APPLICATION_STATUSES,
        message: 'Status must be Applied, Under Review, Selected, or Rejected',
      },
      default: 'Applied',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Reviewer notes cannot exceed 1000 characters'],
    },
    appliedAt: {
      type: Date,
      default: Date.now,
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

// Guarantee a student cannot submit duplicate applications for the same job
applicationSchema.index({ studentId: 1, jobId: 1 }, { unique: true });
applicationSchema.index({ jobId: 1, status: 1, appliedAt: -1 });
applicationSchema.index({ studentId: 1, appliedAt: -1 });

applicationSchema.statics.STATUSES = APPLICATION_STATUSES;

module.exports = mongoose.model('Application', applicationSchema);
