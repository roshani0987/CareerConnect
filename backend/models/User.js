const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const educationSchema = new mongoose.Schema(
  {
    institution: {
      type: String,
      required: [true, 'Institution name is required'],
      trim: true,
      maxlength: [150, 'Institution name cannot exceed 150 characters'],
    },
    degree: {
      type: String,
      required: [true, 'Degree is required'],
      trim: true,
      maxlength: [120, 'Degree cannot exceed 120 characters'],
    },
    fieldOfStudy: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Field of study cannot exceed 120 characters'],
    },
    startYear: {
      type: String,
      trim: true,
      default: '',
      maxlength: [10, 'Start year is too long'],
    },
    endYear: {
      type: String,
      trim: true,
      default: '',
      maxlength: [20, 'End year is too long'],
    },
    grade: {
      type: String,
      trim: true,
      default: '',
      maxlength: [40, 'Grade cannot exceed 40 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
  },
  { _id: true }
);

const experienceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Role/title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    company: {
      type: String,
      required: [true, 'Company/organization is required'],
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    location: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    startDate: {
      type: String,
      trim: true,
      default: '',
      maxlength: [30, 'Start date is too long'],
    },
    endDate: {
      type: String,
      trim: true,
      default: '',
      maxlength: [30, 'End date is too long'],
    },
    current: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
  },
  { _id: true }
);

const resumeSchema = new mongoose.Schema(
  {
    filename: { type: String, trim: true, default: '' },
    originalName: { type: String, trim: true, default: '' },
    mimeType: { type: String, trim: true, default: '' },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      maxlength: [120, 'Email cannot exceed 120 characters'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['student', 'recruiter', 'admin'],
        message: 'Role must be student, recruiter, or admin',
      },
      default: 'student',
      index: true,
    },
    profile: {
      headline: { type: String, trim: true, default: '', maxlength: 140 },
      phone: { type: String, trim: true, default: '', maxlength: 25 },
      location: { type: String, trim: true, default: '', maxlength: 120 },
      bio: { type: String, trim: true, default: '', maxlength: 1500 },
      website: { type: String, trim: true, default: '', maxlength: 200 },
      linkedin: { type: String, trim: true, default: '', maxlength: 200 },
      github: { type: String, trim: true, default: '', maxlength: 200 },
      designation: { type: String, trim: true, default: '', maxlength: 120 },
      companyName: { type: String, trim: true, default: '', maxlength: 120 },
      companyWebsite: { type: String, trim: true, default: '', maxlength: 200 },
      companySize: { type: String, trim: true, default: '', maxlength: 60 },
      companyIndustry: { type: String, trim: true, default: '', maxlength: 100 },
      companyLocation: { type: String, trim: true, default: '', maxlength: 120 },
      companyDescription: { type: String, trim: true, default: '', maxlength: 2000 },
      experience: { type: [experienceSchema], default: [] },
    },
    skills: {
      type: [{ type: String, trim: true, maxlength: 50 }],
      default: [],
    },
    education: {
      type: [educationSchema],
      default: [],
    },
    resume: {
      type: resumeSchema,
      default: () => ({}),
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ createdAt: -1 });
userSchema.index({ role: 1, createdAt: -1 });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  const obj = this.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
