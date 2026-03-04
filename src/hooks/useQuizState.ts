import { useState, useEffect, useCallback } from 'react';
import { useQuizPersistence } from './useQuizPersistence';
import { calculateResultType } from '../constants/quizContent';

const SESSION_STORAGE_KEY = 'quiz_session_id';

export interface QuizState {
  sessionId: string;
  currentStep: number;
  businessType?: string;
  teamSize?: string;
  answers: {
    [key: number]: boolean;
  };
  noCount: number;
  resultType?: 'critical' | 'warning' | 'good';
}

export function useQuizState() {
  const [state, setState] = useState<QuizState>({
    sessionId: '',
    currentStep: 1,
    answers: {},
    noCount: 0,
  });

  const [isInitialized, setIsInitialized] = useState(false);
  const persistence = useQuizPersistence();

  useEffect(() => {
    let sessionId = sessionStorage.getItem(SESSION_STORAGE_KEY);

    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem(SESSION_STORAGE_KEY, sessionId);
      persistence.initQuizSession(sessionId);
    }

    setState((prev) => ({ ...prev, sessionId }));
    setIsInitialized(true);
  }, [persistence]);

  const goToStep = useCallback((step: number) => {
    setState((prev) => ({ ...prev, currentStep: step }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const nextStep = useCallback(() => {
    setState((prev) => ({ ...prev, currentStep: prev.currentStep + 1 }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const prevStep = useCallback(() => {
    setState((prev) => {
      if (prev.currentStep > 1) {
        return { ...prev, currentStep: prev.currentStep - 1 };
      }
      return prev;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setBusinessType = useCallback(
    (businessType: string) => {
      setState((prev) => ({ ...prev, businessType }));
      persistence.updateQuizResponse(state.sessionId, {
        businessType,
        lastStepReached: 1,
      });
    },
    [state.sessionId, persistence]
  );

  const setTeamSize = useCallback(
    (teamSize: string) => {
      setState((prev) => ({ ...prev, teamSize }));
      persistence.updateQuizResponse(state.sessionId, {
        teamSize,
        lastStepReached: 2,
      });
    },
    [state.sessionId, persistence]
  );

  const setAnswer = useCallback(
    (questionNumber: number, answer: boolean) => {
      setState((prev) => {
        const newAnswers = { ...prev.answers, [questionNumber]: answer };
        const noCount = Object.values(newAnswers).filter((a) => a === true).length;

        const updateKey = `question${questionNumber}Answer` as
          | 'question3Answer'
          | 'question4Answer'
          | 'question5Answer'
          | 'question6Answer'
          | 'question7Answer'
          | 'question8Answer'
          | 'question9Answer'
          | 'question10Answer';

        persistence.updateQuizResponse(state.sessionId, {
          [updateKey]: answer,
          noCount,
          lastStepReached: questionNumber,
        });

        return {
          ...prev,
          answers: newAnswers,
          noCount,
        };
      });
    },
    [state.sessionId, persistence]
  );

  const calculateResult = useCallback(() => {
    const resultType = calculateResultType(state.noCount);
    setState((prev) => ({ ...prev, resultType }));

    persistence.updateQuizResponse(state.sessionId, {
      resultType,
      noCount: state.noCount,
      lastStepReached: 11,
    });

    return resultType;
  }, [state.noCount, state.sessionId, persistence]);

  const markVideoWatched = useCallback(
    (duration?: number) => {
      persistence.markVideoWatched(state.sessionId, duration);
      persistence.updateQuizResponse(state.sessionId, {
        lastStepReached: 12,
      });
    },
    [state.sessionId, persistence]
  );

  const markCompleted = useCallback(() => {
    persistence.markQuizCompleted(state.sessionId);
  }, [state.sessionId, persistence]);

  const markConverted = useCallback(() => {
    persistence.markConverted(state.sessionId);
  }, [state.sessionId, persistence]);

  return {
    state,
    isInitialized,
    goToStep,
    nextStep,
    prevStep,
    setBusinessType,
    setTeamSize,
    setAnswer,
    calculateResult,
    markVideoWatched,
    markCompleted,
    markConverted,
  };
}
