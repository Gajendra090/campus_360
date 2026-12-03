const os = require('os');
const path = require('path');
const { Worker } = require('worker_threads');
const bcrypt = require('bcryptjs');

const BCRYPT_PATH = require.resolve('bcryptjs');

/**
 * Hashes an array of plain-text passwords in parallel using Node worker_threads
 * for large batches (>= 20) while keeping full bcrypt cost factor (rounds = 10).
 */
const hashPasswordsBatch = async (passwords, saltRounds = 10) => {
  if (!Array.isArray(passwords) || passwords.length === 0) return [];

  if (passwords.length < 20) {
    return Promise.all(passwords.map((pw) => bcrypt.hash(pw, saltRounds)));
  }

  const workerCount = Math.min(Math.max(2, os.cpus().length), 8, passwords.length);
  const chunkSize = Math.ceil(passwords.length / workerCount);
  const chunks = [];
  for (let i = 0; i < passwords.length; i += chunkSize) {
    chunks.push(passwords.slice(i, i + chunkSize));
  }

  const workerCode = `
    const { parentPort, workerData } = require('worker_threads');
    const bcrypt = require(${JSON.stringify(BCRYPT_PATH)});
    (async () => {
      const out = [];
      for (const pw of workerData.passwords) {
        out.push(await bcrypt.hash(pw, workerData.saltRounds));
      }
      parentPort.postMessage(out);
    })().catch((err) => {
      setImmediate(() => { throw err; });
    });
  `;

  const results = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(workerCode, {
            eval: true,
            workerData: { passwords: chunk, saltRounds },
          });
          worker.on('message', resolve);
          worker.on('error', reject);
          worker.on('exit', (code) => {
            if (code !== 0) reject(new Error(`Password hash worker exited with code ${code}`));
          });
        })
    )
  );

  return results.flat();
};

module.exports = { hashPasswordsBatch };
