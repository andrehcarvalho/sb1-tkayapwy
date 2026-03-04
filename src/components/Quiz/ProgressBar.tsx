import React from 'react';
import { TOTAL_STEPS } from '../../constants/quizContent';

interface ProgressBarProps {
  currentStep: number;
}

export function ProgressBar({ currentStep }: ProgressBarProps) {
  const progress = (currentStep / TOTAL_STEPS) * 100;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-white shadow-sm">
      <div className="relative h-3 bg-gray-200">
        <div
          className="absolute top-0 left-0 h-full bg-gradient-to-r from-pink-400 to-rose-500 transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="px-4 py-2 text-center">
        <span className="text-sm font-medium text-gray-600">
          Passo {currentStep} de {TOTAL_STEPS}
        </span>
      </div>
    </div>
  );
}
