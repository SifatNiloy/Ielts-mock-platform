// pm2 process file for the VPS: `pm2 start ecosystem.config.cjs`, then `pm2 save`.
// The app listens on 127.0.0.1 only; Caddy (deploy/Caddyfile) serves it to the internet over HTTPS.
module.exports = {
  apps: [
    {
      name: "ielts",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      env: { NODE_ENV: "production" },
      max_memory_restart: "1G",
      time: true,
    },
  ],
};
