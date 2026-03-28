// ─────────────────────────────────────────────────────────────────────────────
// Streaming TTS Player — Phases 4, 7, 10
//
// Receives base64 MP3 phrase chunks from /voice/stream SSE and plays them via
// the Web Audio API.
//
// Phase 4 — Parallel TTS decode:
//   While chunk N is playing, chunk N+1 is pre-decoded in parallel.
//   Eliminates decode latency from the gap between phrases.
//
// Phase 7 — Conversational overlap / volume ramp:
//   startOverlap(startVolume, rampMs) — AI starts speaking at low volume
//   while user finishes, then smoothly ramps to full.
//
// Phase 10 — Backpressure & stability:
//   interruptAndReplace() — atomically stops current stream and resets.
//   Rapid interrupts are debounced (50ms minimum gap).
// ─────────────────────────────────────────────────────────────────────────────

export interface AudioChunk {
  sentenceIndex: number;
  text: string;
  audioBase64: string;
}

export type PlayerState = 'idle' | 'playing';

// ─── StreamingTTSPlayer ───────────────────────────────────────────────────────

export class StreamingTTSPlayer {
  private audioContext: AudioContext | null = null;
  private gainNode:     GainNode     | null = null;

  private queue:       AudioChunk[] = [];
  private queuedSentenceIndexes = new Set<number>();
  // Phase 4: pre-decode cache — sentenceIndex → decoding Promise
  private decodeCache: Map<number, Promise<AudioBuffer>> = new Map();

  private isPlaying       = false;
  private currentSource:  AudioBufferSourceNode | null = null;
  private interrupted     = false;
  private lastInterruptMs = 0;   // Phase 10: debounce
  private generation      = 0;

  /** Fired when playback state changes */
  onStateChange?: (state: PlayerState) => void;
  /** Fired at the start of each phrase */
  onPhraseStart?: (index: number, text: string) => void;
  /** Fired when a phrase finishes playing */
  onPhraseEnd?:   (index: number) => void;

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Enqueue a new phrase chunk.
   * Immediately pre-decodes the audio (Phase 4).
   * Starts playback if currently idle.
   */
  async enqueue(chunk: AudioChunk): Promise<void> {
    if (this.interrupted) return;
    if (this.queuedSentenceIndexes.has(chunk.sentenceIndex)) return;
    this.queuedSentenceIndexes.add(chunk.sentenceIndex);
    this._prefetchDecode(chunk);          // Phase 4: start decode now
    this.queue.push(chunk);
    if (!this.isPlaying) {
      await this._playNext();
    }
  }

  /**
   * Stop all audio and clear queue.
   * Debounced — rapid calls within 50ms are collapsed (Phase 10).
   */
  interrupt(): void {
    const now = Date.now();
    if (now - this.lastInterruptMs < 50) return;
    this.lastInterruptMs = now;
    this._doInterrupt();
  }

  /**
   * Phase 10: Atomically interrupt and reset for a new response stream.
   * Unlike interrupt(), this is NOT debounced — use on barge-in.
   */
  interruptAndReplace(): void {
    this._doInterrupt();
  }

  // ── Phase 7: Volume control ────────────────────────────────────────────────

  /** Set gain immediately (0–1). */
  setVolume(level: number): void {
    this._getGain().gain.setValueAtTime(
      Math.max(0, Math.min(1, level)),
      this._getContext().currentTime
    );
  }

  /** Smoothly ramp gain to `target` over `durationMs`. */
  rampToVolume(target: number, durationMs: number): void {
    const ctx = this._getContext();
    this._getGain().gain.linearRampToValueAtTime(
      Math.max(0, Math.min(1, target)),
      ctx.currentTime + durationMs / 1000
    );
  }

  /**
   * Start playback at reduced volume and ramp to full.
   * Call before enqueueing when conversational overlap is active.
   *
   * @param startVolume  Initial gain (0–1), e.g. 0.35
   * @param rampMs       Duration to reach full volume
   */
  startOverlap(startVolume = 0.35, rampMs = 600): void {
    this.setVolume(startVolume);
    this.rampToVolume(1.0, rampMs);
  }

  isBusy(): boolean {
    return this.isPlaying || this.queue.length > 0;
  }

  destroy(): void {
    this._doInterrupt();
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
      this.gainNode     = null;
    }
  }

  // ── Private ────────────────────────────────────────────────────────────────

  private _doInterrupt(): void {
    this.interrupted = true;
    this.queue       = [];
    this.queuedSentenceIndexes.clear();
    this.decodeCache.clear();
    this.generation++;

    if (this.currentSource) {
      try { this.currentSource.stop(); } catch { /* already ended */ }
      this.currentSource = null;
    }

    this.isPlaying   = false;
    this.interrupted = false;
    this.onStateChange?.('idle');
  }

  private _getContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      this.audioContext = new AudioContext();
      this.gainNode     = null;
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
    return this.audioContext;
  }

  private _getGain(): GainNode {
    const ctx = this._getContext();
    if (!this.gainNode) {
      this.gainNode = ctx.createGain();
      this.gainNode.gain.setValueAtTime(1.0, ctx.currentTime);
      this.gainNode.connect(ctx.destination);
    }
    return this.gainNode;
  }

  /** Phase 4: Begin decoding a chunk's audio in the background. */
  private _prefetchDecode(chunk: AudioChunk): void {
    if (this.decodeCache.has(chunk.sentenceIndex)) return;

    const ctx = this._getContext();
    const p   = (async () => {
      const binary = atob(chunk.audioBase64);
      const bytes  = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return ctx.decodeAudioData(bytes.buffer);
    })();

    this.decodeCache.set(chunk.sentenceIndex, p);
  }

  private async _playNext(): Promise<void> {
    if (this.interrupted || this.queue.length === 0) {
      this.isPlaying = false;
      this.onStateChange?.('idle');
      return;
    }

    const chunk = this.queue.shift()!;
    this.queuedSentenceIndexes.delete(chunk.sentenceIndex);
    const generation = this.generation;
    this.isPlaying = true;
    this.onStateChange?.('playing');
    this.onPhraseStart?.(chunk.sentenceIndex, chunk.text);

    // Phase 4: kick off pre-decode for the NEXT chunk while this one plays
    if (this.queue.length > 0) {
      this._prefetchDecode(this.queue[0]);
    }

    try {
      // Use pre-decoded buffer if ready; otherwise decode inline
      let audioBuffer: AudioBuffer;
      const cached = this.decodeCache.get(chunk.sentenceIndex);
      if (cached) {
        audioBuffer = await cached;
        this.decodeCache.delete(chunk.sentenceIndex);
      } else {
        const ctx    = this._getContext();
        const binary = atob(chunk.audioBase64);
        const bytes  = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        audioBuffer  = await ctx.decodeAudioData(bytes.buffer);
      }

      if (this.interrupted || generation !== this.generation) return;

      const ctx = this._getContext();
      await new Promise<void>((resolve) => {
        const source  = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this._getGain());
        source.onended = () => {
          source.disconnect();
          this.currentSource = null;
          this.onPhraseEnd?.(chunk.sentenceIndex);
          resolve();
        };
        this.currentSource = source;
        source.start();
      });
    } catch (err) {
      console.warn(`[StreamingTTS] Playback error for phrase ${chunk.sentenceIndex}:`, err);
    }

    await this._playNext();
  }
}

// ─── SSE stream consumer ──────────────────────────────────────────────────────

/**
 * Consume a /voice/stream SSE response and feed phrase chunks to the player.
 *
 * @param response      fetch() Response from POST /voice/stream
 * @param player        A StreamingTTSPlayer instance
 * @param onTranscript  Called with user STT text + confidence
 * @param onFirstChunk  Called when first audio phrase arrives (Phase 6: cancel thinking cue)
 * @param onDone        Called with final latency metrics
 * @param onError       Called on pipeline error with error code + optional fallback text
 */
export async function consumeStreamingVoice(
  response:      Response,
  player:        StreamingTTSPlayer,
  onTranscript?: (text: string, confidence: number) => void,
  onFirstChunk?: () => void,
  onSentence?:   (text: string, sentenceIndex: number) => void,
  onBeforeFirstSentence?: (text: string) => Promise<void> | void,
  onDone?:       (latencies: Record<string, number>) => void,
  onError?:      (error: string, fallback?: string) => void,
  onEvent?:      (eventType: string, payload?: Record<string, unknown>) => void,
): Promise<void> {
  const reader  = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer    = '';
  let firstChunkFired = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      if (!part.startsWith('data: ')) continue;
      try {
        const event = JSON.parse(part.slice(6));
        onEvent?.('SSE_RECEIVED', { eventType: event.type, payloadSize: part.length });

        switch (event.type) {
          case 'transcript':
            onTranscript?.(event.text, event.confidence ?? 0);
            break;

          case 'sentence':
            onSentence?.(event.text, event.sentenceIndex);
            if (event.audio) {
              // Phase 6: fire onFirstChunk so thinking cue can be cancelled
              if (!firstChunkFired) {
                firstChunkFired = true;
                onFirstChunk?.();
                await onBeforeFirstSentence?.(event.text);
              }
              await player.enqueue({
                sentenceIndex: event.sentenceIndex,
                text:          event.text,
                audioBase64:   event.audio,
              });
            }
            break;

          case 'done':
            onDone?.(event.latencies ?? {});
            return;

          case 'error':
            onError?.(event.error, event.fallback);
            return;
        }
      } catch {
        // Malformed SSE frame — skip silently
      }
    }
  }
}
