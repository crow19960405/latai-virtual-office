import { createApp } from './app.js';

const port = Number(process.env.PORT) || 8080;

let app;
try {
  ({ app } = createApp());
} catch (error) {
  console.error(error.message || 'Failed to start');
  process.exit(1);
}

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`3D 虛擬辦公室 listening on :${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
