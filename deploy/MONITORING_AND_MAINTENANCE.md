# Campus360 Operational Monitoring, Maintenance & Logging Guide
**Shree Devi Institute of Technology (SDIT), Mangalore**
**Domain:** `campus360.sdit.ac.in`

---

## 1. Application Health Checks & Endpoints

Campus360 exposes a lightweight, authenticated-exempt health monitoring endpoint:
- **URL:** `https://campus360.sdit.ac.in/api/health`
- **Method:** `GET`
- **Expected Status:** `200 OK`
- **Payload Schema:**
  ```json
  {
    "status": "online",
    "message": "Welcome to Campus360 API (SDIT Mangalore)",
    "timestamp": "2026-11-06T18:49:00.000Z",
    "environment": "production"
  }
  ```

---

## 2. Process Monitoring & Log Rotation (PM2)

### A. Real-Time Process Dashboard
To monitor real-time CPU, RAM, event loop latency, and active clusters:
```bash
pm2 monit
```

### B. Automated Log Rotation
Configure `pm2-logrotate` to prevent application and error logs from exhausting server disk space:
```bash
# Install the rotation plugin
pm2 install pm2-logrotate

# Configure rotation thresholds
pm2 set pm2-logrotate:max_size 10M       # Rotate logs when file exceeds 10 MB
pm2 set pm2-logrotate:retain 14          # Keep 14 rotated archives
pm2 set pm2-logrotate:compress true      # Compress rotated logs with gzip
pm2 set pm2-logrotate:dateFormat YYYY-MM-DD_HH-mm-ss
```

### C. Live Log Streaming
```bash
# Stream all processes
pm2 logs

# Stream backend API errors only
pm2 logs campus360-api --err --lines 50
```

---

## 3. Server Resource Monitoring

### A. Key System Metrics to Monitor
1. **Memory Utilization:** Should not exceed 85% sustained. PM2 workers auto-restart at 500MB.
2. **CPU Load Average:** Should remain below the number of available physical cores.
3. **Disk Space (`/` and `/var/www`):** Uploaded student files and logs should be tracked; trigger alert if disk usage exceeds 80%.

### B. Quick Health Diagnostics Commands
```bash
# Check memory allocation
free -h

# Check storage capacity
df -h /

# Check top consuming processes
htop
```

---

## 4. Database Performance & Atlas Monitoring

1. **Connection Pool:** Campus360 uses Mongoose connection pooling (maxPoolSize: 10). Atlas metrics dashboard tracks concurrent sockets.
2. **Slow Query Profiling:** In Atlas Console -> **Profiler**, review any queries exceeding 100ms. All primary collections (`users`, `events`, `drives`, `attendances`) have dedicated compound indexes.
3. **Alert Configuration:** In Atlas Console -> **Alerts**, configure notifications for:
   - Connections > 80% of cluster limit.
   - Storage utilization > 75%.
   - Primary replica failover events.

---

## 5. Uptime Monitoring & Incident Notification

For continuous 24/7 uptime monitoring of the SDIT portal, configure an external probe pinging `https://campus360.sdit.ac.in/api/health` every 60 seconds.

### Recommended Providers:
- **Uptime Kuma (Self-Hosted):** Open-source, free, monitors HTTP/HTTPS, TLS expiry, and sends immediate alerts via Telegram/Discord/Email.
- **Better Stack (Cloud Hosted):** Free tier includes 10 monitors, 3-minute checks, and email/SMS alerts.

---

## 6. Security Patching & Maintenance Routine

| Frequency | Action | Command / Procedure |
| :--- | :--- | :--- |
| **Weekly** | OS Security Patches | `sudo apt update && sudo apt upgrade -y` |
| **Weekly** | Dependency Vulnerability Scan | `cd /var/www/campus360/server && npm audit` |
| **Monthly** | SSL Certificate Dry Run | `sudo certbot renew --dry-run` |
| **Monthly** | Database Backup Restoration Test | Test `mongorestore` onto a local scratch database to verify backup integrity |
| **Quarterly** | JWT Secret Rotation | Generate new secret via `openssl rand -hex 64`, update `.env`, and trigger zero-downtime rolling reload via `pm2 reload ecosystem.config.js` |
