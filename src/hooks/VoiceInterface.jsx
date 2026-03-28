import React from 'react';
import { useInterview } from '../hooks/use-interview';
import { TranscriptPanel } from './TranscriptPanel';
import { WaveformVisualizer } from './WaveformVisualizer';
import { Mic, MicOff, Phone } from 'lucide-react'; // Example icons

/**
 * VoiceInterface.jsx
 *
 * This is the main container component for the voice conversation UI.
 * It orchestrates the entire user experience by:
 * 1. Using the `useInterview` hook to manage state and communication.
 * 2. Rendering the transcript, visualizer, and control buttons.
 * 3. Handling user interactions like starting/stopping the session and muting the mic.
 * 4. Adhering to the minimal, dark-theme design specification.
 */
export function VoiceInterface({ sessionId }) {
    const {
        state,
        transcript,
        volume,
        error,
        isMuted,
        startInterview,
        stopInterview,
        toggleMicrophone,
    } = useInterview(sessionId);

    const isSessionActive = state !== 'idle' && state !== 'error';

    const handleMicButtonClick = () => {
        if (isSessionActive) {
            toggleMicrophone();
        } else {
            startInterview();
        }
    };

    return (
        <div className="bg-black text-white w-full h-screen flex flex-col items-center justify-center font-sans">
            <div className="w-full max-w-2xl h-full flex flex-col">
                {/* Transcript Panel occupies the top portion */}
                <div className="flex-grow overflow-y-auto p-4">
                    <TranscriptPanel transcript={transcript} />
                </div>

                {/* Visualizer and Controls are anchored to the bottom */}
                <div className="flex-shrink-0 h-64 flex flex-col items-center justify-end p-8">
                    <WaveformVisualizer state={state} volume={volume} />

                    {error && <p className="text-red-400 mt-4 text-center">{error}</p>}

                    <div className="flex items-center space-x-4 mt-8">
                        {isSessionActive && (
                            <button
                                onClick={stopInterview}
                                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center transition-colors"
                                aria-label="End Session"
                            >
                                <Phone size={28} />
                            </button>
                        )}

                        <button
                            onClick={handleMicButtonClick}
                            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-200 ease-in-out
                                ${isSessionActive ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}
                                ${state === 'recording' ? 'scale-110' : ''}
                            `}
                            aria-label={isSessionActive ? (isMuted ? 'Unmute' : 'Mute') : 'Start Session'}
                        >
                            {isMuted ? <MicOff size={36} /> : <Mic size={36} />}
                        </button>

                        {/* Placeholder to keep the main button centered */}
                        {isSessionActive && <div className="w-16 h-16" />}
                    </div>
                </div>
            </div>
        </div>
    );
}