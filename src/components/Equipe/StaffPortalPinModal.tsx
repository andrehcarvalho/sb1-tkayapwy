import React, { useState, useEffect } from 'react'
import { X, Key, AlertCircle, CheckCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

interface StaffPortalPinModalProps {
  isOpen: boolean
  onClose: () => void
  staffName: string
  staffId: string
  onConfirm: (staffId: string, newPin: string) => Promise<void>
}

export const StaffPortalPinModal: React.FC<StaffPortalPinModalProps> = ({
  isOpen,
  onClose,
  staffName,
  staffId,
  onConfirm
}) => {
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [validationError, setValidationError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setNewPin('')
      setConfirmPin('')
      setError('')
      setValidationError('')
      setLoading(false)
    }
  }, [isOpen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose()
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen, loading, onClose])

  useEffect(() => {
    if (newPin && confirmPin) {
      if (newPin !== confirmPin) {
        setValidationError('As senhas não coincidem')
      } else if (!/^\d{6}$/.test(newPin)) {
        setValidationError('A senha deve conter exatamente 6 dígitos')
      } else {
        setValidationError('')
      }
    } else {
      setValidationError('')
    }
  }, [newPin, confirmPin])

  const handleNewPinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6)
    setNewPin(value)
    setError('')
  }

  const handleConfirmPinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6)
    setConfirmPin(value)
    setError('')
  }

  const isFormValid = () => {
    return (
      newPin.length === 6 &&
      confirmPin.length === 6 &&
      newPin === confirmPin &&
      /^\d{6}$/.test(newPin) &&
      !validationError
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!isFormValid()) {
      setError('Por favor, corrija os erros antes de continuar')
      return
    }

    setLoading(true)
    setError('')

    try {
      await onConfirm(staffId, newPin)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar senha. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      onClose()
    }
  }

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !loading) {
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[1100] p-4"
      onClick={handleBackdropClick}
    >
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Key className="h-5 w-5 text-gray-700" />
            <h2 className="text-xl font-semibold text-gray-900">
              Alterar Senha do Portal
            </h2>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <span className="font-medium">Profissional:</span> {staffName}
            </p>
            <p className="text-sm text-blue-700 mt-1">
              Defina uma nova senha de 6 dígitos para acesso ao portal.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nova Senha <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={newPin}
              onChange={handleNewPinChange}
              placeholder="000000"
              maxLength={6}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors font-mono text-lg tracking-wider text-center"
              required
              disabled={loading}
              autoFocus
            />
            <p className="mt-1 text-xs text-gray-500">
              Digite 6 dígitos numéricos (0-9)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Confirmar Senha <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={confirmPin}
              onChange={handleConfirmPinChange}
              placeholder="000000"
              maxLength={6}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors font-mono text-lg tracking-wider text-center"
              required
              disabled={loading}
            />
            {validationError && (
              <div className="mt-2 flex items-start space-x-1 text-red-600 text-sm">
                <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
            {!validationError && newPin.length === 6 && confirmPin.length === 6 && newPin === confirmPin && (
              <div className="mt-2 flex items-start space-x-1 text-green-600 text-sm">
                <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>As senhas coincidem</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={loading || !isFormValid()}
              className="flex items-center space-x-2"
            >
              <Key className="h-4 w-4" />
              <span>{loading ? 'Alterando...' : 'Alterar Senha'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
