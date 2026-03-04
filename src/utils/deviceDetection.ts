export interface DeviceInfo {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  isDesktop: boolean;
  platform: 'ios' | 'android' | 'desktop' | 'other';
}

export const detectDevice = (): DeviceInfo => {
  const userAgent = window.navigator.userAgent.toLowerCase();
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone ||
    document.referrer.includes('android-app://');

  const isIOS = /iphone|ipad|ipod/.test(userAgent);
  const isAndroid = /android/.test(userAgent);
  const isWindowsPhone = /windows phone/.test(userAgent);
  const isMobile = isIOS || isAndroid || isWindowsPhone;
  const isDesktop = !isMobile;

  let platform: 'ios' | 'android' | 'desktop' | 'other' = 'other';
  if (isIOS) platform = 'ios';
  else if (isAndroid) platform = 'android';
  else if (isDesktop) platform = 'desktop';

  return {
    isMobile,
    isIOS,
    isAndroid,
    isStandalone,
    isDesktop,
    platform
  };
};

/**
 * Verifica se o dispositivo é um mobile (Android, iOS, Windows Phone)
 */
export const isMobileDevice = (): boolean => {
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /android|iphone|ipad|ipod|windows phone/.test(userAgent);
};

/**
 * Verifica se o dispositivo é desktop/laptop
 */
export const isDesktopBrowser = (): boolean => {
  return !isMobileDevice();
};

export const shouldShowInstallBanner = (): boolean => {
  const device = detectDevice();
  return device.isMobile && !device.isStandalone;
};
