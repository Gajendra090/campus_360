/**
 * PM2 Production Ecosystem Configuration
 * Shree Devi Institute of Technology (SDIT), Mangalore - Campus360
 * 
 * Usage:
 *   pm2 start ecosystem.config.js --env production
 *   pm2 reload ecosystem.config.js --env production (zero-downtime rolling reload)
 *   pm2 status
 *   pm2 logs campus360-api
 */

module.exports = {
  apps: [
    {
      name: 'campus360-api',
      cwd: __dirname,
      script: 'server/server.js',
      instances: 'max', // Scale across all available CPU cores in cluster mode
      exec_mode: 'cluster',
      autorestart: true,
      watch: false, // Never watch files in production
      max_memory_restart: '500M',
      restart_delay: 3000,
      exp_backoff_restart_delay: 100,

      // Zero-downtime rolling reload configuration
      wait_ready: true,
      listen_timeout: 10000,
      kill_timeout: 6000,

      // Logging configuration (never output sensitive tokens or passwords)
      error_file: 'logs/pm2-error.log',
      out_file: 'logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,

      // Environment modes
      env: {
        NODE_ENV: 'development',
        PORT: 5000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
    },
  ],
};
