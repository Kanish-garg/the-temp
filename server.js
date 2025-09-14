/**
 * Node.js WebSocket server emitting random flight data every few seconds.
 * Usage: node server.js
 *
 * This server only provides WebSocket real-time events for the client.
 * The client connects to ws://localhost:8080
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const PORT = 8080;
const app = express();

// Simple HTTP endpoint to check server
app.get('/', (req, res) => {
  res.send('WebSocket server is running. Connect via ws://localhost:8080');
});

// Create HTTP server (useful if you want to add REST later)
const server = http.createServer(app);

// Create WebSocket server
const wss = new WebSocket.Server({ server });

/**
 * Predefined set of major cities with coordinates for generating flights.
 * Add more as desired.
 */
const CITIES = [
  { code: 'NYC', name: 'New York', lat: 40.7128, lon: -74.0060 },
  { code: 'LON', name: 'London', lat: 51.5074, lon: -0.1278 },
  { code: 'TYO', name: 'Tokyo', lat: 35.6895, lon: 139.6917 },
  { code: 'SYD', name: 'Sydney', lat: -33.8688, lon: 151.2093 },
  { code: 'PAR', name: 'Paris', lat: 48.8566, lon: 2.3522 },
  { code: 'DXB', name: 'Dubai', lat: 25.2048, lon: 55.2708 },
  { code: 'SFO', name: 'San Francisco', lat: 37.7749, lon: -122.4194 },
  { code: 'BER', name: 'Berlin', lat: 52.52, lon: 13.4050 }
];

/**
 * Utility to pick two distinct random cities
 */
function randomRoute() {
  const a = CITIES[Math.floor(Math.random() * CITIES.length)];
  let b = CITIES[Math.floor(Math.random() * CITIES.length)];
  while (b.code === a.code) {
    b = CITIES[Math.floor(Math.random() * CITIES.length)];
  }
  return { from: a, to: b };
}

/**
 * Compose flight message
 */
function generateFlightMessage() {
  const route = randomRoute();
  const id = 'F' + Math.random().toString(36).substring(2, 9);
  // Random speed and altitude
  const speed = 600 + Math.round(Math.random() * 300);
  const altitude = 30000 + Math.round(Math.random() * 15000);
  // Lifespan seconds (how many seconds the client should animate)
  const lifespan = 15 + Math.floor(Math.random() * 20);
  return {
    type: 'flight:new',
    id,
    from: { code: route.from.code, name: route.from.name, lat: route.from.lat, lon: route.from.lon },
    to: { code: route.to.code, name: route.to.name, lat: route.to.lat, lon: route.to.lon },
    speed,
    altitude,
    lifespan,
    timestamp: Date.now()
  };
}

/**
 * Periodically broadcast new flight events to all connected clients.
 * Each client will receive the same random flights for demo.
 */
function startBroadcasts() {
  setInterval(() => {
    const msg = generateFlightMessage();
    const payload = JSON.stringify(msg);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
    console.log('[WS] Broadcast flight:', msg.id, `${msg.from.code}->${msg.to.code}`);
  }, 3000 + Math.random() * 4000); // 3-7s interval
}

wss.on('connection', (ws) => {
  console.log('[WS] Client connected. Sending welcome + initial sample');
  // Send welcome & sample data
  ws.send(JSON.stringify({ type: 'welcome', message: 'Connected to Trip flight feed' }));

  // Send a couple of initial flights for immediate visuals
  for (let i = 0; i < 2; i++) {
    ws.send(JSON.stringify(generateFlightMessage()));
  }

  ws.on('message', (message) => {
    // Echo or handle commands from client (e.g., request flight feed pause)
    try {
      const data = JSON.parse(message.toString());
      if (data && data.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
      }
    } catch (e) {
      // ignore
    }
  });

  ws.on('close', () => {
    console.log('[WS] Client disconnected');
  });
});

// Start server and broadcasts
server.listen(PORT, () => {
  console.log(`HTTP and WebSocket server listening on http://localhost:${PORT}`);
  startBroadcasts();
});