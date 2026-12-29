// Vercel entry point: the whole Express app runs as one serverless function.
// Socket.IO is not attached here (serverless functions cannot hold WebSockets open).
const { createApp } = require('../src/app');

module.exports = createApp();
