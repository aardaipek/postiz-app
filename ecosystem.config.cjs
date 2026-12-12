module.exports = {
  apps: [
    {
      name: 'backend',
      cwd: '/app/apps/backend',
      script: './dist/apps/backend/src/main.js',
      node_args: '--experimental-require-module',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      env: {
        NODE_OPTIONS: '--max-old-space-size=640',
      },
    },
    {
      name: 'orchestrator',
      cwd: '/app/apps/orchestrator',
      script: './dist/apps/orchestrator/src/main.js',
      node_args: '--experimental-require-module',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      kill_timeout: 15000,
      env: {
        NODE_OPTIONS: '--max-old-space-size=640',
      },
    },
    {
      name: 'frontend',
      cwd: '/app/apps/frontend',
      script: '/app/node_modules/next/dist/bin/next',
      interpreter: 'node',
      args: 'start -p 4200',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      env: {
        NODE_OPTIONS: '--max-old-space-size=384',
      },
    },
  ],
};
