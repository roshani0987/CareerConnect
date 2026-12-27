# CareerConnect – Full Stack Job & Internship Portal

**CareerConnect** is a full-stack web application designed to connect students with verified job and internship opportunities. It features a complete **MVC REST API** built with Node.js, Express.js, and MongoDB/Mongoose, paired with a responsive, modern frontend built with semantic HTML5, CSS3, and Vanilla JavaScript.

---

## Problem Statement

Students often juggle fragmented job boards, outdated spreadsheets, and opaque email chains when searching for internships and entry-level roles. Recruiters struggle to organize candidate profiles, PDF resumes, and hiring stages in one place. **CareerConnect** solves both sides by offering a secure, role-based portal with real-time application tracking and centralized moderation.

---

## Features

### Public
- **Landing Page** with live platform statistics, hero keyword/location search, category tiles, and latest job listings.
- **Job & Internship Discovery** with search by title/company/keyword, filters by category, location, and job type, sorting (latest, deadline, oldest), and pagination.
- **Job Details Page** showing full description, required skills, salary/stipend, experience, deadline, company info, and one-click application.
- **Authentication** with role selection (`Student` or `Recruiter`) — `Admin` accounts cannot be created publicly.

### Student Module
- **Dashboard Overview** with real-time application stats and profile completion progress bar.
- **Profile Management** for personal info, technical skills, education history, and experience/internships.
- **Secure PDF Resume Upload** with MIME type, extension, size limit (5 MB), and `%PDF-` magic-byte verification.
- **My Applications Tracker** displaying status progression (`Applied` → `Under Review` → `Selected` / `Rejected`) with filtering and secure PDF preview.
- Duplicate application prevention and strict read-only status enforcement (students cannot modify their own status).

### Recruiter Module
- **Recruiter & Company Profile** displayed across published listings.
- **Create, Edit & Delete Listings** for jobs and internships with ownership authorization.
- **Applicant Review Workspace** with listing & status filters, full applicant profile modal, authenticated resume PDF preview, and status updater.

### Admin Module
- **Platform Analytics** showing total students, recruiters, listings, applications, selected, and rejected counts plus recent activity.
- **User Management** with search, role filtering, account activation/deactivation, and cascading delete.
- **Listing Moderation** to close, reopen, or remove listings platform-wide.
- **Application Monitoring** across all employers and students.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | HTML5, CSS3 (Responsive Grid/Flexbox Design System), Vanilla JavaScript (ES6+, Fetch API) |
| **Backend** | Node.js, Express.js, RESTful APIs, MVC Architecture |
| **Database** | MongoDB, Mongoose ODM (Schemas, References, Validation, Text & Compound Indexes) |
| **Security & Auth** | JWT (`jsonwebtoken`), `bcryptjs` password hashing, RBAC middleware, `helmet`, `express-rate-limit`, `express-validator`, CORS, NoSQL key sanitization, PDF magic-byte validation |
| **Dev Tools** | Git, GitHub, VS Code, Postman |

---

## Architecture

```text
Browser (HTML5 / CSS3 / Vanilla JS)
        │  Fetch API + Bearer JWT
        ▼
Express.js Server (Helmet, CORS, Rate Limiter, Request Sanitizer)
        │
        ├── Routes (/api/auth, /api/students, /api/recruiters, /api/jobs, /api/applications, /api/admin)
        ├── Middleware (JWT Auth, RBAC Authorize, Validators, Multer PDF Upload, Error Handler)
        ├── Controllers (Business Logic)
        └── Models (Mongoose ODM: User, Job, Application)
                │
                ▼
            MongoDB Database
```

---

## Folder Structure

```text
CareerConnect/
├── backend/
│   ├── config/
│   │   ├── db.js                  # Mongoose connection & disconnect helpers
│   │   └── env.js                 # Centralized environment configuration
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── applicationController.js
│   │   ├── authController.js
│   │   ├── jobController.js
│   │   ├── recruiterController.js
│   │   └── studentController.js
│   ├── middleware/
│   │   ├── auth.js                # JWT verification & RBAC middleware
│   │   ├── errorHandler.js        # Global safe error & 404 handler
│   │   ├── rateLimiter.js         # API & auth rate limiters
│   │   ├── upload.js              # Multer PDF upload + magic-byte check
│   │   └── validate.js            # NoSQL sanitization & validation runner
│   ├── models/
│   │   ├── Application.js
│   │   ├── Job.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── applicationRoutes.js
│   │   ├── authRoutes.js
│   │   ├── jobRoutes.js
│   │   ├── recruiterRoutes.js
│   │   └── studentRoutes.js
│   ├── tests/
│   │   └── api.test.js            # End-to-end API & security test suite
│   ├── uploads/                   # Stored PDF resumes (gitignored)
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── asyncHandler.js
│   │   ├── generateToken.js
│   │   ├── seed.js                # Demo data + admin account seeder
│   │   └── validators.js          # express-validator rule sets
│   ├── app.js                     # Express app configuration & static hosting
│   ├── server.js                  # HTTP entrypoint & graceful shutdown
│   └── package.json
├── frontend/
│   ├── assets/
│   │   └── logo.svg
│   ├── css/
│   │   └── styles.css             # Shared design system (navy/electric blue theme)
│   ├── js/
│   │   ├── config.js              # Auto API base URL detection
│   │   ├── api.js                 # Fetch API wrapper + authenticated PDF viewer
│   │   ├── auth.js                # Session storage, guards & logout
│   │   ├── ui.js                  # Navbar, footer, job cards, toasts, escaping
│   │   ├── landing.js
│   │   ├── login.js
│   │   ├── register.js
│   │   ├── jobs.js
│   │   ├── job-details.js
│   │   ├── student-dashboard.js
│   │   ├── recruiter-dashboard.js
│   │   └── admin-dashboard.js
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── jobs.html
│   ├── job-details.html
│   ├── student-dashboard.html
│   ├── recruiter-dashboard.html
│   └── admin-dashboard.html
├── screenshots/
├── .env.example
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 18.x`
- **MongoDB** (local MongoDB Community Server **or** free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)

### 1. Clone the Repository
```bash
git clone https://github.com/roshani0987/CareerConnect.git
cd CareerConnect
```

### 2. Configure Environment Variables
Copy `.env.example` to `backend/.env` and update your values:

```bash
cp .env.example backend/.env
```

Key variables:
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/careerconnect
JWT_SECRET=replace_with_a_strong_random_secret_at_least_32_characters_long
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5000,http://127.0.0.1:5000,http://localhost:5500,http://127.0.0.1:5500
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300
AUTH_RATE_LIMIT_MAX=30
MAX_FILE_SIZE_MB=5
SEED_ADMIN_NAME=CareerConnect Admin
SEED_ADMIN_EMAIL=admin@careerconnect.io
SEED_ADMIN_PASSWORD=ChangeMeAdmin!2026
```

### 3. Install Backend Dependencies
```bash
cd backend
npm install
```

### 4. Seed Sample Data (Optional, Recommended)
Creates the admin account, 2 demo recruiters, 1 demo student (with a sample PDF resume), 8 realistic job/internship listings, and sample applications:
```bash
npm run seed
```

### 5. Run the Application
```bash
# Development mode (auto-reload with nodemon)
npm run dev

# Production mode
npm start
```

Open **http://localhost:5000** in your browser. Express serves both the REST API (`/api/*`) and the responsive frontend seamlessly from the same origin.

*(You can also open `frontend/index.html` with VS Code Live Server on port `5500`; `frontend/js/config.js` automatically points API requests to `http://localhost:5000/api`.)*

---

## Demo Accounts (after `npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@careerconnect.io` | `ChangeMeAdmin!2026` *(override via `.env`)* |
| **Recruiter** | `priya@novatech.example.com` | `Password123` |
| **Recruiter** | `arjun@pixelcraft.example.com` | `Password123` |
| **Student** | `ananya@student.example.com` | `Password123` |

---

## API Documentation

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a Student or Recruiter account |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `POST` | `/api/auth/logout` | Public | Acknowledge logout |
| `GET` | `/api/auth/me` | Authenticated | Fetch current authenticated user |

### Students (`/api/students`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/students/dashboard` | Student | Dashboard counts, completion %, recent applications |
| `GET` | `/api/students/profile` | Student | Get student profile |
| `PUT` | `/api/students/profile` | Student | Update profile, skills, education, experience |
| `POST` | `/api/students/resume` | Student | Upload PDF resume (`multipart/form-data`, field `resume`) |
| `GET` | `/api/students/resume` | Student | View/download uploaded resume PDF |

### Recruiters (`/api/recruiters`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/recruiters/dashboard` | Recruiter | Listing & applicant statistics |
| `GET` | `/api/recruiters/profile` | Recruiter | Get recruiter & company profile |
| `PUT` | `/api/recruiters/profile` | Recruiter | Update recruiter & company profile |
| `GET` | `/api/recruiters/jobs` | Recruiter | List own job postings with applicant counts |

### Jobs (`/api/jobs`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/jobs/stats/public` | Public | Live landing page stats |
| `GET` | `/api/jobs/meta` | Public | Categories, job types & active locations |
| `GET` | `/api/jobs` | Public (opt. Auth) | Search, filter, sort & paginate open jobs |
| `GET` | `/api/jobs/:id` | Public (opt. Auth) | Detailed job view (includes `hasApplied` for students) |
| `POST` | `/api/jobs` | Recruiter | Create new job/internship listing |
| `PUT` | `/api/jobs/:id` | Owner Recruiter / Admin | Edit listing |
| `DELETE` | `/api/jobs/:id` | Owner Recruiter / Admin | Delete listing & associated applications |

### Applications (`/api/applications`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/applications` | Student | Submit application (forces initial status `Applied`) |
| `GET` | `/api/applications/my-applications` | Student | List student's applications with optional status filter |
| `GET` | `/api/applications/recruiter` | Recruiter | List applicants across all recruiter's jobs |
| `GET` | `/api/applications/job/:jobId` | Owner Recruiter / Admin | List applicants for a specific job |
| `PATCH` | `/api/applications/:id/status` | Owner Recruiter / Admin | Update status (`Applied`, `Under Review`, `Selected`, `Rejected`) |
| `GET` | `/api/applications/:id/resume` | Student Owner / Job Recruiter / Admin | Authenticated resume PDF preview |

### Admin (`/api/admin`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/stats` | Admin | Platform metrics & recent activity |
| `GET` | `/api/admin/users` | Admin | List/search/filter all users |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Activate or deactivate a user account |
| `DELETE` | `/api/admin/users/:id` | Admin | Delete user and cascade-delete associated records |
| `GET` | `/api/admin/jobs` | Admin | Moderate all job listings |
| `GET` | `/api/admin/applications` | Admin | Monitor all applications |

---

## Testing

Run the automated end-to-end API & security test suite from `backend/`:

```bash
cd backend
npm test
```

The suite verifies:
- Student & recruiter registration + bcrypt hashing (no plain-text or leaked passwords)
- Rejection of public `admin` role registration
- Duplicate email prevention (`409`) and invalid password rejection (`401`)
- Missing/invalid JWT rejection (`401`)
- PDF resume validation including spoofed magic-byte rejection (`400`)
- RBAC & resource ownership enforcement (`403`)
- Job CRUD, search, filtering, and pagination
- Duplicate application prevention (`409`) & forced initial `Applied` status
- Student blocked from modifying own application status (`403`)
- Recruiter status updates & Admin stats/management endpoints
- Static serving of all frontend HTML pages

---

## Screenshots

Place application screenshots inside the `screenshots/` directory:
- `screenshots/landing.png` – Landing page & live platform stats
- `screenshots/jobs.png` – Job discovery & multi-filter search
- `screenshots/student-dashboard.png` – Student overview & application tracker
- `screenshots/recruiter-dashboard.png` – Recruiter listing & applicant review
- `screenshots/admin-dashboard.png` – Admin analytics & moderation console

---

## Security Highlights
- Password hashing using **bcryptjs** (12 salt rounds), excluded from Mongoose queries and JSON responses.
- **JWT** verification with issuer/audience checks and expiration handling.
- Strict **Role-Based Access Control (RBAC)** and record ownership verification.
- **Helmet** security headers with Content Security Policy.
- **Rate limiting** on all `/api` routes and stricter limits on `/api/auth`.
- **NoSQL injection & prototype pollution** request key sanitization.
- **Multer** PDF upload restriction (extension + MIME + 5 MB cap + `%PDF-` header signature check) + authenticated streaming download with `X-Content-Type-Options: nosniff`.
- **HTML escaping** (`escapeHtml`) across all dynamic frontend rendering to mitigate XSS.

---

## Future Enhancements
- Email notifications (Nodemailer / SendGrid) on application submission and status updates.
- Cloud object storage (AWS S3 / Cloudinary) for resume PDFs in production.
- Saved/bookmarked jobs and personalized skill-match scoring.
- Interview scheduling calendar integration between recruiters and students.
- Password reset flow via time-limited signed email tokens.
