import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

/**
 * DeepLinkHandler processes the deep_link query parameter
 * when the PWA opens with a custom start_url
 *
 * This enables iOS PWA installations to open at specific URLs
 * instead of always opening at the root path
 */
export function DeepLinkHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      const deepLink = params.get('deep_link');

      if (!deepLink) {
        return;
      }

      // Decode the base64 encoded path
      const decodedPath = atob(deepLink);

      console.log('[DeepLink] Processing deep link:', decodedPath);

      // Remove the deep_link parameter from URL
      params.delete('deep_link');
      const newSearch = params.toString();
      const cleanUrl = location.pathname + (newSearch ? `?${newSearch}` : '');

      // Navigate to the decoded path
      if (decodedPath && decodedPath !== location.pathname) {
        // Use replace to avoid adding to history
        navigate(decodedPath, { replace: true });
        console.log('[DeepLink] Redirected to:', decodedPath);
      } else if (cleanUrl !== location.pathname + location.search) {
        // Just clean the URL if already at the target
        navigate(cleanUrl, { replace: true });
        console.log('[DeepLink] Cleaned URL');
      }
    } catch (error) {
      console.error('[DeepLink] Failed to process deep link:', error);
    }
  }, [location.search, location.pathname, navigate]);

  return null;
}
