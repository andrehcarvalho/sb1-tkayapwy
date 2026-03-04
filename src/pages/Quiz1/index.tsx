import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useQuizState } from '../../hooks/useQuizState';
import { ProgressBar } from '../../components/Quiz/ProgressBar';
import { Step1BusinessType } from '../../components/Quiz/Step1BusinessType';
import { Step2TeamSize } from '../../components/Quiz/Step2TeamSize';
import { StepYesNo } from '../../components/Quiz/StepYesNo';
import { Step11Result } from '../../components/Quiz/Step11Result';
import { Step12Video } from '../../components/Quiz/Step12Video';
import { Step13Objections } from '../../components/Quiz/Step13Objections';
import { Step14FinalOffer } from '../../components/Quiz/Step14FinalOffer';
import { YES_NO_QUESTIONS } from '../../constants/quizContent';

export default function Quiz1() {
  const navigate = useNavigate();
  const {
    state,
    isInitialized,
    nextStep,
    prevStep,
    setBusinessType,
    setTeamSize,
    setAnswer,
    calculateResult,
    markVideoWatched,
    markCompleted,
    markConverted,
  } = useQuizState();

  useEffect(() => {
    document.title = 'Quiz - Kllino';

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', '#fce7f3');
    }

    return () => {
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', '#ffffff');
      }
    };
  }, []);

  const handleBusinessTypeSelect = (type: string) => {
    setBusinessType(type);
    setTimeout(() => nextStep(), 300);
  };

  const handleTeamSizeSelect = (size: string) => {
    setTeamSize(size);
    setTimeout(() => nextStep(), 300);
  };

  const handleYesNoAnswer = (questionNumber: number, answer: boolean) => {
    setAnswer(questionNumber, answer);
    setTimeout(() => nextStep(), 300);
  };

  const handleShowResult = () => {
    calculateResult();
    nextStep();
  };

  const handleVideoContinue = () => {
    markVideoWatched();
    nextStep();
  };

  const handleObjectionsContinue = () => {
    nextStep();
  };

  const handleFinalSignup = () => {
    markConverted();
    markCompleted();
    navigate(`/signup?ref=quiz&session=${state.sessionId}`);
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-pink-50 to-white">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-pink-500 border-t-transparent mb-4" />
          <p className="text-gray-600">Preparando seu quiz...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <ProgressBar currentStep={state.currentStep} />

      {state.currentStep > 1 && (
        <button
          onClick={prevStep}
          className="fixed left-4 top-20 z-40 w-10 h-10 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Voltar"
        >
          <ArrowLeft size={20} className="text-gray-600" />
        </button>
      )}

      {state.currentStep === 1 && (
        <Step1BusinessType onSelect={handleBusinessTypeSelect} />
      )}

      {state.currentStep === 2 && (
        <Step2TeamSize onSelect={handleTeamSizeSelect} />
      )}

      {state.currentStep >= 3 && state.currentStep <= 10 && (() => {
        const questionData = YES_NO_QUESTIONS.find((q) => q.step === state.currentStep);
        if (!questionData) return null;

        return (
          <StepYesNo
            question={questionData.question}
            subtitle={questionData.subtitle}
            onAnswer={(answer) => handleYesNoAnswer(state.currentStep, answer)}
          />
        );
      })()}

      {state.currentStep === 11 && state.resultType && (
        <Step11Result
          yesCount={state.noCount}
          resultType={state.resultType}
          onContinue={handleShowResult}
        />
      )}

      {state.currentStep === 11 && !state.resultType && (() => {
        const resultType = calculateResult();
        return (
          <Step11Result
            yesCount={state.noCount}
            resultType={resultType}
            onContinue={handleShowResult}
          />
        );
      })()}

      {state.currentStep === 12 && (
        <Step12Video onContinue={handleVideoContinue} />
      )}

      {state.currentStep === 13 && (
        <Step13Objections onContinue={handleObjectionsContinue} />
      )}

      {state.currentStep === 14 && (
        <Step14FinalOffer onSignup={handleFinalSignup} />
      )}
    </div>
  );
}
