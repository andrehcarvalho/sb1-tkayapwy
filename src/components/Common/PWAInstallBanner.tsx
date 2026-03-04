import React, { useState, useEffect } from 'react';
import { X, Share, Menu, Smartphone, Zap } from 'lucide-react';
import { detectDevice } from '../../utils/deviceDetection';
import { saveTargetUrl } from '../../utils/pwaInstallUrl';

interface PWAInstallBannerProps {
  onClose?: () => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ onClose }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const device = detectDevice();

  useEffect(() => {
    setIsAnimating(true);
    const timer = setTimeout(() => setIsVisible(true), 50);

    saveTargetUrl();

    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => {
      setIsAnimating(false);
      onClose?.();
    }, 300);
  };

  const platformText = device.isIOS ? 'iPhone' : 'Android';
  const ShareIcon = device.isIOS ? Share : Menu;

  if (!isAnimating) return null;

  return (
    <>
      <div
        className={`fixed inset-0 bg-black transition-opacity duration-300 z-[120] ${
          isVisible ? 'opacity-50' : 'opacity-0'
        }`}
        onClick={handleClose}
      />

      <div
        className={`fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl z-[120] transition-transform duration-300 ease-out ${
          isVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ maxWidth: '100vw' }}
      >
        <div className="relative p-6 pb-8">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Adicionar Kllino
            </h2>
            <p className="text-gray-600">
              Acesse mais rápido no seu {platformText}
            </p>
          </div>

          <div className="flex gap-4 mb-6">
            <div className="flex items-center gap-2 bg-purple-50 px-4 py-2 rounded-lg flex-1">
              <Zap className="w-5 h-5 text-purple-600" />
              <span className="text-sm font-medium text-purple-900">Acesso rápido</span>
            </div>
            <div className="flex items-center gap-2 bg-purple-50 px-4 py-2 rounded-lg flex-1">
              <Smartphone className="w-5 h-5 text-purple-600" />
              <span className="text-sm font-medium text-purple-900">Experiência nativa</span>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Como instalar
            </h3>

            {device.isIOS ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                    1
                  </div>
                  <div className="flex items-center gap-2 flex-1">
                    <p className="text-gray-700">
                      Toque no botão compartilhar
                    </p>
                    <Share className="w-5 h-5 text-blue-500" />
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                    2
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-700">
                      Selecione "Adicionar à Tela Inicial"
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                    3
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-700">
                      Toque em "Adicionar"
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                    1
                  </div>
                  <div className="flex items-center gap-2 flex-1">
                    <p className="text-gray-700">
                      Toque no menu
                    </p>
                    <Menu className="w-5 h-5 text-gray-600" />
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                    2
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-700">
                      Selecione "Instalar aplicativo" ou "Adicionar à tela inicial"
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                    3
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-700">
                      Toque em "Instalar"
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
