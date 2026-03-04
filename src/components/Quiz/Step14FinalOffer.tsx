import React, { useState } from 'react';
import { QuizStep } from './QuizStep';
import { FINAL_OFFER } from '../../constants/quizContent';
import * as Icons from 'lucide-react';
import { Star } from 'lucide-react';

interface Step14Props {
  onSignup: () => void;
}

export function Step14FinalOffer({ onSignup }: Step14Props) {
  const [currentTestimonial, setCurrentTestimonial] = useState(0);

  const nextTestimonial = () => {
    setCurrentTestimonial((prev) =>
      prev === FINAL_OFFER.testimonials.length - 1 ? 0 : prev + 1
    );
  };

  const prevTestimonial = () => {
    setCurrentTestimonial((prev) =>
      prev === 0 ? FINAL_OFFER.testimonials.length - 1 : prev - 1
    );
  };

  return (
    <QuizStep>
      <div className="text-center mb-8">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-3">
          {FINAL_OFFER.title}
        </h1>
        <p className="text-lg text-gray-600">
          {FINAL_OFFER.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-8">
        {FINAL_OFFER.features.map((feature, index) => {
          const IconComponent = Icons[feature.icon as keyof typeof Icons] as any;

          return (
            <div
              key={index}
              className="bg-white p-4 rounded-xl shadow-md text-center"
            >
              <div className="flex justify-center mb-2 text-pink-500">
                {IconComponent && <IconComponent size={28} strokeWidth={2} />}
              </div>
              <h3 className="font-bold text-gray-800 text-sm mb-1">
                {feature.title}
              </h3>
              <p className="text-xs text-gray-600">
                {feature.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
        <h3 className="font-bold text-gray-800 text-lg mb-4 text-center">
          E muito mais...
        </h3>
        <ul className="space-y-3">
          {FINAL_OFFER.moreFeatures.map((feature, index) => (
            <li key={index} className="flex items-start gap-3">
              <Icons.Check className="text-green-500 flex-shrink-0 mt-1" size={20} strokeWidth={3} />
              <span className="text-gray-700">{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-8">
        <h3 className="font-bold text-gray-800 text-xl mb-6 text-center">
          O que nossas clientes dizem:
        </h3>

        <div className="relative">
          <div className="bg-white rounded-2xl shadow-xl p-6 overflow-hidden">
            <div className="flex items-center gap-4 mb-4">
              <img
                src={FINAL_OFFER.testimonials[currentTestimonial].image}
                alt={FINAL_OFFER.testimonials[currentTestimonial].name}
                className="w-16 h-16 rounded-full object-cover"
              />
              <div>
                <h4 className="font-bold text-gray-800">
                  {FINAL_OFFER.testimonials[currentTestimonial].name}
                </h4>
                <p className="text-sm text-gray-600">
                  {FINAL_OFFER.testimonials[currentTestimonial].business}
                </p>
                <div className="flex gap-1 mt-1">
                  {[...Array(FINAL_OFFER.testimonials[currentTestimonial].rating)].map((_, i) => (
                    <Star key={i} size={14} fill="#f59e0b" stroke="#f59e0b" />
                  ))}
                </div>
              </div>
            </div>
            <p className="text-gray-700 italic leading-relaxed">
              "{FINAL_OFFER.testimonials[currentTestimonial].text}"
            </p>
          </div>

          <button
            onClick={prevTestimonial}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 w-10 h-10 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform"
            aria-label="Previous testimonial"
          >
            <Icons.ChevronLeft size={24} className="text-gray-600" />
          </button>

          <button
            onClick={nextTestimonial}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 w-10 h-10 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform"
            aria-label="Next testimonial"
          >
            <Icons.ChevronRight size={24} className="text-gray-600" />
          </button>

          <div className="flex justify-center gap-2 mt-4">
            {FINAL_OFFER.testimonials.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentTestimonial(index)}
                className={`w-2 h-2 rounded-full transition-all ${
                  index === currentTestimonial
                    ? 'bg-pink-500 w-8'
                    : 'bg-gray-300'
                }`}
                aria-label={`Go to testimonial ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>

      <button
        onClick={onSignup}
        className="w-full py-6 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200 text-xl font-bold mb-3"
      >
        {FINAL_OFFER.ctaText}
      </button>

      <p className="text-center text-sm text-gray-600">
        {FINAL_OFFER.guarantee}
      </p>
    </QuizStep>
  );
}
