import React from 'react';

/**
 * WaveformVisualizer.jsx
 *
 * Renders visual feedback based on the conversation state, as per the spec.
 * - Shows a subtle waveform animation when the microphone is active (`listening`, `recording`).
 *   The height of the bars is driven by the `volume` prop from the `useInterview` hook.
 * - Shows a "glow" animation when the AI is speaking (`ai-speaking`).
 * This provides clear, non-intrusive feedback to the user about the system's state.
 */
export function WaveformVisualizer({ state, volume }) {
    const isListening = state === 'listening' || state === 'recording';
    const isSpeaking = state === 'ai-speaking';

    // Scale the raw volume (0-1) to a visible height for the bars
    const barHeight = isListening ? Math.max(2, volume * 100) : 2;

    return (
        <div className="relative w-64 h-24 flex items-center justify-center">
            {/* AI Speaking Glow: A blurred, pulsing circle */}
            {isSpeaking && (
                <div className="absolute inset-0 rounded-full bg-blue-500/20 blur-2xl animate-pulse" />
            )}

            {/* User Speaking Waveform: A simple 3-bar visualizer */}
            {isListening && (
                <div className="flex items-center justify-center space-x-1 h-full">
                    <div
                        className="w-2 bg-gray-400 rounded-full transition-all duration-75"
                        style={{ height: `${barHeight * 0.6}px` }}
                    />
                    <div
                        className="w-2 bg-gray-300 rounded-full transition-all duration-75"
                        style={{ height: `${barHeight}px` }}
                    />
                    <div
                        className="w-2 bg-gray-400 rounded-full transition-all duration-75"
                        style={{ height: `${barHeight * 0.6}px` }}
                    />
                </div>
            )}
        </div>
    );
}