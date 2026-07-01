require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');

const app = require('./src/app');
const connectDB = require('./src/config/db');
const registerSocketHandlers = require('./src/sockets/socketHandler');

const PORT = process.env.PORT || 5000;

// ---------- Create HTTP server (needed for Socket.IO to share the port) ----------
const server = http.createServer(app);

// ---------- Initialize Socket.IO ----------
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
});

registerSocketHandlers(io);

// Make `io` accessible inside Express controllers via req.app.get('io')
app.set('io', io);

// ---------- Start server after DB connects ----------
const startServer = async () => {
  await connectDB();

  server.listen(PORT, () => {
    console.log(`[Server] GNIT Housing Portal API running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
};

startServer();

// ---------- Process-level safety nets ----------
process.on('unhandledRejection', (err) => {
  console.error('[UnhandledRejection]', err);
  // Close server gracefully then exit
  server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  console.error('[UncaughtException]', err);
  process.exit(1);
});

// ---------- Graceful shutdown ----------
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM received. Shutting down gracefully...');
  server.close(() => process.exit(0));
});
