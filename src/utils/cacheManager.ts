const APP_VERSION = '2.2.0'
const VERSION_KEY = 'app_version'

export const checkAndClearOldCache = async () => {
  try {
    const savedVersion = localStorage.getItem(VERSION_KEY)

    console.log('[CacheManager] Current version:', APP_VERSION)
    console.log('[CacheManager] Saved version:', savedVersion)

    if (savedVersion !== APP_VERSION) {
      console.log('[CacheManager] Version mismatch detected, clearing cache...')

      if ('caches' in window) {
        const cacheNames = await caches.keys()
        console.log('[CacheManager] Found caches:', cacheNames)

        await Promise.all(
          cacheNames.map(async (cacheName) => {
            console.log('[CacheManager] Deleting cache:', cacheName)
            return caches.delete(cacheName)
          })
        )
      }

      localStorage.setItem(VERSION_KEY, APP_VERSION)
      console.log('[CacheManager] Cache cleared, version updated')

      return true
    }

    console.log('[CacheManager] Version matches, no cache clear needed')
    return false
  } catch (error) {
    console.error('[CacheManager] Error checking cache:', error)
    return false
  }
}

export const manualClearCache = async (options: { clearAuth?: boolean } = {}) => {
  try {
    console.log('[CacheManager] Manual cache clear initiated', options)

    if ('caches' in window) {
      const cacheNames = await caches.keys()
      await Promise.all(cacheNames.map((name) => caches.delete(name)))
      console.log('[CacheManager] All caches deleted')
    }

    if (options.clearAuth) {
      localStorage.clear()
      console.log('[CacheManager] localStorage cleared (including auth)')
    } else {
      const authKeys = Object.keys(localStorage).filter(
        (key) => key.startsWith('sb-') || key === 'staff_portal_token'
      )

      const preservedData: Record<string, string> = {}
      authKeys.forEach((key) => {
        const value = localStorage.getItem(key)
        if (value) preservedData[key] = value
      })

      localStorage.clear()

      Object.entries(preservedData).forEach(([key, value]) => {
        localStorage.setItem(key, value)
      })

      console.log('[CacheManager] localStorage cleared (auth tokens preserved)', authKeys)
    }

    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((reg) => reg.unregister()))
      console.log('[CacheManager] Service workers unregistered')
    }

    return true
  } catch (error) {
    console.error('[CacheManager] Error clearing cache:', error)
    return false
  }
}

export const getAppVersion = () => APP_VERSION
