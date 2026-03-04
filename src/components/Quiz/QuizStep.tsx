import React, { ReactNode } from 'react';

interface QuizStepProps {
  children: ReactNode;
  className?: string;
}

export function QuizStep({ children, className = '' }: QuizStepProps) {
  return (
    <div
      className={`min-h-screen w-full bg-gradient-to-b from-pink-50 via-white to-rose-50 px-4 py-24 ${className}`}
      style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 2rem)',
      }}
    >
      <div className="mx-auto max-w-2xl">
        {children}
      </div>
    </div>
  );
}
