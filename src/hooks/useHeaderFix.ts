import { useEffect, useRef } from 'react'

/**
 * Hook to detect and fix iOS PWA header disappearing bug
 * This monitors the header visibility and forces re-render if needed
 */
export const useHeaderFix = () => {
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const fixAttemptCountRef = useRef(0)
  const MAX_FIX_ATTEMPTS = 3

  useEffect(() => {
    // Only run on iOS in standalone mode
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches

    if (!isIOS || !isStandalone) {
      return
    }

    console.log('[HeaderFix] iOS PWA detected, monitoring header visibility')

    const checkAndFixHeader = () => {
      const header = document.querySelector('header')

      if (!header) {
        console.warn('[HeaderFix] Header element not found')
        return
      }

      const rect = header.getBoundingClientRect()
      const isVisible = rect.top >= 0 && rect.top < 100 && rect.height > 0

      if (!isVisible && fixAttemptCountRef.current < MAX_FIX_ATTEMPTS) {
        console.warn('[HeaderFix] Header not visible, attempting fix...')
        fixAttemptCountRef.current += 1

        // Multiple fix strategies

        // Strategy 1: Force repaint
        header.style.display = 'none'
        header.offsetHeight // Force reflow
        header.style.display = ''

        // Strategy 2: Reset position
        window.scrollTo(0, 0)

        // Strategy 3: Re-apply transform
        const currentTransform = header.style.transform
        header.style.transform = 'translate3d(0,0,0)'
        setTimeout(() => {
          header.style.transform = currentTransform || 'translate3d(0,0,0)'
        }, 50)

        console.log('[HeaderFix] Fix applied, attempt:', fixAttemptCountRef.current)
      } else if (isVisible) {
        // Reset counter if header is visible
        fixAttemptCountRef.current = 0
      }
    }

    // Check header visibility periodically
    checkIntervalRef.current = setInterval(checkAndFixHeader, 5000)

    // Also check on visibility change (app coming back from background)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log('[HeaderFix] App visible again, checking header')
        setTimeout(checkAndFixHeader, 500)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Check on scroll events
    const handleScroll = () => {
      if (window.scrollY === 0) {
        checkAndFixHeader()
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })

    // Initial check
    setTimeout(checkAndFixHeader, 1000)

    return () => {
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current)
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])
}
