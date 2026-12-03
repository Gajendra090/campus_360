# Campus360 Infrastructure & Hosting Cost Analysis
**Shree Devi Institute of Technology (SDIT), Mangalore**
**Currency:** Indian Rupees (INR - ₹)

---

## 1. Hosting Architecture Options

### Option 1: Cloud VPS (Virtual Private Server) — Recommended for Production
- **Providers:** DigitalOcean Droplet, AWS Lightsail, Hetzner Cloud, Linode.
- **Architecture:** Single Ubuntu 22.04 LTS instance running Nginx reverse proxy, PM2 Node.js cluster, and serving static Vite frontend assets.
- **Database:** MongoDB Atlas Managed Cloud.
- **Pros:** Full root access, predictable fixed billing in INR, zero cold-start latency, customizable firewall & SSL, handles thousands of concurrent college users.

### Option 2: PaaS (Platform-as-a-Service) — Recommended for Quick Prototypes
- **Providers:** Render, Railway, Fly.io.
- **Architecture:** Managed Node runtime with automated Git deployment; client hosted on Vercel or Netlify.
- **Pros:** Zero server maintenance, automated builds.
- **Cons:** Cold starts on free/low tiers, higher cost at scale, bandwidth overage fees.

### Option 3: College Campus On-Premises Server — Institutional Zero-Cloud Cost
- **Architecture:** Existing physical server in the SDIT Computer Science Department server room connected to campus LAN/WAN.
- **Pros:** Zero monthly cloud hosting fees, ultra-low latency on campus Wi-Fi.
- **Cons:** Requires static IP from ISP, physical power backup (UPS/generator), and port forwarding maintenance by SDIT IT staff.

---

## 2. Infrastructure Cost Breakdown (Monthly in INR)

### Tier A: Capstone Project / Demonstration Setup (Minimal Budget)
Ideal for project presentations, viva examinations, and initial evaluation:

| Component | Provider / Plan | Monthly Cost (INR) |
| :--- | :--- | :--- |
| **Compute & Backend** | AWS Lightsail (1 vCPU, 1 GB RAM, 40 GB SSD) | ₹300 – ₹380 / mo |
| **Frontend CDN** | Vercel / Netlify / Nginx on VPS | ₹0 (Free Tier) |
| **Database** | MongoDB Atlas M0 (512 MB Storage, Shared CPU) | ₹0 (Free Tier) |
| **SSL / TLS Certificate** | Let's Encrypt (Certbot Automated) | ₹0 (Free) |
| **Domain Name** | Existing `sdit.ac.in` subdomain or `.in` domain | ₹70 / mo (₹800/yr) |
| **Total Estimated Cost** | | **₹370 – ₹450 / month** |

---

### Tier B: Institutional Production Setup (Live College Campus Deployment)
Recommended for real-world deployment serving 2,500+ SDIT students and 150+ faculty members:

| Component | Specification | Monthly Cost (INR) |
| :--- | :--- | :--- |
| **Application Server** | DigitalOcean / AWS Lightsail (2 vCPU, 4 GB RAM, 80 GB SSD) | ₹1,200 – ₹1,600 / mo |
| **Managed Database** | MongoDB Atlas M2/M5 Shared or M0 Cluster | ₹0 – ₹800 / mo |
| **Object / File Storage** | Cloudflare R2 / AWS S3 (50 GB storage + egress for resumes & materials) | ₹80 – ₹150 / mo |
| **SSL & Security** | Let's Encrypt Wildcard SSL + Cloudflare Free CDN & DDoS Shield | ₹0 (Free) |
| **Domain Routing** | Subdomain (`campus360.sdit.ac.in`) managed under SDIT DNS | ₹0 (Institutional) |
| **Offsite Backups** | Encrypted S3 bucket for nightly `mongodump` snapshots | ₹50 / mo |
| **Total Estimated Cost** | | **₹1,330 – ₹2,600 / month** |

---

## 3. Free-Tier Limitations & Realities

For colleges considering hosting entirely on free tiers, the following constraints must be noted:

1. **PaaS Sleep / Cold Starts:** Free instances on Render spin down after 15 minutes of inactivity. When a student visits the portal, the initial page load can take 45–60 seconds to spin up.
2. **MongoDB Atlas M0 Limits:**
   - 512 MB total data storage.
   - Shared RAM and burstable CPU.
   - Connection ceiling of 500 concurrent sockets.
   - *Feasibility:* Atlas M0 easily holds millions of text records for a typical 4-year college batch, but binary PDF uploads must be stored on local disk or S3, never directly in MongoDB.
3. **No VPC Peering on Free Tiers:** Network access must use IP allowlisting rather than private cloud interconnects.

---

## 4. Final Recommendation for Shree Devi Institute of Technology

- **For Final Project Viva & Evaluation:** 
  The project is 100% cloud-ready. You can deploy to a **₹350/mo AWS Lightsail** instance (or Render + Atlas M0) with zero functional limitations.
- **For Permanent SDIT Campus Rollout:** 
  Deploy on an **Ubuntu 22.04 LTS VPS with 2 vCPU and 4 GB RAM** (approx. ₹1,400/month) paired with MongoDB Atlas and Nginx. This configuration easily supports semester registration peaks, simultaneous attendance marking, and campus-wide placement drives.
