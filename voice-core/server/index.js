import "dotenv/config";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { config } from "../shared/config.js";
import { setupGeminiConnection } from "./gemini.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "..", "client");

// ── HTTP server ───────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      ok: true,
      hasApiKey: Boolean(config.apiKey),
      model: config.model,
      port: config.port
    }));
    return;
  }

  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html" || req.url.endsWith(".js"))) {
    try {
      const fileName = req.url === "/" || req.url === "/index.html" ? "index.html" : req.url;
      const filePath = path.join(publicDir, fileName.replace(/^\//, ""));
      const content = await readFile(filePath, "utf8");
      const contentType = fileName.endsWith(".js") ? "application/javascript" : "text/html; charset=utf-8";
      res.writeHead(200, { "Content-Type": contentType });
      res.end(content);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: false, error: "Not found" }));
});

// ── WebSocket proxy ───────────────────────────────────────────────────────────

const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

server.on("upgrade", (req, socket, head) => {
  if (req.url.startsWith("/ws")) {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  } else {
    socket.destroy();
  }
});

wss.on("connection", (browserWs, req) => {
  const url = new URL(req.url || "/ws", `http://${req.headers.host || "localhost"}`);
  const mode = url.searchParams.get("mode") || "interview";
  console.log(`[proxy] Browser connected (mode: ${mode})`);

  const { geminiWs, setupMessage } = setupGeminiConnection({ ...config, mode });

  geminiWs.on("open", () => {
    console.log("[proxy] Gemini connected — sending setup");
    geminiWs.send(JSON.stringify(setupMessage));
  });

  geminiWs.on("message", (data) => {
    if (browserWs.readyState === 1) { // 1 = OPEN
      browserWs.send(data);
    }
  });

  browserWs.on("message", (data) => {
    if (geminiWs.readyState === 1) { // 1 = OPEN
      geminiWs.send(data);
    }
  });

  geminiWs.on("error", (err) => {
    console.error("[proxy] Gemini error:", err.message);
    if (browserWs.readyState === 1) browserWs.close(1011, "Gemini error");
  });

  browserWs.on("error", (err) => console.error("[proxy] Browser WS error:", err.message));

  browserWs.on("close", () => {
    console.log("[proxy] Browser disconnected");
    geminiWs.close();
  });

  geminiWs.on("close", () => {
    console.log("[proxy] Gemini disconnected");
    if (browserWs.readyState === 1) browserWs.close();
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────

server.listen(config.port, () => {
  console.log(`Server running at http://localhost:${config.port}`);
});
