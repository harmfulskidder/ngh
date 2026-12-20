// WebSocket server for real-time video feed updates (YouTube mp4 links + user uploads)
// Deploy target: Railway
//
// Message types sent to clients:
//   { type: "new_video",  video: { id, title, url, source: "youtube"|"upload", thumbnail } }
//   { type: "progress",   videoId, percent }        // upload progress
//   { type: "ready",      videoId }                 // processing finished, safe to play
//   { type: "viewers",    count }                   // live connected-client count
//
// Clients send:
//   { type: "new_video",  video: {...} }             // broadcast a newly added video
//   { type: "progress",   videoId, percent }         // report upload progress (e.g. from your upload handler)
//   { type: "ready",      videoId }

const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;

// Plain HTTP server, needed so Railway's health check (and the ws upgrade) has something to hit
const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("ok");
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("video-ws running");
});

const wss = new WebSocketServer({ server });

const clients = new Set();

function broadcast(data, exclude) {
  const payload = JSON.stringify(data);
  for (const client of clients) {
    if (client === exclude) continue;
    if (client.readyState === client.OPEN) client.send(payload);
  }
}

function broadcastViewerCount() {
  broadcast({ type: "viewers", count: clients.size });
}

wss.on("connection", (ws) => {
  clients.add(ws);
  broadcastViewerCount();

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return; // ignore malformed input
    }

    switch (msg.type) {
      case "new_video":
        if (msg.video && msg.video.id && msg.video.url) {
          broadcast({ type: "new_video", video: msg.video }, ws);
        }
        break;

      case "progress":
        if (msg.videoId && typeof msg.percent === "number") {
          broadcast({ type: "progress", videoId: msg.videoId, percent: msg.percent }, ws);
        }
        break;

      case "ready":
        if (msg.videoId) {
          broadcast({ type: "ready", videoId: msg.videoId }, ws);
        }
        break;

      default:
        break; // unknown message type, ignore rather than throw
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
    broadcastViewerCount();
  });
});

server.listen(PORT, () => {
  console.log(`video-ws listening on ${PORT}`);
});
