// Client for the Netlify-hosted frontend.
// Connects to the Railway-hosted WebSocket server and reacts to video feed events.
//
// Set WS_URL to your Railway deploy, e.g. "wss://your-app.up.railway.app"
// (Railway serves https/wss automatically on its generated domain — use wss://, not ws://)

const WS_URL = "wss://ngh-production.up.railway.app";

let socket;
let reconnectDelay = 1000; // backs off up to 30s on repeated failures

function connect() {
  socket = new WebSocket(WS_URL);

  socket.addEventListener("open", () => {
    reconnectDelay = 1000; // reset backoff on a clean connection
  });

  socket.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);

    switch (msg.type) {
      case "new_video":
        onNewVideo(msg.video);
        break;
      case "progress":
        onUploadProgress(msg.videoId, msg.percent);
        break;
      case "ready":
        onVideoReady(msg.videoId);
        break;
      case "viewers":
        onViewerCount(msg.count);
        break;
    }
  });

  socket.addEventListener("close", () => {
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30000);
  });

  socket.addEventListener("error", () => socket.close());
}

// --- Wire these into your actual UI ---

function onNewVideo(video) {
  // video = { id, title, url, source: "youtube" | "upload", thumbnail }
  console.log("new video:", video);
  // e.g. prepend a card to your video list here
}

function onUploadProgress(videoId, percent) {
  console.log(`upload ${videoId}: ${percent}%`);
  // e.g. update a progress bar for that upload
}

function onVideoReady(videoId) {
  console.log(`video ${videoId} ready to play`);
}

function onViewerCount(count) {
  console.log(`${count} viewers connected`);
}

// --- Call these from your own upload / submit handlers to push an event to everyone else ---

function announceNewVideo(video) {
  socket.send(JSON.stringify({ type: "new_video", video }));
}

function sendUploadProgress(videoId, percent) {
  socket.send(JSON.stringify({ type: "progress", videoId, percent }));
}

function announceVideoReady(videoId) {
  socket.send(JSON.stringify({ type: "ready", videoId }));
}

connect();
