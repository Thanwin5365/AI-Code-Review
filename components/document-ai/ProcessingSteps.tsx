"use client";

import { useEffect, useState } from "react";

interface ProcessingStepsProps {
  uploaded: boolean;
}

const steps = [
  "Document Uploaded",
  "File Validation",
  "Text Extraction",
  "Document Detection",
  "AI Analysis",
  "Risk Analysis",
  "Report Generation",
];

export default function ProcessingSteps({ uploaded }: ProcessingStepsProps) {
  const [currentStep, setCurrentStep] = useState(-1);

  useEffect(() => {
    if (!uploaded) {
      setCurrentStep(-1);
      return;
    }

    let step = 0;

    const interval = setInterval(() => {
      setCurrentStep(step);
      step++;

      if (step > steps.length) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [uploaded]);

  return (
    <div className="mt-6 rounded-xl bg-[#0F172A] p-5">
      <h3 className="text-xl font-semibold text-white mb-4">AI Processing</h3>

      <div className="space-y-3">
        {steps.map((step, index) => (
          <div key={step} className="flex items-center gap-3">
            {currentStep > steps.length - 1 ? (
              <span className="text-green-400">✔</span>
            ) : index < currentStep ? (
              <span className="text-green-400">✔</span>
            ) : index === currentStep ? (
              <span className="text-yellow-400 animate-pulse">⏳</span>
            ) : (
              <span className="text-gray-500">⬜</span>
            )}
            <span className="text-white">{step}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
