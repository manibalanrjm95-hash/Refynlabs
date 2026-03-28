import React, { useRef, useEffect } from 'react';

/**
 * TranscriptPanel.jsx
 *
 * Displays the conversation transcript as a series of vertically stacked
 * text bubbles, adhering to the "minimal text transcript display" requirement.
 * - Differentiates between 'user' and 'ai' messages.
 * - Automatically scrolls to the latest message for a smooth conversational flow.
 * - Avoids cluttered UI elements, presenting the conversation cleanly.
 */
export function TranscriptPanel({ transcript }) {
    const endOfMessagesRef = useRef(null);

    // Effect to scroll to the bottom whenever the transcript updates
    useEffect(() => {
        endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript]);

    if (!transcript || transcript.length === 0) {
        return (
            <div className="flex items-center justify-center h-full">
                <p className="text-gray-500 text-lg">Press the microphone to start</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {transcript.map((message) => (
                <div
                    key={message.id}
                    className={`flex flex-col ${message.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                >
                    <div
                        className={`max-w-prose p-3 rounded-2xl text-white ${message.role === 'user'
                                ? 'bg-blue-600 rounded-br-none'
                                : 'bg-gray-800 rounded-bl-none'
                            }`}
                    >
                        <p className="text-base leading-relaxed">{message.content}</p>
                    </div>
                </div>
            ))}
            <div ref={endOfMessagesRef} />
        </div>
    );
}