// ─────────────────────────────────────────────────────────────────────────────
// Browser Speech Recognizer — Phase 1 (Early Response Trigger)
//
// Wraps the Web Speech API (SpeechRecognition / webkitSpeechRecognition) to
// produce in-browser partial transcripts while the user speaks. These partials
// are fed into partial-transcript-processor to decide when to trigger the
// pipeline BEFORE silence is detected.
//
// Falls back silently if the Web Speech API is unavailable (Firefox, Safari).
// The full pipeline still runs via batch STT — this is additive-only.
// ─────────────────────────────────────────────────────────────────────────────

export interface PartialTranscriptEvent {
  text: string;
  isFinal: boolean;
  confidence: number;
}

// Web Speech API types — use any-casted interfaces to avoid missing lib declarations
// across different TypeScript/lib.dom.d.ts versions.
interface WSRResult    { transcript: string; confidence: number; }
interface WSRResultList { length: number; [index: number]: { isFinal: boolean; length: number; [idx: number]: WSRResult }; }
interface WSREvent     { resultIndex: number; results: WSRResultList; }
interface WSRErrorEvent{ error: string; }
interface WSRInstance  {
  continuous: boolean; interimResults: boolean; lang: string; maxAlternatives: number;
  onresult:   ((e: WSREvent)      => void) | null;
  onerror:    ((e: WSRErrorEvent) => void) | null;
  onend:      (() => void) | null;
  start(): void; stop(): void; abort(): void;
}

// ─── BrowserSpeechRecognizer ──────────────────────────────────────────────────

export class BrowserSpeechRecognizer {
  private recognition: WSRInstance | null = null;
  private _isListening   = false;
  private _currentPartial = '';

  onPartial?: (event: PartialTranscriptEvent) => void;
  onFinal?:   (event: PartialTranscriptEvent) => void;
  onError?:   (error: string) => void;

  get isActive(): boolean { return this._isListening; }
  get currentPartial(): string { return this._currentPartial; }

  /** Returns true if Web Speech API is available in this browser. */
  static isSupported(): boolean {
    return typeof window !== 'undefined' && (
      'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
    );
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  start(): void {
    if (this._isListening || !BrowserSpeechRecognizer.isSupported()) return;

    const Ctor = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    const recognition: WSRInstance = new Ctor();
    recognition.continuous      = true;
    recognition.interimResults  = true;
    recognition.lang            = 'en-US';
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: WSREvent) => {
      let interimText = '';
      let finalText   = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text   = result[0].transcript;
        if (result.isFinal) {
          finalText += text;
        } else {
          interimText += text;
        }
      }

      if (finalText.trim()) {
        this._currentPartial = '';
        this.onFinal?.({
          text:       finalText.trim(),
          isFinal:    true,
          confidence: event.results[event.resultIndex]?.[0]?.confidence ?? 0.85,
        });
      } else if (interimText.trim()) {
        this._currentPartial = interimText.trim();
        this.onPartial?.({ text: interimText.trim(), isFinal: false, confidence: 0 });
      }
    };

    recognition.onerror = (event: WSRErrorEvent) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        this.onError?.(event.error);
      }
    };

    recognition.onend = () => {
      // Auto-restart if we're still in listening mode (recognition stops on its own sometimes)
      if (this._isListening) {
        try { recognition.start(); } catch { /* restart failed — recognition ended */ }
      }
    };

    this.recognition   = recognition;
    this._isListening  = true;
    this._currentPartial = '';

    try {
      recognition.start();
    } catch { /* start may throw if already started */ }
  }

  stop(): void {
    this._isListening    = false;
    this._currentPartial = '';
    if (this.recognition) {
      try { this.recognition.stop(); } catch { /* already stopped */ }
      this.recognition = null;
    }
  }

  /** Abort mid-utterance without emitting a final event. */
  abort(): void {
    this._isListening    = false;
    this._currentPartial = '';
    if (this.recognition) {
      try { this.recognition.abort(); } catch { }
      this.recognition = null;
    }
  }

  destroy(): void {
    this.abort();
  }
}
