import { useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { getDeviceType, getUTMParams } from '../constants/quizContent';

export interface QuizSessionData {
  sessionId: string;
  businessType?: string;
  teamSize?: string;
  question3Answer?: boolean;
  question4Answer?: boolean;
  question5Answer?: boolean;
  question6Answer?: boolean;
  question7Answer?: boolean;
  question8Answer?: boolean;
  question9Answer?: boolean;
  question10Answer?: boolean;
  noCount?: number;
  resultType?: 'critical' | 'warning' | 'good';
  videoWatched?: boolean;
  videoWatchDuration?: number;
  convertedToSignup?: boolean;
  lastStepReached?: number;
}

export function useQuizPersistence() {
  const initQuizSession = useCallback(async (sessionId: string): Promise<boolean> => {
    try {
      const utmParams = getUTMParams();
      const deviceType = getDeviceType();

      const { data, error } = await supabase.rpc('init_quiz_session', {
        p_session_id: sessionId,
        p_user_ip: null,
        p_user_agent: navigator.userAgent,
        p_referrer: document.referrer || null,
        p_device_type: deviceType,
        p_utm_source: utmParams.utm_source || null,
        p_utm_medium: utmParams.utm_medium || null,
        p_utm_campaign: utmParams.utm_campaign || null,
        p_utm_content: utmParams.utm_content || null,
      });

      if (error) {
        console.error('Error initializing quiz session:', error);
        return false;
      }

      if (data && !data.success) {
        console.error('Quiz session init failed:', data.error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Exception in initQuizSession:', error);
      return false;
    }
  }, []);

  const updateQuizResponse = useCallback(
    async (sessionId: string, data: Partial<QuizSessionData>): Promise<boolean> => {
      try {
        const { data: result, error } = await supabase.rpc('update_quiz_session', {
          p_session_id: sessionId,
          p_business_type: data.businessType || null,
          p_team_size: data.teamSize || null,
          p_question_3_answer: data.question3Answer ?? null,
          p_question_4_answer: data.question4Answer ?? null,
          p_question_5_answer: data.question5Answer ?? null,
          p_question_6_answer: data.question6Answer ?? null,
          p_question_7_answer: data.question7Answer ?? null,
          p_question_8_answer: data.question8Answer ?? null,
          p_question_9_answer: data.question9Answer ?? null,
          p_question_10_answer: data.question10Answer ?? null,
          p_no_count: data.noCount ?? null,
          p_result_type: data.resultType || null,
          p_last_step_reached: data.lastStepReached ?? null,
        });

        if (error) {
          console.error('Error updating quiz response:', error);
          return false;
        }

        if (result && !result.success) {
          console.error('Quiz update failed:', result.error);
          return false;
        }

        return true;
      } catch (error) {
        console.error('Exception in updateQuizResponse:', error);
        return false;
      }
    },
    []
  );

  const markQuizCompleted = useCallback(async (sessionId: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.rpc('mark_quiz_completed', {
        p_session_id: sessionId,
      });

      if (error) {
        console.error('Error marking quiz as completed:', error);
        return false;
      }

      if (data && !data.success) {
        console.error('Quiz completion failed:', data.error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Exception in markQuizCompleted:', error);
      return false;
    }
  }, []);

  const markVideoWatched = useCallback(
    async (sessionId: string, duration?: number): Promise<boolean> => {
      try {
        const { data, error } = await supabase.rpc('mark_quiz_video_watched', {
          p_session_id: sessionId,
          p_duration: duration ?? null,
        });

        if (error) {
          console.error('Error marking video as watched:', error);
          return false;
        }

        if (data && !data.success) {
          console.error('Video watched marking failed:', data.error);
          return false;
        }

        return true;
      } catch (error) {
        console.error('Exception in markVideoWatched:', error);
        return false;
      }
    },
    []
  );

  const markConverted = useCallback(async (sessionId: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.rpc('mark_quiz_converted', {
        p_session_id: sessionId,
      });

      if (error) {
        console.error('Error marking as converted:', error);
        return false;
      }

      if (data && !data.success) {
        console.error('Conversion marking failed:', data.error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Exception in markConverted:', error);
      return false;
    }
  }, []);

  return {
    initQuizSession,
    updateQuizResponse,
    markQuizCompleted,
    markVideoWatched,
    markConverted,
  };
}
