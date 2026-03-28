/**
 * RefynLabs Voice-Core UI Library (React-Compatible)
 * This version of the library is designed for integration into React/Next.js.
 * It removes all direct DOM manipulation to prevent interference with React's virtual DOM.
 * All status and log updates are redirected to the console or can be handled via callbacks.
 */

export const UI = {
  setStatus(state, text) {
    console.log(`[VoiceCore Status] ${state}: ${text}`);
    // No-op: React component handles this state
  },

  log(msg) {
    console.log(`[VoiceCore Log] ${msg}`);
    // No-op: React component handles logging via onVoiceResponse or internal state
  },

  setButton(text, className, disabled = false) {
    console.log(`[VoiceCore Button] ${text} (${className}) disabled=${disabled}`);
    // No-op: React component handles button state
  }
};
