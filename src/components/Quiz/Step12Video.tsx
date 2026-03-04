import React from 'react';
import { QuizStep } from './QuizStep';
import { VIDEO_CONFIG } from '../../constants/quizContent';

interface Step12Props {
  onContinue: () => void;
}

export function Step12Video({ onContinue }: Step12Props) {
  return (
    <QuizStep>
      <div className="text-center mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-4">
          {VIDEO_CONFIG.title}
        </h1>
      </div>

      <div className="mb-8">
        <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
          <iframe
            className="absolute top-0 left-0 w-full h-full rounded-2xl shadow-xl"
            src={VIDEO_CONFIG.videoUrl}
            title="Kllino Video"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>

      <button
        onClick={onContinue}
        className="w-full py-6 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200 text-xl font-bold"
      >
        {VIDEO_CONFIG.ctaText}
      </button>
    </QuizStep>
  );
}
