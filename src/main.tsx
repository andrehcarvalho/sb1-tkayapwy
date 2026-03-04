import { StrictMode, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import App from './App.tsx';
import './index.css';
import i18n from './i18n';
import { saveTargetUrl } from './utils/pwaInstallUrl';

console.log('[PWA] main.tsx carregado');

window.addEventListener('beforeinstallprompt', (e) => {
  console.log('[PWA] beforeinstallprompt - salvando URL atual');
  saveTargetUrl();
});

window.addEventListener('appinstalled', () => {
  console.log('[PWA] App instalado com sucesso');
});

// Register service worker and handle updates
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then((registration) => {
        console.log('[SW] Service Worker registered:', registration.scope);

        // Check for updates every 30 seconds
        setInterval(() => {
          registration.update().catch(err => {
            console.log('[SW] Update check failed:', err);
          });
        }, 30000);

        // Handle new service worker waiting to activate
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[SW] New content is available, dispatching event');
              window.dispatchEvent(new Event('pwa-update-available'));
            }
          });
        });
      })
      .catch((error) => {
        console.log('[SW] Service Worker registration failed:', error);
      });
  });
}

const Root = () => {
  const [isInitialized, setIsInitialized] = useState(i18n.isInitialized);

  useEffect(() => {
    if (!isInitialized) {
      i18n.on('initialized', () => {
        setIsInitialized(true);
        document.documentElement.lang = i18n.language;
      });
    } else {
      document.documentElement.lang = i18n.language;
    }

    i18n.on('languageChanged', (lng) => {
      document.documentElement.lang = lng;
    });

    return () => {
      i18n.off('languageChanged');
      i18n.off('initialized');
    };
  }, [isInitialized]);

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <App />
      </I18nextProvider>
    </StrictMode>
  );
};

createRoot(document.getElementById('root')!).render(
  <Root />
);
