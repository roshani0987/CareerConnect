/* eslint-disable no-console */
/**
 * CareerConnect End-to-End API & Security Verification Suite
 *
 * Uses Node.js built-in `assert` and `fetch` (Node 18+).
 * Connects to TEST_MONGO_URI (or MONGO_URI with `_test` suffix) or falls back
 * to `mongodb-memory-server` if installed as an optional tool.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'careerconnect_test_jwt_secret_minimum_32_characters_long';

const mongoose = require('mongoose');
const app = require('../app');
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const env = require('../config/env');

let server;
let baseUrl;
let memoryServer = null;
let uploadedFilesToClean = [];

const makeValidPdfBuffer = (text = 'CareerConnect Test Resume PDF') =>
  Buffer.from(
    `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj
4 0 obj << /Length ${text.length + 28} >> stream
BT /F1 12 Tf 72 720 Td (${text}) Tj ET
endstream endobj
trailer << /Root 1 0 R >>
%%EOF
`,
    'utf-8'
  );

async function api(endpoint, { method = 'GET', token, body, isForm = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isForm && body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

async function runTests() {
  const results = [];
  const check = async (name, fn) => {
    try {
      await fn();
      results.push({ name, passed: true });
      console.log(`  PASS  ${name}`);
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
      console.error(`  FAIL  ${name}\n        -> ${err.message}`);
    }
  };

  // Connect to MongoDB (prefer TEST_MONGO_URI / local MongoDB, fallback to mongodb-memory-server if available)
  const testUri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/careerconnect_test';
  try {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 3000 });
    console.log(`Connected to test MongoDB at ${testUri}`);
  } catch (_err) {
    let MongoMemoryServer;
    try {
      ({ MongoMemoryServer } = require('mongodb-memory-server'));
    } catch (_missingErr) {
      console.error(
        'No local MongoDB running on 127.0.0.1:27017 and `mongodb-memory-server` is not installed.'
      );
      process.exit(1);
    }
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log('Connected to in-memory MongoDB for testing.');
  }

  // Ensure clean test DB
  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Application.deleteMany({}),
  ]);
  await Promise.all([User.syncIndexes(), Job.syncIndexes(), Application.syncIndexes()]);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
  const siteUrl = `http://127.0.0.1:${port}`;

  console.log(`\nRunning CareerConnect API & Security Tests against ${baseUrl}\n`);

  let studentToken = '';
  let studentId = '';
  let recruiter1Token = '';
  let recruiter2Token = '';
  let adminToken = '';
  let createdJobId = '';
  let applicationId = '';

  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  await check('Health check endpoint responds 200 OK', async () => {
    const res = await api('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
  });

  await check('Frontend static pages are served (index, jobs, login, register, dashboards)', async () => {
    const pages = [
      '/',
      '/index.html',
      '/login.html',
      '/register.html',
      '/jobs.html',
      '/job-details.html',
      '/student-dashboard.html',
      '/recruiter-dashboard.html',
      '/admin-dashboard.html',
    ];
    for (const p of pages) {
      const res = await fetch(`${siteUrl}${p}`);
      assert.strictEqual(res.status, 200, `Expected 200 for ${p}, got ${res.status}`);
    }
  });

  await check('Student registration succeeds with bcrypt hashing (password hidden)', async () => {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Student',
        email: 'student1@test.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'student',
      },
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.data.token);
    assert.strictEqual(res.data.user.role, 'student');
    assert.strictEqual(res.data.user.password, undefined, 'Password must never be exposed');
    studentToken = res.data.token;
    studentId = res.data.user._id;

    const dbUser = await User.findById(studentId).select('+password');
    assert.notStrictEqual(dbUser.password, 'Password123');
    assert.ok(dbUser.password.startsWith('$2'));
  });

  await check('Recruiter registration succeeds for two recruiters', async () => {
    const r1 = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Recruiter One',
        email: 'recruiter1@test.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'recruiter',
        companyName: 'NovaTech Test',
      },
    });
    assert.strictEqual(r1.status, 201);
    recruiter1Token = r1.data.token;

    const r2 = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Recruiter Two',
        email: 'recruiter2@test.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'recruiter',
        companyName: 'OtherCorp Test',
      },
    });
    assert.strictEqual(r2.status, 201);
    recruiter2Token = r2.data.token;
  });

  await check('Public registration blocks admin role creation', async () => {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Sneaky Admin',
        email: 'hacker@test.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'admin',
      },
    });
    assert.strictEqual(res.status, 400);
  });

  await check('Duplicate email registration is rejected with 409 Conflict', async () => {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Dup Student',
        email: 'student1@test.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'student',
      },
    });
    assert.strictEqual(res.status, 409);
  });

  await check('Login works with valid password and rejects incorrect password', async () => {
    const bad = await api('/auth/login', {
      method: 'POST',
      body: { email: 'student1@test.com', password: 'WrongPassword1' },
    });
    assert.strictEqual(bad.status, 401);

    const good = await api('/auth/login', {
      method: 'POST',
      body: { email: 'student1@test.com', password: 'Password123' },
    });
    assert.strictEqual(good.status, 200);
    assert.ok(good.data.token);
  });

  await check('Protected routes reject missing or invalid JWT', async () => {
    const noToken = await api('/auth/me');
    assert.strictEqual(noToken.status, 401);

    const badToken = await api('/auth/me', { token: 'invalid.jwt.token' });
    assert.strictEqual(badToken.status, 401);

    const ok = await api('/auth/me', { token: studentToken });
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.data.user.email, 'student1@test.com');
  });

  await check('Student profile update & resume PDF validation (reject spoofed file)', async () => {
    const profRes = await api('/students/profile', {
      method: 'PUT',
      token: studentToken,
      body: {
        name: 'Ananya Student',
        profile: {
          headline: 'CS Senior',
          location: 'Noida, India',
          bio: 'Building full-stack web apps.',
          experience: [
            { title: 'Intern', company: 'WebLab', startDate: '2026', endDate: '2026' },
          ],
        },
        skills: ['Node.js', 'MongoDB', 'JavaScript'],
        education: [
          { institution: 'ABES', degree: 'B.Tech', fieldOfStudy: 'CSE', startYear: '2023', endYear: '2027' },
        ],
      },
    });
    assert.strictEqual(profRes.status, 200);
    assert.strictEqual(profRes.data.user.skills.length, 3);

    // Spoofed non-PDF file should be rejected by magic bytes check
    const fakeForm = new FormData();
    fakeForm.append('resume', new Blob(['not a pdf!'], { type: 'application/pdf' }), 'fake.pdf');
    const fakeRes = await api('/students/resume', {
      method: 'POST',
      token: studentToken,
      body: fakeForm,
      isForm: true,
    });
    assert.strictEqual(fakeRes.status, 400);

    // Real PDF succeeds
    const realForm = new FormData();
    realForm.append('resume', new Blob([makeValidPdfBuffer()], { type: 'application/pdf' }), 'resume.pdf');
    const realRes = await api('/students/resume', {
      method: 'POST',
      token: studentToken,
      body: realForm,
      isForm: true,
    });
    assert.strictEqual(realRes.status, 200);
    assert.ok(realRes.data.resume.filename);
    uploadedFilesToClean.push(path.join(env.uploadsDir, realRes.data.resume.filename));
  });

  await check('RBAC: Student cannot create a job listing', async () => {
    const res = await api('/jobs', {
      method: 'POST',
      token: studentToken,
      body: {
        title: 'Unauthorized Job',
        company: 'HackCo',
        description: 'This description is long enough to pass length checks.',
        category: 'Software Engineering',
        location: 'Remote',
        jobType: 'Internship',
        salary: 'INR 10,000',
        deadline: futureDate,
      },
    });
    assert.strictEqual(res.status, 403);
  });

  await check('Recruiter creates, searches, filters, and edits own job listing', async () => {
    const create = await api('/jobs', {
      method: 'POST',
      token: recruiter1Token,
      body: {
        title: 'Backend Engineering Intern',
        company: 'NovaTech Test',
        description: 'Work on Node.js, Express, REST APIs, and MongoDB Atlas production services.',
        category: 'Software Engineering',
        location: 'Bengaluru, India',
        jobType: 'Internship',
        skills: ['Node.js', 'Express.js', 'MongoDB'],
        salary: 'INR 35,000 / month',
        experience: 'Fresher',
        deadline: futureDate,
      },
    });
    assert.strictEqual(create.status, 201);
    createdJobId = create.data.job._id;

    // Search & filter
    const search = await api('/jobs?q=Backend&category=Software+Engineering&jobType=Internship&page=1&limit=5');
    assert.strictEqual(search.status, 200);
    assert.strictEqual(search.data.jobs.length, 1);
    assert.strictEqual(search.data.pagination.total, 1);

    // Ownership check: Recruiter 2 cannot edit Recruiter 1's listing
    const unauthorizedEdit = await api(`/jobs/${createdJobId}`, {
      method: 'PUT',
      token: recruiter2Token,
      body: { title: 'Hijacked Title' },
    });
    assert.strictEqual(unauthorizedEdit.status, 403);

    // Recruiter 1 can edit own listing
    const edit = await api(`/jobs/${createdJobId}`, {
      method: 'PUT',
      token: recruiter1Token,
      body: { salary: 'INR 40,000 / month' },
    });
    assert.strictEqual(edit.status, 200);
    assert.strictEqual(edit.data.job.salary, 'INR 40,000 / month');
  });

  await check('Application submission, duplicate prevention, and status enforcement', async () => {
    // Student applies (even trying to inject status: Selected should force Applied)
    const appForm = new FormData();
    appForm.append('jobId', createdJobId);
    appForm.append('coverLetter', 'Excited to contribute to NovaTech!');
    appForm.append('status', 'Selected');
    const apply = await api('/applications', {
      method: 'POST',
      token: studentToken,
      body: appForm,
      isForm: true,
    });
    assert.strictEqual(apply.status, 201);
    assert.strictEqual(apply.data.application.status, 'Applied', 'Initial status must be forced to Applied');
    applicationId = apply.data.application._id;

    // Duplicate application blocked
    const dupForm = new FormData();
    dupForm.append('jobId', createdJobId);
    dupForm.append('coverLetter', 'Applying again');
    const dup = await api('/applications', {
      method: 'POST',
      token: studentToken,
      body: dupForm,
      isForm: true,
    });
    assert.strictEqual(dup.status, 409);

    // Student cannot change own application status
    const studentStatus = await api(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      token: studentToken,
      body: { status: 'Selected' },
    });
    assert.strictEqual(studentStatus.status, 403);

    // Recruiter 2 cannot view or update Recruiter 1's applicants
    const otherView = await api(`/applications/job/${createdJobId}`, { token: recruiter2Token });
    assert.strictEqual(otherView.status, 403);

    const otherPatch = await api(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      token: recruiter2Token,
      body: { status: 'Rejected' },
    });
    assert.strictEqual(otherPatch.status, 403);

    // Recruiter 1 views applicants and updates status to Selected
    const view = await api(`/applications/job/${createdJobId}`, { token: recruiter1Token });
    assert.strictEqual(view.status, 200);
    assert.strictEqual(view.data.applications.length, 1);

    const patch = await api(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      token: recruiter1Token,
      body: { status: 'Selected' },
    });
    assert.strictEqual(patch.status, 200);
    assert.strictEqual(patch.data.application.status, 'Selected');

    // Student sees updated status
    const myApps = await api('/applications/my-applications', { token: studentToken });
    assert.strictEqual(myApps.status, 200);
    assert.strictEqual(myApps.data.applications[0].status, 'Selected');
  });

  await check('Admin authorization protects stats, users, listings, and deletion', async () => {
    // Non-admin blocked
    assert.strictEqual((await api('/admin/stats', { token: studentToken })).status, 403);
    assert.strictEqual((await api('/admin/stats', { token: recruiter1Token })).status, 403);

    // Seed admin directly in DB (only valid creation path)
    await User.create({
      name: 'Platform Admin',
      email: 'admin@test.com',
      password: 'AdminPassword123',
      role: 'admin',
    });
    const loginAdmin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.com', password: 'AdminPassword123' },
    });
    assert.strictEqual(loginAdmin.status, 200);
    adminToken = loginAdmin.data.token;

    const stats = await api('/admin/stats', { token: adminToken });
    assert.strictEqual(stats.status, 200);
    assert.strictEqual(stats.data.stats.totalStudents, 1);
    assert.strictEqual(stats.data.stats.totalRecruiters, 2);
    assert.strictEqual(stats.data.stats.totalJobs, 1);
    assert.strictEqual(stats.data.stats.totalApplications, 1);
    assert.strictEqual(stats.data.stats.selectedApplications, 1);

    const users = await api('/admin/users', { token: adminToken });
    assert.strictEqual(users.status, 200);
    assert.strictEqual(users.data.users.length, 4);

    // Admin can delete listing
    const delJob = await api(`/jobs/${createdJobId}`, { method: 'DELETE', token: adminToken });
    assert.strictEqual(delJob.status, 200);
  });

  // Cleanup
  for (const file of uploadedFilesToClean) {
    try {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch (_err) {
      // ignore cleanup error
    }
  }
  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Application.deleteMany({}),
  ]);

  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nSummary: ${passed} passed, ${failed} failed (total ${results.length})`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(async (err) => {
  console.error('Test runner fatal error:', err);
  if (server) server.close();
  await mongoose.disconnect().catch(() => {});
  if (memoryServer) await memoryServer.stop().catch(() => {});
  process.exit(1);
});
