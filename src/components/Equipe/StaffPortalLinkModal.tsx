import React, { useState, useEffect } from 'react'
import { X, Link2, Key, Copy, Check, ExternalLink, AlertCircle } from 'lucide-react'
import { Button } from '../ui/Button'

interface StaffPortalLinkModalProps {
  isOpen: boolean
  onClose: () => void
  staffName: string
  portalLink: string
  pin: string
}

export const StaffPortalLinkModal: React.FC<StaffPortalLinkModalProps> = ({
  isOpen,
  onClose,
  staffName,
  portalLink,
  pin
}) => {
  const [linkCopied, setLinkCopied] = useState(false)
  const [pinCopied, setPinCopied] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setLinkCopied(false)
      setPinCopied(false)
    }
  }, [isOpen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen, onClose])

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(portalLink)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    } catch (err) {
      console.error('Erro ao copiar link:', err)
    }
  }

  const handleCopyPin = async () => {
    try {
      await navigator.clipboard.writeText(pin)
      setPinCopied(true)
      setTimeout(() => setPinCopied(false), 2000)
    } catch (err) {
      console.error('Erro ao copiar PIN:', err)
    }
  }

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[1100] p-4"
      onClick={handleBackdropClick}
    >
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Link2 className="h-5 w-5 text-gray-700" />
            <h2 className="text-xl font-semibold text-gray-900">
              Acesso ao Portal
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <span className="font-medium">Profissional:</span> {staffName}
            </p>
            <p className="text-sm text-blue-700 mt-1">
              Envie este link e senha ao profissional para acesso ao portal.
            </p>
          </div>

          {pin === '******' && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <AlertCircle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-yellow-800">Senha já foi gerada anteriormente</p>
                  <p className="text-sm text-yellow-700 mt-1">
                    A senha deste profissional foi criada anteriormente e não pode ser recuperada por questões de segurança.
                    Para obter uma nova senha, use o botão "Alterar PIN".
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center space-x-1">
                <Link2 className="h-4 w-4" />
                <span>Link do Portal</span>
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={portalLink}
                  readOnly
                  className="flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm text-gray-700 cursor-text select-all focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className="flex items-center space-x-1 min-w-[100px]"
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-4 w-4 text-green-600" />
                      <span className="text-green-600">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copiar</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center space-x-1">
                <Key className="h-4 w-4" />
                <span>Senha (PIN)</span>
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={pin}
                  readOnly
                  className={`flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm font-mono text-lg tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    pin === '******' ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 cursor-text select-all'
                  }`}
                  onClick={(e) => {
                    if (pin !== '******') {
                      e.currentTarget.select()
                    }
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPin}
                  disabled={pin === '******'}
                  className="flex items-center space-x-1 min-w-[100px]"
                >
                  {pinCopied ? (
                    <>
                      <Check className="h-4 w-4 text-green-600" />
                      <span className="text-green-600">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copiar</span>
                    </>
                  )}
                </Button>
              </div>
              {pin === '******' && (
                <p className="mt-1 text-xs text-gray-500">
                  Use o botão "Alterar PIN" para gerar uma nova senha
                </p>
              )}
            </div>
          </div>

          {pin !== '******' && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <ExternalLink className="h-4 w-4 text-gray-500 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-gray-600">
                  O profissional poderá acessar o portal usando o link e a senha fornecidos.
                  Certifique-se de enviar ambos de forma segura.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200">
          <Button
            variant="primary"
            onClick={onClose}
          >
            Fechar
          </Button>
        </div>
      </div>
    </div>
  )
}
