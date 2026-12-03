# Campus360 — Integrated College Management System
> **Enterprise Academic Administration & Campus Operations Platform**  
> Tailored for **Shree Devi Institute of Technology (SDIT), Kenjar, Mangalore**

[![MERN Stack](https://img.shields.io/badge/Stack-MERN-blue.svg)](https://react.dev)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B%20%7C%20v20%2B-green.svg)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-v5.3-black.svg)](https://expressjs.com)
[![React](https://img.shields.io/badge/React-v19.0-61dafb.svg)](https://react.dev)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v4.0-38bdf8.svg)](https://tailwindcss.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20Ready-brightgreen.svg)](https://www.mongodb.com)
[![License: Proprietary](https://img.shields.io/badge/License-SDIT%20Institutional-red.svg)](#license)

---

## 📌 Executive Summary

**Campus360** is a centralized, role-based, modular campus enterprise web platform developed for Shree Devi Institute of Technology (SDIT), Mangalore. It replaces fragmented departmental spreadsheets, paper sign-in registers, manual grading logs, and disconnected notices with a single unified, secure, real-time digital operational hub.

### Key Pillars
- **Strict Role-Based Access Control (RBAC):** Five distinct persona portals (**Admin**, **HOD**, **Faculty**, **Placement Officer**, and **Student**) with verified route and API guards.
- **Academic Automation:** Timetable scheduling with clash detection, 75% attendance threshold tracking with automated medical condonation and shortage alerts, and VTU-compliant Internal Assessment (IA) calculations with Form-A grade sheet exports.
- **Campus Operations & Engagements:** Multi-category broadcast notices with priority filters, event management with dynamic QR check-in badges, and secure learning material / assignment pipelines.
- **Enterprise Placements:** End-to-end recruitment drives, eligibility filtering (minimum CGPA & active backlogs), multi-round interview tracking, student application lifecycle, and analytics dashboards.
- **Production Hardened:** Express v5 with Helmet headers, NoSQL query sanitization, IP rate limiters, strict CORS whitelisting, PM2 cluster orchestration, and Nginx reverse proxy configuration.

---

## 🏗️ System Architecture & Technology Stack

```mermaid
graph TD
    Client[React 19 + Tailwind v4 SPA\nLucide Icons | Vite Client]
    Nginx[Nginx Reverse Proxy & SSL Termination\nRate Limiting | Gzip | Static Assets]
    PM2[PM2 Cluster Process Manager]
    Backend[Express v5 REST API\nHelmet | CORS | Mongo-Sanitize | JWT Auth]
    Mongo[(MongoDB Database\nMongoose v9.x Schemas & Indexes)]
    Storage[(Secure Local Upload Vault\nResumes | Submissions | Materials)]

    Client -->|HTTPS:443| Nginx
    Nginx -->|Proxy HTTP:5000| PM2
    PM2 --> Backend
    Backend --> Mongo
    Backend --> Storage
```

### Technology Matrix

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Frontend SPA** | React 19, Vite v8, Tailwind CSS v4, Lucide React, React Router v7, Axios, Context API |
| **Backend API** | Node.js (v18/v20 LTS), Express v5.3.0, Mongoose v9.2.1, JsonWebToken, Bcrypt.js |
| **Security & Middleware** | Helmet, Express-Rate-Limit, Express-Mongo-Sanitize, CORS, Multer (Secure File Filter) |
| **Reporting & Export** | PDFKit / Custom Canvas Form-A Generators, Native UTF-8 RFC 4180 CSV Engine |
| **Process & Deployment** | PM2 Process Manager, Nginx Reverse Proxy, Ubuntu / Windows Server compatible |

---

## 📦 Core Modules Breakdown

### Module 1: System Foundation, Core UI & Authentication
- Secure JWT-based authentication with high-entropy stateless tokens.
- Five distinct dashboard shells tailored to user roles with responsive collapsible sidebars.
- Dark/Light institutional branding theme honoring SDIT color guidelines.

### Module 2: User, Role & Department Management
- Granular administrative control over all 5 user tiers.
- Department setup across engineering streams (CSE, ISE, AIML, ECE, ME, Civil, etc.).
- Secure password resets, role elevation, and account status toggles.

### Module 3: Course & Timetable Scheduling
- Course catalog management (Course Code, VTU Scheme, Theory/Lab Credits).
- Interactive weekly timetable builder with **automatic clash detection** preventing instructor or classroom double-booking.

### Module 4: Student Attendance System
- Period-wise and subject-wise daily attendance marking.
- VTU 75% mandatory attendance threshold enforcement.
- Automated calculation of attendance shortages and medical condonation adjustments.

### Module 5: VTU Internal Assessment (IA) Marks & Results
- Internal Assessment entry for IA-1, IA-2, IA-3, and assignments.
- Automated calculation of best/average marks per VTU scheme rules.
- **Form-A Grade Sheet Generator:** Downloadable formal assessment sheets for university record compliance.

### Module 6: Course Materials & Assignments Workflow
- Faculty repository for syllabi, lecture slides, lab manuals, and question banks.
- Assignment publishing with deadlines, student PDF file submission tracking, and faculty grading interface.

### Module 7: Campus Notices & Announcements
- Centralized broadcast noticeboard with priority filtering (*High, Normal, Low*).
- Target audience segmentation (*All, Students Only, Faculty Only, Department-specific*).
- Expiration scheduling and pinned notices.

### Module 8: Campus Event Registration & QR Check-in
- Tech fests, cultural symposiums, seminars, and workshop management.
- Dynamic registration portal with seat limits.
- Unique **Cryptographic QR Code Generation** for instant attendee check-in via mobile scanner.

### Module 9: Placement & Career Hub
- Company recruitment drive creation (CTC, role, eligibility cut-offs like min CGPA and max backlogs).
- One-click student drive applications with automated eligibility validation.
- Multi-tier interview stage tracking (*Aptitude, Technical, HR, Final Offer*).
- Placement statistics and analytical reporting for T&P officers.

### Module 10: Production Hardening, Security & Deployment
- Automated health check endpoints (`/api/health`).
- Pre-configured Nginx reverse proxy configuration with TLS/SSL templates.
- PM2 ecosystem file (`deploy/ecosystem.config.js`) for clustered node processes.
- Comprehensive disaster recovery, backup, and restore playbooks.

---

## 👥 Role Matrix & User Personas

| Role | Primary Dashboard Privileges |
| :--- | :--- |
| **Admin** | Full system control: user provisioning, department hierarchy, global announcements, and audit logs. |
| **HOD** | Departmental oversight: branch faculty management, curriculum assignment, attendance & IA audits. |
| **Faculty** | Daily operations: timetable viewing, class attendance logging, IA marks entry, study material & assignment uploads. |
| **Placement Officer** | Corporate relations: placement drive creation, student eligibility criteria filtering, interview rounds & offer letters. |
| **Student** | Personal academic portal: attendance percentages, IA performance, assignment submissions, events, and job drive applications. |

---

## 📂 Project Repository Structure

```
campus360/
├── client/                     # Frontend Application (React 19 + Vite)
│   ├── public/                 # Static assets, branding logos, icons
│   ├── src/
│   │   ├── components/         # Reusable UI widgets (Modals, Tables, Forms, QR)
│   │   ├── context/            # React Contexts (AuthContext, ThemeContext)
│   │   ├── pages/              # Module Page Views (Admin, HOD, Faculty, Student, T&P)
│   │   ├── services/           # Axios API services and endpoints
│   │   ├── App.jsx             # Top-level Routing and Layout Guards
│   │   └── main.jsx            # React root mount
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example            # Client environment variable template
│
├── server/                     # Backend API Application (Node.js + Express v5)
│   ├── config/                 # Database connection & server constants
│   ├── controllers/            # Controller logic for all 10 modules
│   ├── middleware/             # Auth JWT, RBAC guards, rate-limiting, upload filters
│   ├── models/                 # Mongoose Data Models (User, Attendance, Marks, etc.)
│   ├── routes/                 # Express REST API routes
│   ├── uploads/                # Local document vault (git-ignored, kept via .gitkeep)
│   │   ├── assignments/
│   │   ├── materials/
│   │   ├── notices/
│   │   ├── resumes/
│   │   └── submissions/
│   ├── utils/                  # Exporters, sanitizers, seeders, QR generators
│   ├── package.json
│   ├── server.js               # API entry point & Express configuration
│   └── .env.example            # Server environment variable template
│
├── deploy/                     # Production Deployment Assets
│   ├── DEPLOYMENT_RUNBOOK.md   # Step-by-step production operations manual
│   ├── ecosystem.config.js     # PM2 cluster configuration
│   └── nginx.conf              # Nginx reverse proxy & SSL site configuration
│
├── ecosystem.config.js         # PM2 cluster process configuration
├── .gitignore                  # Root Git ignore rules (hardened against secrets/PII)
└── README.md                   # Project documentation (this file)
```

---

## 🚀 Local Development Setup

### Prerequisites
- **Node.js:** `v18.17.0` or `v20.x LTS` installed ([nodejs.org](https://nodejs.org))
- **npm:** `v9.x` or higher
- **MongoDB:** Local MongoDB Community Server running on `mongodb://127.0.0.1:27017` OR MongoDB Atlas connection string
- **Git:** Latest version installed

---

### Step 1: Clone the Repository
```bash
git clone <YOUR_REPOSITORY_URL> campus360
cd campus360
```

---

### Step 2: Configure Environment Variables

#### Backend (`server/.env`):
Copy the sample file and update your variables:
```bash
cd server
cp .env.example .env
```
Fill in the configuration details:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/campus360
JWT_SECRET=your_local_high_entropy_secret_at_least_32_chars_long
JWT_EXPIRE=7d
CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=1000
MAX_FILE_SIZE_MB=10
```

#### Frontend (`client/.env`):
```bash
cd ../client
cp .env.example .env
```
Set the API URL:
```env
VITE_API_URL=http://localhost:5000/api
```

---

### Step 3: Install Dependencies

```bash
# Install Server Dependencies
cd ../server
npm install

# Install Client Dependencies
cd ../client
npm install
```

---

### Step 4: Seed Database (Optional / Initial Setup)
To populate departments, sample courses, and demo role accounts for SDIT:
```bash
cd ../server
node utils/seed.js
```

---

### Step 5: Start the Development Servers

Open two terminal sessions:

**Terminal 1 (Backend Server):**
```bash
cd server
npm run dev
# Running on http://localhost:5000
# Health check available at: http://localhost:5000/api/health
```

**Terminal 2 (Frontend Client):**
```bash
cd client
npm run dev
# Running on http://localhost:3000
```

Access the platform at **`http://localhost:3000`** in any modern web browser.

---

## 🔒 Security & Data Protection Governance

Campus360 adheres to enterprise web security principles:

1. **Stateless JWT with Expiry:** Session tokens carry role signatures and expire after the configured duration.
2. **Strict Route & API RBAC:** Every API endpoint validates role permissions at the middleware layer before touching controller logic.
3. **NoSQL Injection Immunity:** `express-mongo-sanitize` strips all `$` and `.` operators from request payloads.
4. **Header Hardening:** `helmet` sets X-Frame-Options, Content-Security-Policy, and X-Content-Type-Options.
5. **DDoS & Brute-Force Rate Limiting:** Global rate limiters and dedicated strict login rate limiters prevent credential stuffing.
6. **Isolated Upload Vault:** Uploaded student resumes, homework submissions, and lecture notes are validated for MIME type, restricted in size, and quarantined outside publicly exposed web roots.
7. **Zero-PII Git Discipline:** Real student records, actual passwords, `.env` files, and database dumps are excluded from version control via `.gitignore`.

---

## 🧪 Verification & Automated Testing

The platform includes verification suites covering all major functional modules:

```bash
# Verify Frontend Production Build
cd client
npm run build

# Run Verification & Smoke Test Suites
cd ../server
node utils/verify_modules.js
```

### Health Verification Endpoint
The backend includes a health endpoint that returns operational metrics:
```http
GET /api/health
```
```json
{
  "status": "UP",
  "environment": "development",
  "timestamp": "2026-11-07T01:38:00.000Z",
  "database": {
    "status": "connected",
    "name": "campus360"
  },
  "uptime": "1420s"
}
```

---

## 🚢 Production Deployment Reference

For detailed staging, Nginx, PM2, and SSL configurations, refer to the [Deployment Runbook](file:///deploy/DEPLOYMENT_RUNBOOK.md).

```bash
# Production Process Management with PM2
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup
```

---

## 📄 License & Institutional Rights

© 2026 **Shree Devi Institute of Technology (SDIT), Kenjar, Mangalore, Karnataka, India**.  
All rights reserved. Proprietary institutional software. Unauthorized copying, modification, redistribution, or commercial deployment without written permission is strictly prohibited.
