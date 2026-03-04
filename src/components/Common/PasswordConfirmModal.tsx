import React, { useState, useEffect } from 'react'
import { X, Lock, AlertTriangle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

interface PasswordConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (password: string) => Promise<boolean>
  title?: string
  message?: string
  itemName?: string
  actionDescription?: string
  confirmButtonText?: string
  passwordLabel?: string
  variant?: 'danger' | 'warning' | 'secondary'
}

export const PasswordConfirmModal: React.FC<PasswordConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmar Exclusão',
  message = 'Esta ação não pode ser desfeita.',
  itemName = 'este item',
  actionDescription = 'excluir',
  confirmButtonText = 'Confirmar Exclusão',
  passwordLabel = 'Digite sua senha para confirmar a exclusão',
  variant = 'danger'
}) => {
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setPassword('')
      setError('')
    }
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!password.trim()) {
      setError('Senha é obrigatória')
      return
    }

    setLoading(true)
    setError('')

    try {
      const isPasswordCorrect = await onConfirm(password)
      
      if (isPasswordCorrect) {
        onClose()
        setPassword('')
      } else {
        setError('Senha incorreta. Tente novamente.')
      }
    } catch (err: any) {
      setError('Erro ao verificar senha. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      onClose()
      setPassword('')
      setError('')
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[1100] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <AlertTriangle className={`h-5 w-5 ${
              variant === 'danger' ? 'text-red-600' :
              variant === 'warning' ? 'text-amber-600' :
              'text-blue-600'
            }`} />
            <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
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
          <div className={`rounded-lg p-4 ${
            variant === 'danger' ? 'bg-red-50 border border-red-200' :
            variant === 'warning' ? 'bg-amber-50 border border-amber-200' :
            'bg-blue-50 border border-blue-200'
          }`}>
            <div className="flex items-start space-x-3">
              <AlertTriangle className={`h-5 w-5 mt-0.5 flex-shrink-0 ${
                variant === 'danger' ? 'text-red-600' :
                variant === 'warning' ? 'text-amber-600' :
                'text-blue-600'
              }`} />
              <div>
                <h3 className={`text-sm font-medium ${
                  variant === 'danger' ? 'text-red-800' :
                  variant === 'warning' ? 'text-amber-800' :
                  'text-blue-800'
                }`}>
                  Tem certeza que deseja {actionDescription} {itemName}?
                </h3>
                <p className={`text-sm mt-1 ${
                  variant === 'danger' ? 'text-red-700' :
                  variant === 'warning' ? 'text-amber-700' :
                  'text-blue-700'
                }`}>{message}</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {passwordLabel} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua senha"
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
                disabled={loading}
                autoFocus
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Por segurança, confirme sua senha antes de realizar esta ação.
            </p>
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
              variant={variant === 'secondary' ? 'secondary' : 'danger'}
              disabled={loading || !password.trim()}
              className="flex items-center space-x-2"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? 'Verificando...' : confirmButtonText}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}