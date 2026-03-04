const INSTALL_URL_KEY = 'pwa_target_url';
const PWA_REDIRECTED_KEY = 'pwa_has_redirected';

export function isPWAMode(): boolean {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isIOSStandalone = (window.navigator as any).standalone === true;
  const isAndroidApp = document.referrer.includes('android-app://');

  return isStandalone || isIOSStandalone || isAndroidApp;
}

export function shouldSaveUrl(path: string): boolean {
  return path.startsWith('/portal/') || path.startsWith('/book/');
}

export function saveTargetUrl(url?: string) {
  try {
    const urlToSave = url || window.location.href;
    const currentPath = new URL(urlToSave).pathname;

    if (shouldSaveUrl(currentPath)) {
      localStorage.setItem(INSTALL_URL_KEY, urlToSave);
      console.log('[PWA Deep Link] URL salva:', urlToSave);
      return true;
    }
  } catch (e) {
    console.error('[PWA Deep Link] Erro ao salvar URL:', e);
  }
  return false;
}

export function getSavedTargetUrl(): string | null {
  try {
    return localStorage.getItem(INSTALL_URL_KEY);
  } catch (e) {
    console.error('[PWA Deep Link] Erro ao recuperar URL:', e);
    return null;
  }
}

export function clearSavedUrl() {
  try {
    localStorage.removeItem(INSTALL_URL_KEY);
    console.log('[PWA Deep Link] URL limpa');
  } catch (e) {
    console.error('[PWA Deep Link] Erro ao limpar URL:', e);
  }
}

export function hasRedirectedThisSession(): boolean {
  try {
    return sessionStorage.getItem(PWA_REDIRECTED_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function markAsRedirected() {
  try {
    sessionStorage.setItem(PWA_REDIRECTED_KEY, 'true');
    console.log('[PWA Deep Link] Sessão marcada como redirecionada');
  } catch (e) {
    console.error('[PWA Deep Link] Erro ao marcar redirecionamento:', e);
  }
}

export function shouldRedirectToPWATarget(): boolean {
  if (!isPWAMode()) {
    console.log('[PWA Deep Link] Não está em modo PWA');
    return false;
  }

  if (hasRedirectedThisSession()) {
    console.log('[PWA Deep Link] Já redirecionou nesta sessão');
    return false;
  }

  const savedUrl = getSavedTargetUrl();
  if (!savedUrl) {
    console.log('[PWA Deep Link] Nenhuma URL salva');
    return false;
  }

  try {
    const targetUrl = new URL(savedUrl);
    const currentPath = window.location.pathname;

    if (currentPath === targetUrl.pathname) {
      console.log('[PWA Deep Link] Já está na URL correta');
      return false;
    }

    if (currentPath === '/' || currentPath === '/login') {
      console.log('[PWA Deep Link] Deve redirecionar de', currentPath, 'para', targetUrl.pathname);
      return true;
    }
  } catch (e) {
    console.error('[PWA Deep Link] Erro ao verificar redirecionamento:', e);
  }

  return false;
}
