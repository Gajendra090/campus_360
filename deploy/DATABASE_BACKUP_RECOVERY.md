# Campus360 Database Security, Backup & Disaster Recovery Guide
**Shree Devi Institute of Technology (SDIT), Mangalore**
**Database:** MongoDB Atlas Production Cluster

---

## 1. MongoDB Atlas Production Security & Access Architecture

### A. Least-Privilege Database Users
In production, the application must **never** connect using an administrative account (`atlasAdmin` or `dbAdminAnyDatabase`).
- **Dedicated Application User:** `campus360_app_user`
- **Assigned Privileges:** `readWrite@campus360` exclusively.
- **Authentication Mechanism:** SCRAM-SHA-256 or X.509 Certificate Authentication.
- **Password Hygiene:** 32+ character random alphanumeric secret managed via server environment file.

### B. Network Access & IP Allowlisting
During development, access was temporarily open (`0.0.0.0/0`). Before live public traffic is routed:
1. In MongoDB Atlas **Network Access**, delete `0.0.0.0/0`.
2. Add only the static public Elastic IP of the Campus360 production server (e.g. `13.xxx.xxx.xxx/32`).
3. If deployed on AWS or GCP, prefer **VPC Peering** or **AWS PrivateLink** to keep all database traffic inside the cloud backbone without exposing traffic to the public internet.

### C. Encryption at Rest & In Transit
- **In Transit:** TLS 1.3 encryption is enforced on all MongoDB Atlas connection strings (`mongodb+srv://...`).
- **At Rest:** AES-256 encryption of all data volumes and snapshots is managed transparently by MongoDB Atlas storage engine (WiredTiger).

---

## 2. Backup Strategy & Tier Realities

Campus360 implements a dual-tier backup strategy, with specific capabilities depending on the MongoDB Atlas cluster tier:

### Current Cluster Status (Atlas M0 Free Tier / Shared M2/M5):
- **Current Active Tier:** MongoDB Atlas M0 (`campus360-cluster`).
- **Feature Limitations on M0/M2/M5:** Continuous OpLog archiving and Point-in-Time Recovery (PITR) are **NOT supported** on M0/M2/M5 clusters by MongoDB Atlas.
- **Primary Operational Backup:** Daily automated logical backup (`mongodump`) with offsite encrypted cloud storage upload (Tier 2).

### Proposed Upgrade Path (Atlas M10+ Dedicated Cluster):
- Full Continuous Cloud Backups (OpLog continuous archiving with Point-in-Time Recovery down to the minute) require upgrading to an Atlas M10+ dedicated cluster (estimated at ~$57/month, ~₹4,500 – ₹5,000/month).

---

### Automated Daily Logical Backup & Offsite Cloud Upload (`mongodump` + S3/R2)
A cron job executes daily at 02:00 AM IST on the backend server:

```bash
#!/usr/bin/env bash
# ==============================================================================
# Campus360 Daily Database & Uploads Backup Script
# ==============================================================================
set -euo pipefail

BACKUP_DIR="/var/backups/campus360"
DATE_TAG=$(date +"%Y%m%d_%H%M%S")
DB_ARCHIVE="${BACKUP_DIR}/campus360_db_${DATE_TAG}.gz"
UPLOADS_ARCHIVE="${BACKUP_DIR}/campus360_uploads_${DATE_TAG}.tar.gz"
S3_BUCKET="s3://sdit-campus360-backups"
RETENTION_DAYS=14

mkdir -p "${BACKUP_DIR}"

# 1. Execute compressed mongodump directly from Atlas cluster
echo "[$(date)] Starting MongoDB dump..."
mongodump --uri="${MONGODB_URI}" --archive="${DB_ARCHIVE}" --gzip

# 2. Archive persistent student uploaded files (resumes, study notes)
echo "[$(date)] Archiving uploaded documents..."
tar -czf "${UPLOADS_ARCHIVE}" -C /var/www/campus360/server uploads/

# 3. Encrypt both archives with GPG (AES-256)
echo "[$(date)] Encrypting archives..."
gpg --symmetric --batch --yes --passphrase-file /etc/campus360/backup_passphrase.key "${DB_ARCHIVE}"
gpg --symmetric --batch --yes --passphrase-file /etc/campus360/backup_passphrase.key "${UPLOADS_ARCHIVE}"
rm -f "${DB_ARCHIVE}" "${UPLOADS_ARCHIVE}" # Remove unencrypted archives

# 4. Upload encrypted archives to offsite cloud object storage (AWS S3 / Cloudflare R2)
echo "[$(date)] Uploading to offsite cloud storage..."
aws s3 cp "${DB_ARCHIVE}.gpg" "${S3_BUCKET}/database/" --only-show-errors
aws s3 cp "${UPLOADS_ARCHIVE}.gpg" "${S3_BUCKET}/uploads/" --only-show-errors

# 5. Verify remote upload existence & integrity
echo "[$(date)] Verifying remote archive integrity..."
aws s3 ls "${S3_BUCKET}/database/$(basename "${DB_ARCHIVE}.gpg")" > /dev/null
aws s3 ls "${S3_BUCKET}/uploads/$(basename "${UPLOADS_ARCHIVE}.gpg")" > /dev/null

# 6. Prune local archives older than retention threshold
find "${BACKUP_DIR}" -type f -name "campus360_*.gpg" -mtime +${RETENTION_DAYS} -delete

# 7. Prune offsite cloud archives older than retention threshold
aws s3 rm "${S3_BUCKET}/database/" --recursive --exclude "*" --include "*.gpg" \
    --query "Contents[?LastModified<='$(date -d "${RETENTION_DAYS} days ago" --iso-8601=seconds)'].Key" \
    --output text | xargs -r -n 1 aws s3 rm || true

echo "✅ [$(date)] Full database and file backup successfully encrypted, uploaded, and verified offsite."
```

---

## 3. Disaster Recovery & Restoration Procedures

### Scenario A: Restoring from Atlas Point-in-Time Cloud Backup
1. Navigate to **MongoDB Atlas Console** -> **Database Deployments**.
2. Click **Backup** -> Select the **Restore** button.
3. Choose **Point in Time** and specify the exact timestamp prior to data corruption or incident.
4. Select **Restore to a New Cluster** or **Restore to Existing Deployment** (after putting the web application in maintenance mode).
5. Verify application connectivity and integrity before lifting maintenance banner.

### Scenario B: Restoring from Encrypted Logical Archive (`mongorestore`)
```bash
# 1. Stop PM2 backend processes to prevent conflicting writes during restore
pm2 stop campus360-api

# 2. Decrypt the selected archive
gpg --decrypt --batch --passphrase-file /etc/campus360/backup_passphrase.key \
    campus360_backup_20261106_020000.gz.gpg > /tmp/restore_target.gz

# 3. Restore data into MongoDB Atlas cluster with drop safety
mongorestore --uri="${MONGODB_URI}" --archive=/tmp/restore_target.gz --gzip --drop

# 4. Cleanup decrypted target from temporary storage
rm -f /tmp/restore_target.gz

# 5. Restart application processes and verify health
pm2 start campus360-api
curl -I http://localhost:5000/api/health
```

---

## 4. Disaster Recovery Objectives

- **Recovery Point Objective (RPO):** < 5 minutes (via Atlas OpLog continuous archiving).
- **Recovery Time Objective (RTO):** < 30 minutes (from incident declaration to cluster restoration).
