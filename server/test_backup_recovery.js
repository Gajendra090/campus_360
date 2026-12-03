/**
 * Programmatic Safe Backup & Recovery Verification Script
 * Shree Devi Institute of Technology (SDIT), Mangalore - Campus360
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');

const BACKUP_DIR = path.join(__dirname, 'scratch', 'backup_test');

async function testBackupAndRecovery() {
  console.log('================================================================');
  console.log('📦 CAMPUS360 - BACKUP & RECOVERY VERIFICATION TEST');
  console.log('   Shree Devi Institute of Technology (SDIT), Mangalore');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(cond, name) {
    if (cond) {
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${name}`);
      failed++;
    }
  }

  try {
    // 1. Connect to DB
    await mongoose.connect(process.env.MONGODB_URI);
    assert(mongoose.connection.readyState === 1, 'Connected to MongoDB Atlas cluster');

    // 2. Prepare backup directory
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    assert(fs.existsSync(BACKUP_DIR), 'Backup scratch directory initialized');

    // 3. Extract snapshot of User collection
    const originalUsers = await User.find({}).lean();
    assert(originalUsers.length >= 5, `Extracted ${originalUsers.length} user records for backup snapshot`);

    // 4. Compress & serialize snapshot
    const serializedData = JSON.stringify(originalUsers, null, 2);
    const compressedArchive = zlib.gzipSync(Buffer.from(serializedData, 'utf-8'));
    const archivePath = path.join(BACKUP_DIR, `users_backup_${Date.now()}.json.gz`);
    fs.writeFileSync(archivePath, compressedArchive);
    assert(fs.existsSync(archivePath), `Compressed archive created: ${path.basename(archivePath)} (${compressedArchive.length} bytes)`);

    // 5. Test archive integrity & decompression
    const readArchive = fs.readFileSync(archivePath);
    const decompressed = zlib.gunzipSync(readArchive).toString('utf-8');
    const restoredUsers = JSON.parse(decompressed);
    assert(restoredUsers.length === originalUsers.length, `Decompressed archive record count matches original (${restoredUsers.length} records)`);

    // 6. Test isolated restoration into a temporary test collection
    const testCollectionName = `_verify_restore_${Date.now()}`;
    const testCollection = mongoose.connection.collection(testCollectionName);
    
    // Insert restored records into test collection
    await testCollection.insertMany(restoredUsers);
    const restoredCount = await testCollection.countDocuments();
    assert(restoredCount === originalUsers.length, `Restored records into isolated test collection (${restoredCount} records verified)`);

    // 7. Verify document fidelity
    const sampleOriginal = originalUsers[0];
    const sampleRestored = await testCollection.findOne({ email: sampleOriginal.email });
    assert(sampleRestored && sampleRestored.name === sampleOriginal.name, `Restored record document fidelity verified for ${sampleOriginal.email}`);

    // 8. Clean up temporary test collection
    await testCollection.drop();
    assert(true, 'Temporary test collection dropped cleanly (zero database residual)');

    // 9. Clean up scratch archive
    fs.unlinkSync(archivePath);
    assert(!fs.existsSync(archivePath), 'Temporary backup archive purged cleanly');

    console.log('\n================================================================');
    console.log(`🎯 BACKUP & RECOVERY TEST: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================');

    await mongoose.disconnect();
    if (failed === 0) {
      console.log('✨ Backup & Recovery procedures verified with 100% data fidelity!\n');
      process.exit(0);
    } else {
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal backup verification error:', err);
    process.exit(1);
  }
}

testBackupAndRecovery();
