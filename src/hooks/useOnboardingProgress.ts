import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { isValidStepId, VALID_ONBOARDING_STEP_IDS } from '../constants/onboardingSteps'

export interface OnboardingStep {
  step_id: string
  completed: boolean
  completed_at: string | null
}

export const useOnboardingProgress = () => {
  const { user } = useAuth()
  const [progress, setProgress] = useState<Record<string, OnboardingStep>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchProgress = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }

    try {
      const { data, error } = await supabase
        .from('onboarding_progress')
        .select('step_id, completed, completed_at')
        .eq('user_id', user.id)
        .in('step_id', VALID_ONBOARDING_STEP_IDS as unknown as string[])

      if (error) {
        console.error('Error fetching onboarding progress:', error)
        setError(error.message)
        setLoading(false)
        return
      }

      const progressMap: Record<string, OnboardingStep> = {}
      data?.forEach((item) => {
        // Double-check validity even though we filtered in the query
        if (isValidStepId(item.step_id)) {
          progressMap[item.step_id] = item
        }
      })

      setProgress(progressMap)
    } catch (err: any) {
      console.error('Error fetching onboarding progress:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchProgress()
  }, [fetchProgress])

  const toggleStep = async (stepId: string, completed: boolean) => {
    if (!user) return

    // Validate step_id before saving
    if (!isValidStepId(stepId)) {
      console.error(`Invalid step_id: ${stepId}. Not saving to database.`)
      setError(`Invalid step ID: ${stepId}`)
      return
    }

    try {
      setProgress((prev) => ({
        ...prev,
        [stepId]: {
          step_id: stepId,
          completed,
          completed_at: completed ? new Date().toISOString() : null,
        },
      }))

      const { error } = await supabase
        .from('onboarding_progress')
        .upsert({
          user_id: user.id,
          step_id: stepId,
          completed,
          completed_at: completed ? new Date().toISOString() : null,
        }, {
          onConflict: 'user_id,step_id'
        })

      if (error) {
        console.error('Error updating onboarding progress:', error)
        await fetchProgress()
        throw error
      }
    } catch (err: any) {
      console.error('Error toggling step:', err)
      setError(err.message)
    }
  }

  const calculateProgress = (totalSteps: number): number => {
    const completedSteps = Object.values(progress).filter((step) => step.completed).length
    return totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0
  }

  const isStepCompleted = (stepId: string): boolean => {
    return progress[stepId]?.completed || false
  }

  return {
    progress,
    loading,
    error,
    toggleStep,
    calculateProgress,
    isStepCompleted,
    refetch: fetchProgress,
  }
}
