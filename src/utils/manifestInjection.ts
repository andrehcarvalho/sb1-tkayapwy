/**
 * Injects a dynamic manifest into the page based on the current path
 * This allows PWA installations to start at specific URLs instead of always at root
 */
export function injectDynamicManifest(targetPath?: string): void {
  try {
    const path = targetPath || window.location.pathname;

    // Only inject dynamic manifest for specific routes that need it
    const allowedRoutes = ['/login', '/book/', '/portal/'];
    const shouldInject = allowedRoutes.some(route => path.includes(route));

    if (path === '/' || !shouldInject) {
      return;
    }

    // Remove existing static manifest
    const existingManifest = document.querySelector('link[rel="manifest"]');
    if (existingManifest) {
      existingManifest.remove();
    }

    // Create and inject dynamic manifest link
    const manifestUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/dynamic-manifest?target=${encodeURIComponent(path)}`;

    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = manifestUrl;
    link.crossOrigin = 'use-credentials';
    document.head.appendChild(link);

    // Add iOS-specific meta tags for better PWA experience
    updateIOSMetaTags(path);

    console.log('[Manifest Injection] Dynamic manifest injected for path:', path);
  } catch (error) {
    console.error('[Manifest Injection] Failed to inject dynamic manifest:', error);
  }
}

/**
 * Updates iOS-specific meta tags to customize the app appearance
 */
function updateIOSMetaTags(path: string): void {
  // Set custom app title for iOS based on route
  let appTitle = 'Kllino';
  if (path.includes('/portal/')) {
    appTitle = 'Portal Kllino';
  } else if (path.includes('/login')) {
    appTitle = 'Kllino Login';
  } else if (path.includes('/book/')) {
    appTitle = 'Agendamento Kllino';
  }

  let appleTitleTag = document.querySelector('meta[name="apple-mobile-web-app-title"]') as HTMLMetaElement;
  if (!appleTitleTag) {
    appleTitleTag = document.createElement('meta');
    appleTitleTag.name = 'apple-mobile-web-app-title';
    document.head.appendChild(appleTitleTag);
  }
  appleTitleTag.content = appTitle;

  // Ensure apple-mobile-web-app-capable is set
  let appleCapableTag = document.querySelector('meta[name="apple-mobile-web-app-capable"]') as HTMLMetaElement;
  if (!appleCapableTag) {
    appleCapableTag = document.createElement('meta');
    appleCapableTag.name = 'apple-mobile-web-app-capable';
    document.head.appendChild(appleCapableTag);
  }
  appleCapableTag.content = 'yes';
}

/**
 * Removes the dynamic manifest and restores the static one
 * Used when navigating away from specific routes
 */
export function removeDynamicManifest(): void {
  try {
    const existingManifest = document.querySelector('link[rel="manifest"]');
    if (existingManifest) {
      existingManifest.remove();
    }

    // Restore static manifest
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/manifest.webmanifest';
    document.head.appendChild(link);

    console.log('[Manifest Injection] Static manifest restored');
  } catch (error) {
    console.error('[Manifest Injection] Failed to restore static manifest:', error);
  }
}
