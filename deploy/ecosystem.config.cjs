/**
 * PM2 Production Process Config — ALAZAB ART (v1.0.0)
 * Server path: /var/www/core/alazab-art
 * Domains:     https://alazab.art & https://www.alazab.art
 *
 * Usage:
 *   pm2 start /var/www/core/alazab-art/deploy/ecosystem.config.cjs --env production
 *   pm2 reload alazab-core --update-env
 *   pm2 save
 */
const fs = require("node:fs");
const path = require("node:path");

function loadDotEnv(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) vars[key] = val;
  }
  return vars;
}

const APP_DIR = "/var/www/core/alazab-art";
const envFromFile = loadDotEnv(path.join(APP_DIR, ".env"));
const configuredInstances = Math.max(1, Number.parseInt(envFromFile.PM2_INSTANCES || "1", 10) || 1);

module.exports = {
  apps: [
    {
      name: "alazab-core",
      cwd: APP_DIR,
      script: ".output/server/index.mjs",
      interpreter: "node",
      instances: configuredInstances,
      exec_mode: configuredInstances > 1 ? "cluster" : "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      kill_timeout: 5000,
      listen_timeout: 10000,
      merge_logs: true,
      out_file: "/var/log/alazab-core/out.log",
      error_file: "/var/log/alazab-core/error.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      env_production: {
        ...envFromFile,
        NODE_ENV: "production",
        HOST: envFromFile.HOST || "127.0.0.1",
        PORT: envFromFile.PORT || "4100",
      },
    },
  ],
};
