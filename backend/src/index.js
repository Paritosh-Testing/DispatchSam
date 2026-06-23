require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const { dbPath } = require('./db/connection');
const initDb = require('./db/init');

// Routes
const settingsRoutes = require('./routes/settings');
const technicianRoutes = require('./routes/technicians');
const appointmentRoutes = require('./routes/appointments');
const callRoutes = require('./routes/calls');

const app = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/settings', settingsRoutes);
app.use('/api/technicians', technicianRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/calls', callRoutes);

// Health check and root route
app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok', database: dbPath });
});

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket Server
const wss = new WebSocket.Server({ server, path: '/ws' });

// Track connected clients
const clients = new Set();

wss.on('connection', (ws) => {
  console.log('New WebSocket client connected.');
  clients.add(ws);

  ws.send(JSON.stringify({ type: 'WELCOME', message: 'Connected to DispatchSam WebSocket' }));

  ws.on('message', async (message) => {
    try {
      const parsed = JSON.parse(message);
      console.log('Received WebSocket message:', parsed);
      
      if (parsed.type === 'CONVERSE') {
        const { sessionId, message: messageText } = parsed;
        const receptionistService = require('./services/receptionistService');
        const result = await receptionistService.processMessage(sessionId, messageText);
        
        ws.send(JSON.stringify({
          type: 'SAM_REPLY',
          sessionId,
          reply: result.reply,
          session: result.session
        }));
      }
    } catch (err) {
      console.error('Error parsing/handling WebSocket message:', err.message);
      ws.send(JSON.stringify({ type: 'ERROR', error: 'Failed to process message' }));
    }
  });

  ws.on('close', () => {
    console.log('WebSocket client disconnected.');
    clients.delete(ws);
  });
});

// Global function to broadcast call log updates to all connected clients
global.broadcastCallLogUpdate = (callLog) => {
  const payload = JSON.stringify({
    type: 'CALL_LOG_UPDATE',
    callLog
  });
  
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
};

// Start Server
async function startServer() {
  try {
    // Run DB initialization schema & seed automatically on startup if db does not exist or settings is empty
    await initDb();
    
    server.listen(port, '0.0.0.0', () => {
      console.log(`==================================================`);
      console.log(`  DispatchSam Backend is running on port ${port}  `);
      console.log(`  Bound to 0.0.0.0 for public accessibility       `);
      console.log(`==================================================`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server };
