const fs = require('fs');
const path = require('path');
const { connectDB, disconnectDB } = require('../config/db');
const env = require('../config/env');
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');

const createSamplePdf = (filename) => {
  const target = path.join(env.uploadsDir, filename);
  if (fs.existsSync(target)) return target;

  const pdfContent = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 68 >> stream
BT /F1 16 Tf 72 720 Td (CareerConnect Sample Resume - Demo Candidate) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000359 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
429
%%EOF
`;
  fs.mkdirSync(env.uploadsDir, { recursive: true });
  fs.writeFileSync(target, pdfContent);
  return target;
};

const daysFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

const seed = async () => {
  await connectDB();
  console.log('Seeding CareerConnect database...');

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@careerconnect.io').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMeAdmin!2026';
  const adminName = process.env.SEED_ADMIN_NAME || 'CareerConnect Admin';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      profile: {
        designation: 'Platform Administrator',
        location: 'Bengaluru, India',
        bio: 'Managing CareerConnect platform operations, verification, and safety.',
      },
    });
    console.log(`Created admin: ${adminEmail}`);
  }

  let recruiter1 = await User.findOne({ email: 'priya@novatech.example.com' });
  if (!recruiter1) {
    recruiter1 = await User.create({
      name: 'Priya Sharma',
      email: 'priya@novatech.example.com',
      password: 'Password123',
      role: 'recruiter',
      profile: {
        designation: 'Senior Technical Recruiter',
        phone: '+91 9876543210',
        location: 'Bengaluru, India',
        companyName: 'NovaTech Systems',
        companyWebsite: 'https://novatech.example.com',
        companySize: '500-1000 employees',
        companyIndustry: 'Cloud Software & Enterprise SaaS',
        companyLocation: 'Bengaluru, India',
        companyDescription:
          'NovaTech Systems builds developer infrastructure and scalable cloud analytics tools used by engineering teams worldwide.',
      },
    });
  }

  let recruiter2 = await User.findOne({ email: 'arjun@pixelcraft.example.com' });
  if (!recruiter2) {
    recruiter2 = await User.create({
      name: 'Arjun Mehta',
      email: 'arjun@pixelcraft.example.com',
      password: 'Password123',
      role: 'recruiter',
      profile: {
        designation: 'Head of Talent',
        phone: '+91 9811122233',
        location: 'Mumbai, India',
        companyName: 'PixelCraft Labs',
        companyWebsite: 'https://pixelcraft.example.com',
        companySize: '100-250 employees',
        companyIndustry: 'Digital Product & AI Design',
        companyLocation: 'Mumbai, India',
        companyDescription:
          'PixelCraft Labs designs and ships modern fintech, commerce, and AI-first mobile and web experiences.',
      },
    });
  }

  const sampleResumeFilename = 'resume-seed-demo-student.pdf';
  createSamplePdf(sampleResumeFilename);

  let student = await User.findOne({ email: 'ananya@student.example.com' });
  if (!student) {
    student = await User.create({
      name: 'Ananya Verma',
      email: 'ananya@student.example.com',
      password: 'Password123',
      role: 'student',
      profile: {
        headline: 'Final-Year B.Tech CSE Student | Full-Stack Developer',
        phone: '+91 9123456789',
        location: 'Noida, India',
        bio: 'Passionate about building accessible, scalable web applications with Node.js, Express, MongoDB, and clean frontend architecture.',
        github: 'https://github.com/ananya-demo',
        linkedin: 'https://linkedin.com/in/ananya-demo',
        experience: [
          {
            title: 'Web Development Intern',
            company: 'CodeSpark Studio',
            location: 'Remote',
            startDate: 'May 2026',
            endDate: 'Aug 2026',
            current: false,
            description:
              'Built responsive dashboards, integrated REST APIs, and improved frontend load performance by 28%.',
          },
        ],
      },
      skills: ['JavaScript', 'Node.js', 'Express.js', 'MongoDB', 'HTML5', 'CSS3', 'Git', 'REST APIs'],
      education: [
        {
          institution: 'ABES Engineering College',
          degree: 'B.Tech',
          fieldOfStudy: 'Computer Science & Engineering',
          startYear: '2023',
          endYear: '2027',
          grade: '8.7 CGPA',
          description: 'Core coursework in Data Structures, DBMS, Operating Systems, and Computer Networks.',
        },
      ],
      resume: {
        filename: sampleResumeFilename,
        originalName: 'Ananya_Verma_Resume.pdf',
        mimeType: 'application/pdf',
        size: fs.statSync(path.join(env.uploadsDir, sampleResumeFilename)).size,
        uploadedAt: new Date(),
      },
    });
  }

  const jobTemplates = [
    {
      title: 'Software Engineering Intern',
      company: 'NovaTech Systems',
      description:
        'Join our core platform team to design, build, and test RESTful APIs using Node.js and MongoDB. You will collaborate with senior engineers in weekly code reviews, ship production features, and gain hands-on experience with cloud deployments and automated testing.',
      category: 'Software Engineering',
      location: 'Bengaluru, India',
      jobType: 'Internship',
      skills: ['Node.js', 'JavaScript', 'MongoDB', 'REST APIs', 'Git'],
      salary: 'INR 35,000 / month',
      experience: 'Fresher / Final Year Student',
      deadline: daysFromNow(30),
      recruiterId: recruiter1._id,
    },
    {
      title: 'Junior Full-Stack Developer',
      company: 'NovaTech Systems',
      description:
        'We are looking for a motivated full-stack engineer to maintain and enhance our customer analytics portal. Responsibilities include implementing responsive HTML/CSS/JS interfaces, writing secure Express APIs, optimizing Mongoose queries, and monitoring production performance.',
      category: 'Web Development',
      location: 'Hyderabad, India',
      jobType: 'Full-time',
      skills: ['HTML5', 'CSS3', 'JavaScript', 'Express.js', 'MongoDB'],
      salary: 'INR 8 - 12 LPA',
      experience: '0 - 2 years',
      deadline: daysFromNow(45),
      recruiterId: recruiter1._id,
    },
    {
      title: 'Cloud & DevOps Trainee',
      company: 'NovaTech Systems',
      description:
        'Help automate build pipelines, containerize microservices, and support observability dashboards across AWS and Linux environments. Strong fundamentals in networking, shell scripting, and CI/CD workflows are preferred.',
      category: 'Cloud & DevOps',
      location: 'Remote',
      jobType: 'Remote',
      skills: ['Linux', 'Docker', 'GitHub Actions', 'AWS', 'CI/CD'],
      salary: 'INR 6 - 9 LPA',
      experience: '0 - 1 year',
      deadline: daysFromNow(25),
      recruiterId: recruiter1._id,
    },
    {
      title: 'UI/UX Design Intern',
      company: 'PixelCraft Labs',
      description:
        'Work closely with product managers and frontend engineers to craft clean, intuitive interfaces for web and mobile applications. You will produce wireframes, interactive prototypes, and accessible component specifications.',
      category: 'Design & UI/UX',
      location: 'Mumbai, India',
      jobType: 'Internship',
      skills: ['Figma', 'Wireframing', 'Design Systems', 'Prototyping', 'CSS3'],
      salary: 'INR 25,000 / month',
      experience: 'Students / Portfolio required',
      deadline: daysFromNow(20),
      recruiterId: recruiter2._id,
    },
    {
      title: 'Data Science & Analytics Intern',
      company: 'PixelCraft Labs',
      description:
        'Analyze user funnel metrics, build predictive churn models, and present actionable product insights to leadership. Ideal for candidates comfortable with Python, SQL, statistical testing, and data visualization.',
      category: 'Data Science',
      location: 'Pune, India',
      jobType: 'Internship',
      skills: ['Python', 'SQL', 'Pandas', 'Statistics', 'Data Visualization'],
      salary: 'INR 30,000 / month',
      experience: 'Fresher / Pre-final or Final Year',
      deadline: daysFromNow(35),
      recruiterId: recruiter2._id,
    },
    {
      title: 'Frontend Engineer (Vanilla JS & Performance)',
      company: 'PixelCraft Labs',
      description:
        'Build blazing-fast, accessible web experiences using semantic HTML5, modern CSS3, and modular Vanilla JavaScript. Focus on responsiveness, web vitals, security best practices, and seamless API integrations.',
      category: 'Web Development',
      location: 'Remote',
      jobType: 'Full-time',
      skills: ['HTML5', 'CSS3', 'JavaScript', 'Accessibility', 'Fetch API'],
      salary: 'INR 9 - 14 LPA',
      experience: '1 - 3 years',
      deadline: daysFromNow(40),
      recruiterId: recruiter2._id,
    },
    {
      title: 'AI & Machine Learning Engineer',
      company: 'NovaTech Systems',
      description:
        'Prototype and deploy NLP and recommendation pipelines to help students match with relevant opportunities faster. You will evaluate model quality, optimize inference latency, and collaborate with backend engineers.',
      category: 'AI & Machine Learning',
      location: 'Bengaluru, India',
      jobType: 'Full-time',
      skills: ['Python', 'PyTorch', 'NLP', 'APIs', 'Machine Learning'],
      salary: 'INR 12 - 18 LPA',
      experience: '1 - 2 years',
      deadline: daysFromNow(50),
      recruiterId: recruiter1._id,
    },
    {
      title: 'Product Management Intern',
      company: 'PixelCraft Labs',
      description:
        'Partner with design and engineering teams to define feature specs, run user interviews, track release KPIs, and prioritize roadmap milestones for our next-generation career discovery suite.',
      category: 'Product Management',
      location: 'Delhi NCR, India',
      jobType: 'Internship',
      skills: ['Product Strategy', 'SQL', 'User Research', 'Communication'],
      salary: 'INR 22,000 / month',
      experience: 'Fresher / Final Year Student',
      deadline: daysFromNow(28),
      recruiterId: recruiter2._id,
    },
  ];

  const createdJobs = [];
  for (const tpl of jobTemplates) {
    let job = await Job.findOne({ title: tpl.title, company: tpl.company });
    if (!job) {
      job = await Job.create(tpl);
    }
    createdJobs.push(job);
  }

  // Seed sample applications for demo student
  if (createdJobs.length >= 2) {
    const app1Exists = await Application.findOne({
      studentId: student._id,
      jobId: createdJobs[0]._id,
    });
    if (!app1Exists) {
      await Application.create({
        studentId: student._id,
        jobId: createdJobs[0]._id,
        resume: student.resume,
        coverLetter:
          'I am excited to apply for the Software Engineering Intern role at NovaTech Systems. My experience building RESTful Node.js and MongoDB apps aligns closely with your platform team.',
        status: 'Under Review',
        appliedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      });
    }

    const app2Exists = await Application.findOne({
      studentId: student._id,
      jobId: createdJobs[3]._id,
    });
    if (!app2Exists) {
      await Application.create({
        studentId: student._id,
        jobId: createdJobs[3]._id,
        resume: student.resume,
        coverLetter:
          'I enjoy crafting responsive, user-friendly interfaces and would love to contribute to PixelCraft Labs.',
        status: 'Applied',
        appliedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      });
    }
  }

  console.log('Seed complete!');
  console.log('Demo Accounts:');
  console.log(`  Admin:     ${adminEmail} / ${adminPassword}`);
  console.log('  Recruiter: priya@novatech.example.com / Password123');
  console.log('  Recruiter: arjun@pixelcraft.example.com / Password123');
  console.log('  Student:   ananya@student.example.com / Password123');
  await disconnectDB();
};

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
