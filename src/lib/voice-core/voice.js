import { UI } from "./ui.js";

// ── AudioWorklet processor (inlined as blob) ──────────────────────────────
const CHUNK_SAMPLES = 320;
const WORKLET_CODE = `
const CHUNK = ${CHUNK_SAMPLES};
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf        = new Float32Array(CHUNK);
    this._pos        = 0;
    this._noiseFloor = 0.005;
    this._gate       = 0.0;
  }
  process(inputs) {
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    let i = 0;
    while (i < ch.length) {
      const take = Math.min(CHUNK - this._pos, ch.length - i);
      this._buf.set(ch.subarray(i, i + take), this._pos);
      this._pos += take; i += take;
      if (this._pos === CHUNK) {
        let ss = 0;
        for (let j = 0; j < CHUNK; j++) ss += this._buf[j] * this._buf[j];
        const rms = Math.sqrt(ss / CHUNK);
        if (rms < this._noiseFloor * 5) {
          this._noiseFloor = this._noiseFloor * 0.97 + rms * 0.03;
          if (this._noiseFloor < 0.0005) this._noiseFloor = 0.0005;
          if (this._noiseFloor > 0.020)  this._noiseFloor = 0.020;
        }
        const gateOpen = this._noiseFloor * 3.0;
        const gateFull = this._noiseFloor * 6.0;
        let targetGain;
        if (rms <= gateOpen) targetGain = 0.0;
        else if (rms >= gateFull) targetGain = 1.0;
        else targetGain = (rms - gateOpen) / (gateFull - gateOpen);
        const alpha  = targetGain > this._gate ? 0.05 : 0.30;
        this._gate   = this._gate * alpha + targetGain * (1 - alpha);
        const pcm = new Int16Array(CHUNK);
        for (let j = 0; j < CHUNK; j++) {
          const s = Math.max(-1, Math.min(1, this._buf[j] * this._gate));
          pcm[j] = s < 0 ? s * 32768 : s * 32767;
        }
        this.port.postMessage({ pcm: pcm.buffer, rms }, [pcm.buffer]);
        this._pos = 0;
      }
    }
    return true;
  }
}
registerProcessor("pcm-processor", PCMProcessor);
`;

function b64ToFloat32(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const pcm16 = new Int16Array(bytes.buffer);
  const f32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) f32[i] = pcm16[i] / 32768;
  return f32;
}

function ab2b64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = "";
  for (let i = 0; i < bytes.byteLength; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

class VoiceSystem {
  constructor() {
    this.ws = null;
    this.micCtx = null;
    this.playCtx = null;
    this.workletNode = null;
    this.stream = null;
    this.running = false;
    this.nextPlayAt = 0;
    this.geminiSpeaking = false;
    this.activeSources = [];
    this.vadThreshold = 0.015;
    this.vadArmMs = 150;
    this.vadSilenceMs = 150;
    this.vadMaxMs = 12000;
    this.vadArmed = false;
    this.vadSpeechStart = null;
    this.vadSilenceStart = null;
    this.vadFired = false;
    this.vadCooldown = 0;

    this.tVadEnd = null;
    this.tSpeechEnd = null;
    this.tFirstChunk = null;
    this.tPlayStart = null;
    this.mode = null;

    this.responseCallbacks = [];
    this.baseUrl = null;

    // Auth config for the /ws/interview server relay
    // { token, sessionId, blueprint, traceId }
    this.authConfig = null;
    this._authSent = false;
    this._setupTimer = null;
    this._ready = null; // { resolve, reject, settled }
  }

  registerResponseCallback(cb) {
    this.responseCallbacks.push(cb);
  }

  unregisterResponseCallback(cb) {
    this.responseCallbacks = this.responseCallbacks.filter(c => c !== cb);
  }

  _notifyCallbacks(data) {
    this.responseCallbacks.forEach(cb => cb(data));
  }

  registerMicLevelCallback(cb) {
    if (!this.micLevelCallbacks) this.micLevelCallbacks = [];
    this.micLevelCallbacks.push(cb);
  }

  unregisterMicLevelCallback(cb) {
    if (!this.micLevelCallbacks) return;
    this.micLevelCallbacks = this.micLevelCallbacks.filter(c => c !== cb);
  }

  _notifyMicLevel(rms) {
    this.micLevelCallbacks?.forEach(cb => cb(rms));
  }

  stopAllAudio() {
    for (const src of this.activeSources) {
      try { src.stop(); } catch { }
    }
    this.activeSources.length = 0;
    this.geminiSpeaking = false;
    this.nextPlayAt = 0;
  }

  async warmAudio() {
    this.playCtx = new AudioContext({ sampleRate: 24000 });
    this.micCtx = new AudioContext({ sampleRate: 16000 });
    const silent = this.playCtx.createBuffer(1, 1, 24000);
    const src = this.playCtx.createBufferSource();
    src.buffer = silent;
    src.connect(this.playCtx.destination);
    src.start();
    await Promise.all([this.playCtx.resume(), this.micCtx.resume()]);
  }

  playFeedbackSound() {
    if (!this.playCtx || this.playCtx.state !== "running") return;
    const osc = this.playCtx.createOscillator();
    const gain = this.playCtx.createGain();
    osc.connect(gain);
    gain.connect(this.playCtx.destination);
    osc.type = "sine";
    osc.frequency.value = 660;
    const t = this.playCtx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.10, t + 0.010);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.080);
    osc.start(t);
    osc.stop(t + 0.080);
  }

  playChunk(b64) {
    if (!this.playCtx) return;
    const receiveMs = performance.now();
    const f32 = b64ToFloat32(b64);
    const buffer = this.playCtx.createBuffer(1, f32.length, 24000);
    buffer.copyToChannel(f32, 0);
    const src = this.playCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.playCtx.destination);
    this.activeSources.push(src);
    src.onended = () => {
      const i = this.activeSources.indexOf(src);
      if (i !== -1) this.activeSources.splice(i, 1);
    };
    const now = this.playCtx.currentTime;
    if (!this.geminiSpeaking || this.nextPlayAt < now) {
      this.nextPlayAt = now + 0.010;
      this.geminiSpeaking = true;
      if (this.tPlayStart === null) {
        this.tPlayStart = performance.now();
        const fromVad = this.tVadEnd != null ? (this.tPlayStart - this.tVadEnd).toFixed(0) : "?";
        const fromGemini = this.tSpeechEnd != null ? (this.tPlayStart - this.tSpeechEnd).toFixed(0) : "?";
        const fromChunk = this.tFirstChunk != null ? (this.tPlayStart - this.tFirstChunk).toFixed(0) : "?";
        UI.log(`[latency] ── Playback start ──────────────────────────`);
        UI.log(`[latency]   VAD end → play:        ${fromVad} ms  ← perceived silence`);
        UI.log(`[latency]   serverContent → play:  ${fromGemini} ms`);
        UI.log(`[latency]   first chunk → play:    ${fromChunk} ms`);
      }
    }
    if (this.tFirstChunk !== null && this.tPlayStart !== null) {
      const age = performance.now() - this.tFirstChunk;
      if (age < 300) {
        UI.log(`[latency] chunk receive→schedule: ${(performance.now() - receiveMs).toFixed(1)} ms`);
      }
    }
    src.start(this.nextPlayAt);
    this.nextPlayAt += buffer.duration;
  }

  async start() {
    this.running = true;
    this._authSent = false;
    if (this._setupTimer) { clearTimeout(this._setupTimer); this._setupTimer = null; }
    this._ready = null;
    UI.setButton("Starting...", "btn-start", true);
    UI.setStatus("", "Connecting…");
    UI.log("Connecting to server…");
    await this.warmAudio();

    const ready = new Promise((resolve, reject) => {
      this._ready = {
        settled: false,
        resolve: () => {
          if (!this._ready || this._ready.settled) return;
          this._ready.settled = true;
          resolve();
        },
        reject: (err) => {
          if (!this._ready || this._ready.settled) return;
          this._ready.settled = true;
          reject(err instanceof Error ? err : new Error(String(err)));
        },
      };
    });
    try {
      // Build the interview WS URL; append mode as a query param so the server
      // can route to the correct system prompt (interview vs assistant).
      const baseUrl = this.baseUrl || `ws://${location.host}/ws/interview`;
      const url = new URL(baseUrl);
      if (this.mode) url.searchParams.set("mode", this.mode);

      this.ws = new WebSocket(url.toString());
      this.ws.addEventListener("error", () => {
        this._ready?.reject?.(new Error("WebSocket error"));
      });
      this.ws.addEventListener("open", () => {
        UI.log("WebSocket open — authenticating…");
        UI.setStatus("connected", "Authenticating…");

        // Send auth message if config is provided (interview relay mode)
        if (this.authConfig) {
          this.ws.send(JSON.stringify({
            type: "auth",
            mode: this.mode || "interview",
            token: this.authConfig.token || "mock_dev_token_12345",
            sessionId: this.authConfig.sessionId || `session_${Date.now()}`,
            blueprint: this.authConfig.blueprint || null,
            traceId: this.authConfig.traceId || null,
          }));
          this._authSent = true;

          // Fail fast if setupComplete never arrives (wrong model/key/network).
          this._setupTimer = setTimeout(() => {
            if (!this.running) return;
            UI.log("Timeout: Gemini Live setup did not complete.");
            UI.setStatus("error", "Timeout");
            this._ready?.reject?.(new Error("Timeout waiting for Gemini Live setupComplete"));
            this.stop();
          }, 15000);
          UI.log("Auth sent — waiting for Gemini Live setup…");
        }
      });

      this.ws.addEventListener("message", async (ev) => {
        let msg;
        try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); }
        catch { return; }

        // Notify session response callbacks (React hook consumes transcript + status events too)
        this._notifyCallbacks(msg);

        // Auth error from server
        if (msg.type === "error") {
          UI.log("Server error: " + msg.message);
          UI.setStatus("error", "Error");
          this._ready?.reject?.(new Error(msg.message || "Voice pipeline error"));
          this.stop();
          return;
        }

        // Setup complete — Gemini Live is ready, start mic
        if (msg.setupComplete != null) {
          if (this._setupTimer) { clearTimeout(this._setupTimer); this._setupTimer = null; }
          UI.log("Gemini Live ready. Starting microphone…");
          await this.startMic();
          UI.setButton("Stop Conversation", "btn-stop", false);
          this._ready?.resolve?.();
          UI.setStatus("listening", "Listening…");
          return;
        }

        if (msg.serverContent != null && this.tSpeechEnd === null) {
          this.tSpeechEnd = performance.now();
          this.playFeedbackSound();
          UI.log(`[latency] User end time:      t=${this.tSpeechEnd.toFixed(1)} ms`);
        }

        if (msg?.serverContent?.interrupted) {
          this.stopAllAudio();
          this.tSpeechEnd = null; this.tFirstChunk = null; this.tPlayStart = null;
          // Reset VAD so microphone immediately tracks the user's speech after barge-in.
          this.vadArmed = false; this.vadSpeechStart = null; this.vadSilenceStart = null;
          this.vadFired = false; this.vadCooldown = 0;
          UI.log("[VAD] Interrupted — barge-in detected, listening immediately");
          UI.setStatus("listening", "Listening…");
        }

        const parts = msg?.serverContent?.modelTurn?.parts;
        if (parts) {
          UI.setStatus("speaking", "Speaking…");
          for (const part of parts) {
            if (!part?.inlineData?.data) continue;
            if (this.tFirstChunk === null) {
              this.tFirstChunk = performance.now();
              const fromVad = this.tVadEnd != null ? (this.tFirstChunk - this.tVadEnd).toFixed(0) : "?";
              const fromGemini = this.tSpeechEnd != null ? (this.tFirstChunk - this.tSpeechEnd).toFixed(0) : "?";
              UI.log(`[latency] First audio chunk: +${fromVad} ms from VAD end  (+${fromGemini} ms from serverContent)`);
            }
            this.playChunk(part.inlineData.data);
          }
        }

        if (msg?.serverContent?.turnComplete) {
          this.stopAllAudio();
          this.tVadEnd = null; this.tSpeechEnd = null; this.tFirstChunk = null; this.tPlayStart = null;
          this.vadArmed = false; this.vadSpeechStart = null; this.vadSilenceStart = null; this.vadFired = false;
          this.vadCooldown = performance.now() + 150;
          UI.setStatus("listening", "Listening…");
        }
      });

      this.ws.addEventListener("close", () => {
        if (this.running) { UI.setStatus("error", "Disconnected"); UI.log("WebSocket closed."); }
        this._ready?.reject?.(new Error("WebSocket closed"));
        this.stop();
      });
    } catch (err) {
      UI.log("Error: " + err.message);
      UI.setStatus("error", "Failed");
      this._ready?.reject?.(err);
      this.stop();
    }

    return ready;
  }

  async startMic() {
    // If we're already capturing, don't re-init the microphone on reconnect/setup retries.
    if (this.stream && this.workletNode && this.micCtx) {
      UI.log("Microphone already active â€” skipping re-init.");
      return;
    }
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
      video: false,
    });
    this.nextPlayAt = 0;
    const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    await this.micCtx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const source = this.micCtx.createMediaStreamSource(this.stream);
    this.workletNode = new AudioWorkletNode(this.micCtx, "pcm-processor");
    const hpf = this.micCtx.createBiquadFilter();
    hpf.type = "highpass"; hpf.frequency.value = 80; hpf.Q.value = 0.7;
    const lpf = this.micCtx.createBiquadFilter();
    lpf.type = "lowpass"; lpf.frequency.value = 7500; lpf.Q.value = 0.7;
    source.connect(hpf); hpf.connect(lpf); lpf.connect(this.workletNode);
    this.workletNode.port.onmessage = ({ data: { pcm, rms } }) => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          realtimeInput: { mediaChunks: [{ mimeType: "audio/pcm;rate=16000", data: ab2b64(pcm) }] },
        }));
      }
      this._notifyMicLevel(rms);
      if (this.geminiSpeaking || this.vadFired || performance.now() < this.vadCooldown) return;
      if (rms > this.vadThreshold) {
        if (this.vadSpeechStart === null) this.vadSpeechStart = performance.now();
        const sustained = performance.now() - this.vadSpeechStart;
        if (!this.vadArmed && sustained >= this.vadArmMs) {
          this.vadArmed = true; this.vadSilenceStart = null;
        }
        if (this.vadArmed && sustained >= this.vadMaxMs) {
          this.vadFired = true; UI.log(`[VAD] Max duration reached`);
        }
      } else {
        if (!this.vadArmed) this.vadSpeechStart = null;
        else {
          if (this.vadSilenceStart === null) this.vadSilenceStart = performance.now();
          const silence = performance.now() - this.vadSilenceStart;
          if (silence >= this.vadSilenceMs) {
            this.vadFired = true; this.tVadEnd = performance.now();
            UI.log(`[VAD] Speech end — ${silence.toFixed(0)} ms silence`);
          }
        }
      }
    };
    UI.log("Microphone active at 16 kHz. Speak now!");
  }

  stop() {
    this.running = false;
    this._authSent = false;
    if (this._setupTimer) { clearTimeout(this._setupTimer); this._setupTimer = null; }
    this._ready?.reject?.(new Error("Session stopped"));
    this._ready = null;
    this.stopAllAudio();
    this.ws?.close(); this.ws = null;
    this.workletNode?.disconnect(); this.workletNode = null;
    this.stream?.getTracks().forEach(t => t.stop()); this.stream = null;
    this.micCtx?.close(); this.micCtx = null;
    this.playCtx?.close(); this.playCtx = null;
    this.tVadEnd = null; this.tSpeechEnd = null; this.tFirstChunk = null; this.tPlayStart = null;
    this.vadArmed = false; this.vadSpeechStart = null; this.vadSilenceStart = null; this.vadFired = false; this.vadCooldown = 0;
    UI.setStatus("", "Ready");
    UI.setButton("Start Conversation", "btn-start", false);
    UI.log("Session ended.");
  }
}

const voiceSystem = new VoiceSystem();

/**
 * Start a voice session.
 * @param {string} [url]        — WebSocket base URL (e.g. "ws://localhost:3001")
 * @param {string} [mode]       — Mode query param (e.g. "interview")
 * @param {object} [authConfig] — { token, sessionId, blueprint, traceId }
 */
export function startVoiceSession(url, mode, authConfig) {
  if (url) voiceSystem.baseUrl = url;
  if (mode) voiceSystem.mode = mode;
  if (authConfig) voiceSystem.authConfig = authConfig;
  return voiceSystem.start();
}

export function stopVoiceSession() {
  voiceSystem.stop();
}

export function onVoiceResponse(cb) {
  voiceSystem.registerResponseCallback(cb);
}

export function offVoiceResponse(cb) {
  voiceSystem.unregisterResponseCallback(cb);
}

export function onMicLevel(cb) {
  voiceSystem.registerMicLevelCallback(cb);
}

export function offMicLevel(cb) {
  voiceSystem.unregisterMicLevelCallback(cb);
}

export const isRunning = () => voiceSystem.running;
