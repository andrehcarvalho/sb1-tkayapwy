import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { LanguageSelector } from '../../components/Common/LanguageSelector'
import { Eye, EyeOff } from 'lucide-react'
import { APP_NAME } from '../../config/app'
import { injectDynamicManifest, removeDynamicManifest } from '../../utils/manifestInjection'

export const Login: React.FC = () => {
  const { t } = useTranslation('common')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { signIn } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    injectDynamicManifest('/login')

    return () => {
      removeDynamicManifest()
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (!email.trim()) {
      setError(t('auth.errors.emailRequired'))
      setLoading(false)
      return
    }
    if (!password.trim()) {
      setError(t('auth.errors.passwordRequired'))
      setLoading(false)
      return
    }

    try {
      await signIn(email, password)
      navigate('/app/dashboard')
    } catch (err: any) {
      console.error('Login error details:', err)
      if (err.message === 'Invalid login credentials') {
        setError(t('auth.errors.invalidCredentials'))
      } else if (err.message === 'Email not confirmed') {
        setError(t('auth.errors.emailNotConfirmed'))
      } else if (err.message === 'Too many requests') {
        setError(t('auth.errors.tooManyRequests'))
      } else if (err.message?.includes('User not found')) {
        setError(t('auth.errors.userNotFound'))
      } else if (err.message?.includes('Invalid email')) {
        setError(t('auth.errors.invalidEmail'))
      } else {
        setError(t('auth.errors.loginFailed'))
        console.error('Unexpected login error:', err)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center">
            <div className="absolute top-4 right-4">
              <LanguageSelector />
            </div>
            <div className="flex items-center space-x-2">
              <img
                src="/icons/Kllino_logo_oficial.png"
                alt="Kllino Logo"
                className="h-12 w-12"
              />
              <span className="text-3xl font-bold text-gray-900">{APP_NAME}</span>
            </div>
          </div>
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            {t('auth.login.title')}
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            {t('auth.login.subtitle')}
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <Input
              label={t('forms.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder={t('forms.placeholder.email')}
            />
            <div className="relative">
              <Input
                label={t('forms.password')}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder={t('forms.placeholder.password')}
              />
              <button
                type="button"
                className="absolute right-3 top-8 text-gray-400 hover:text-gray-600 transition-colors"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              <div className="flex items-start space-x-2">
                <div className="flex-shrink-0 mt-0.5">
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-medium">{error}</p>
                  {error === t('auth.errors.invalidCredentials') && (
                    <p className="mt-1 text-xs text-red-500">
                      {t('auth.errors.invalidCredentialsHelp')}
                    </p>
                  )}
                  {error === t('auth.errors.userNotFound') && (
                    <p className="mt-1 text-xs text-red-500">
                      {t('auth.errors.userNotFoundHelp')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full"
            size="lg"
          >
            {loading ? t('actions.loading') + '...' : t('auth.login.button')}
          </Button>
        </form>

        <div className="text-center mt-6">
          <p className="text-sm text-gray-600">
            {t('auth.login.noAccount')}{' '}
            <Link
              to="/signup"
              className="font-medium text-purple-600 hover:text-purple-500 transition-colors"
            >
              {t('auth.login.createAccount')}
            </Link>
          </p>
          <p className="text-sm text-gray-600 mt-2">
            <Link
              to="/forgot-password"
              className="font-medium text-purple-600 hover:text-purple-500 transition-colors"
            >
              Esqueci minha senha
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
