# Campus360 Production Deployment Runbook
**Shree Devi Institute of Technology (SDIT), Mangalore**
**Domain:** `campus360.sdit.ac.in` | **Target OS:** Ubuntu 22.04 / 24.04 LTS

---

## 1. Prerequisites & Target Architecture

- **Operating System:** Ubuntu 22.04 LTS or 24.04 LTS (64-bit x86_64)
- **Minimum Specs:** 2 vCPU, 2 GB RAM, 25 GB SSD (Recommended: 2 vCPU, 4 GB RAM)
- **Database:** MongoDB Atlas Production Cluster (M0 Free Tier or M10 Dedicated)
- **Domain:** `campus360.sdit.ac.in` with DNS A-record pointing to the production server public IP
- **Software Stack:** Node.js v20.x or v22.x LTS, PM2 Process Manager, Nginx Reverse Proxy, Certbot SSL

---

## 2. Server Provisioning & OS Baseline Hardening

### Step 2.1: Update System Packages & Install Core Tools
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl wget git build-essential ufw fail2ban certbot python3-certbot-nginx
```

### Step 2.2: Install Node.js LTS (v20.x or v22.x)
```bash
# Setup NodeSource repository for Node.js 22.x LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Verify Node and npm installations
node -v   # Expected: v22.x.x
npm -v    # Expected: v10.x.x

# Install PM2 Process Manager globally
sudo npm install -g pm2
```

### Step 2.3: Configure UFW Firewall
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 80/tcp comment 'HTTP traffic & Certbot ACME'
sudo ufw allow 443/tcp comment 'Secure HTTPS web portal'

# Restrict SSH (Port 22) to authorized administrative subnet / static IP
sudo ufw allow from 103.xxx.xxx.xxx to any port 22 proto tcp comment 'SDIT IT Admin SSH'
# (Or if dynamic IP, allow standard SSH during setup: sudo ufw allow 22/tcp)

sudo ufw enable
sudo ufw status verbose
```

---

## 3. Dedicated Service Account & Codebase Setup

### Step 3.1: Create Dedicated Service User
```bash
sudo useradd -m -s /bin/bash campus360
sudo usermod -aG sudo campus360
```

### Step 3.2: Clone Repository
```bash
sudo mkdir -p /var/www/campus360
sudo chown -R campus360:campus360 /var/www/campus360

# Switch to service user
sudo -u campus360 -i
cd /var/www/campus360

# Clone codebase
git clone https://github.com/sdit-mangalore/campus360.git .

# Strip development-only demo tooling, legacy seeders, and test suites from release runtime
rm -rf tools server/scripts server/tests server/scratch server/backups server/uploads_demo
rm -f server/test_*.js server/utils/seed*.js
```

### Step 3.3: Install Backend Production Dependencies
```bash
cd /var/www/campus360/server
# Omit development dependencies (nodemon, test runners)
npm ci --omit=dev
```

### Step 3.4: Configure Persistent Upload Directories
```bash
cd /var/www/campus360/server
mkdir -p uploads/materials uploads/assignments uploads/submissions uploads/notices uploads/resumes logs

# Set strict directory permissions
chmod -R 750 uploads logs
```

---

## 4. Environment Variables & Secret Configuration

### Step 4.1: Create Secure Production Environment File
Store production secrets in `/etc/campus360/.env` or `/var/www/campus360/server/.env` with locked read permissions (`chmod 600`):

```bash
sudo mkdir -p /etc/campus360
sudo nano /var/www/campus360/server/.env
```

Populate the following production parameters:
```ini
# ==============================================================================
# Campus360 Production Environment Variables
# Shree Devi Institute of Technology (SDIT), Mangalore
# ==============================================================================
NODE_ENV=production
PORT=5000

# High-entropy JWT Signing Key (Generate on server via: openssl rand -hex 64)
# NEVER display or commit the actual secret. Treat any displayed key as compromised.
JWT_SECRET=<GENERATE_HIGH_ENTROPY_64_BYTE_HEX_SECRET_ON_SERVER_VIA_OPENSSL>

# MongoDB Atlas Production URI (Using dedicated least-privilege user)
MONGODB_URI=mongodb+srv://campus360_app_user:<SECURE_PASSWORD>@<cluster-url>.mongodb.net/campus360?retryWrites=true&w=majority

# Whitelisted Frontend Client Origin for CORS
CLIENT_ORIGIN=https://campus360.sdit.ac.in
CLIENT_URL=https://campus360.sdit.ac.in

# Ensure demo-only variables (CAMPUS360_DB_MODE, DEMO_SEED_PASSWORD) remain UNSET
```

### Step 4.2: Lock File Permissions
```bash
chmod 600 /var/www/campus360/server/.env
chown campus360:campus360 /var/www/campus360/server/.env
```

---

## 5. Frontend Production Build

### Step 5.1: Build Optimized Static Distribution
```bash
cd /var/www/campus360/client

# Create client environment file
cat <<EOF > .env
VITE_API_BASE_URL=
VITE_APP_TITLE=Campus360 - Shree Devi Institute of Technology
EOF

# Install dependencies and compile production chunks
npm ci
npm run build
```

Verify that `/var/www/campus360/client/dist` contains `index.html` and the `assets/` directory.

---

## 6. PM2 Process Manager Configuration

### Step 6.1: Start Backend Cluster via Ecosystem File
```bash
cd /var/www/campus360

# Start application in production mode
pm2 start ecosystem.config.js --env production

# Check cluster status
pm2 status
pm2 logs campus360-api --lines 20
```

### Step 6.2: Configure Automatic Boot Persistence
```bash
# Generate PM2 systemd startup hook
pm2 startup systemd -u campus360 --hp /home/campus360

# Copy and execute the generated sudo command output, then save active state:
pm2 save
```

---

## 7. Nginx Reverse Proxy & SSL Setup

### Step 7.1: Configure Nginx Virtual Host
```bash
# Link the project's production Nginx configuration
sudo cp /var/www/campus360/deploy/nginx/campus360.conf /etc/nginx/sites-available/campus360.conf
sudo ln -s /etc/nginx/sites-available/campus360.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Test Nginx syntax configuration
sudo nginx -t
sudo systemctl reload nginx
```

### Step 7.2: Obtain Automated SSL/TLS Certificates via Certbot
```bash
sudo certbot --nginx -d campus360.sdit.ac.in -d www.campus360.sdit.ac.in --non-interactive --agree-tos -m itadmin@sdit.ac.in

# Verify automatic certificate renewal timer
sudo systemctl status certbot.timer
```

---

## 8. Verification & Post-Deployment Smoke Test

Execute the following automated smoke tests from the server terminal:

```bash
# 1. Health check verification
curl -I https://campus360.sdit.ac.in/api/health

# 2. Check Security Headers
curl -s -I https://campus360.sdit.ac.in/api/health | grep -E "x-frame-options|x-content-type-options|strict-transport-security"

# 3. SPA Route fallback check
curl -s -I https://campus360.sdit.ac.in/login | grep "HTTP/2 200"

# 4. Verify initial setup status endpoint (zero demo/seed endpoints exist)
curl -s https://campus360.sdit.ac.in/api/auth/setup-status
```

---

## 9. Rollback & Emergency Recovery Procedures

In the event of an unexpected release failure, perform the following rollback procedure:

```bash
# 1. Revert to previous Git release tag
cd /var/www/campus360
git checkout tags/v1.0.0-stable

# 2. Re-install exact dependencies & rebuild client
cd client && npm ci && npm run build
cd ../server && npm ci --omit=dev

# 3. Perform zero-downtime rolling reload via PM2
cd /var/www/campus360
pm2 reload ecosystem.config.js --env production

# 4. Verify system recovery
curl -I http://localhost:5000/api/health
```
