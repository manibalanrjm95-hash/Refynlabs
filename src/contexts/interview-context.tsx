"use client"

import React, { createContext, useContext, useState } from "react"

interface InterviewWizardContextType {
    currentStep: number
    setCurrentStep: (step: number) => void
    maxReachedStep: number
    setMaxReachedStep: (step: number) => void
}

const InterviewWizardContext = createContext<InterviewWizardContextType | undefined>(undefined)

export function InterviewWizardProvider({ children }: { children: React.ReactNode }) {
    const [currentStep, setCurrentStep] = useState(1)
    const [maxReachedStep, setMaxReachedStep] = useState(1) // Tracks the furthest step reached for the tick scenarios

    // Wrapper to auto-update maxReachedStep
    const handleSetStep = (step: number) => {
        setCurrentStep(step)
        if (step > maxReachedStep) {
            setMaxReachedStep(step)
        }
    }

    return (
        <InterviewWizardContext.Provider value={{
            currentStep,
            setCurrentStep: handleSetStep,
            maxReachedStep,
            setMaxReachedStep
        }}>
            {children}
        </InterviewWizardContext.Provider>
    )
}

export function useInterviewWizard() {
    const context = useContext(InterviewWizardContext)
    if (context === undefined) {
        throw new Error("useInterviewWizard must be used within an InterviewWizardProvider")
    }
    return context
}
