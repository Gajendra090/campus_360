# Campus360 Production Security & Host Hardening Guide
**Shree Devi Institute of Technology (SDIT), Mangalore**
**Domain:** `campus360.sdit.ac.in`

---

## 1. Network Ports & Firewall Rules (UFW / AWS Security Groups)

The production server hosting Campus360 must enforce strict network perimeter security using `ufw` (Uncomplicated Firewall) or cloud security groups.

| Port | Protocol | Source | Purpose | Rule |
| :--- | :--- | :--- | :--- | :--- |
| **80** | TCP | `0.0.0.0/0` (Public) | HTTP challenge & HTTPS redirect | **ALLOW** |
| **443** | TCP | `0.0.0.0/0` (Public) | Secure HTTPS production web traffic | **ALLOW** |
| **22** | TCP | Authorized SDIT Admin IPs | Administrative SSH access | **RESTRICTED** |
| **5000** | TCP | `127.0.0.1` (Internal Only) | Node.js Express backend API | **BLOCK FROM WAN** |
| **27017** | TCP | N/A | MongoDB Atlas Cluster connection | **OUTBOUND ONLY** |

### UFW Configuration Commands (Ubuntu / Debian Linux)
```bash
# Reset UFW to secure baseline
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Allow standard web traffic
sudo ufw allow 80/tcp comment 'HTTP (Let's Encrypt / Redirect)'
sudo ufw allow 443/tcp comment 'HTTPS (Campus360 Web Portal)'

# Allow SSH only from trusted administrative IP range (e.g. SDIT Campus IT subnet)
sudo ufw allow from 103.xxx.xxx.xxx to any port 22 proto tcp comment 'SDIT IT Admin SSH'

# Enable firewall
sudo ufw enable
sudo ufw status verbose
```

---

## 2. Server Host Hardening (SSH & OS)

### A. SSH Key-Based Authentication
1. Disable root login: In `/etc/ssh/sshd_config`, configure:
   ```ini
   PermitRootLogin no
   PasswordAuthentication no
   PubkeyAuthentication yes
   MaxAuthTries 3
   ClientAliveInterval 300
   ClientAliveCountMax 2
   ```
2. Restart SSH daemon: `sudo systemctl restart sshd`.

### B. Fail2ban Intrusion Prevention
Install and configure `fail2ban` to automatically ban IP addresses demonstrating abusive behavior (excessive SSH authentication failures or API probing).
```bash
sudo apt install fail2ban -y
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

---

## 3. Production Secrets Management & Environment Separation

### A. Strict Storage Isolation
- In production, backend environment secrets must **never** be stored in git repositories or world-readable files.
- Store production secrets in `/etc/campus360/.env` with permissions locked to the application runtime user:
  ```bash
  sudo chown -R campus360:campus360 /etc/campus360
  sudo chmod 600 /etc/campus360/.env
  ```

### B. Production Environment Variables Checklist
```ini
# Production Runtime Environment
NODE_ENV=production
PORT=5000

# High-entropy JWT Signing Key (64-byte hex: generated via openssl rand -hex 64)
JWT_SECRET=<generated_high_entropy_secret_at_least_64_chars>

# MongoDB Atlas Production Connection String
MONGODB_URI=mongodb+srv://<app_user>:<app_password>@<cluster-url>.mongodb.net/campus360?retryWrites=true&w=majority

# Approved Frontend Client Origin for CORS
CLIENT_ORIGIN=https://campus360.sdit.ac.in
```

### C. Client Build Independence
- The React client build is purely static (`/var/www/campus360/client/dist`).
- It communicates with the backend via relative `/api` paths through the Nginx reverse proxy.
- **Zero secrets, database credentials, or JWT signing keys exist in the frontend bundle.**

---

## 4. SSL/TLS Certificate Provisioning (Let's Encrypt / Certbot)

```bash
# Install Certbot and Nginx plugin
sudo apt install certbot python3-certbot-nginx -y

# Obtain SSL Certificate for SDIT domain
sudo certbot --nginx -d campus360.sdit.ac.in -d www.campus360.sdit.ac.in

# Verify automated renewal cron/timer
sudo systemctl status certbot.timer
sudo certbot renew --dry-run
```
