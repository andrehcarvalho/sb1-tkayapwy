import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { PhoneInput } from '../../components/ui/PhoneInput'
import { LanguageSelector } from '../../components/Common/LanguageSelector'
import { Scissors, Eye, EyeOff } from 'lucide-react'
import { APP_NAME, APP_TAGLINE } from '../../config/app'

// Country options for signup
const COUNTRY_OPTIONS = [
  { code: 'BR', name: 'Brasil', flag: '🇧🇷' },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
  { code: 'IE', name: 'Irlanda', flag: '🇮🇪' },
  { code: 'ES', name: 'Espanha', flag: '🇪🇸' },
  { code: 'US', name: 'Estados Unidos', flag: '🇺🇸' },
  { code: 'GB', name: 'Reino Unido', flag: '🇬🇧' },
  { code: 'DE', name: 'Alemanha', flag: '🇩🇪' },
  { code: 'FR', name: 'França', flag: '🇫🇷' },
  { code: 'IT', name: 'Itália', flag: '🇮🇹' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'MX', name: 'México', flag: '🇲🇽' },
  { code: 'CO', name: 'Colômbia', flag: '🇨🇴' },
  { code: 'CL', name: 'Chile', flag: '🇨🇱' },
  { code: 'PE', name: 'Peru', flag: '🇵🇪' },
  { code: 'OTHER', name: 'Outro', flag: '🌍' }
]

// Language options for signup
const LANGUAGE_OPTIONS = [
  { code: 'pt', name: 'Português', flag: '🇧🇷' },
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'es', name: 'Español', flag: '🇪🇸' }
]

export const SignUp: React.FC = () => {
  const { t } = useTranslation('common')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [phoneCountry, setPhoneCountry] = useState('')
  const [country, setCountry] = useState('')
  const [language, setLanguage] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const { signUp } = useAuth()

  // Auto-detect country based on geolocation API and browser locale
  React.useEffect(() => {
    const guessLanguage = () => {
      const lang = navigator.language || ''
      const langCode = lang.split('-')[0].toLowerCase()

      // Check if detected language is supported
      const isValidLanguage = LANGUAGE_OPTIONS.some(option => option.code === langCode)
      return isValidLanguage ? langCode : 'pt' // Default to Portuguese if not found
    }

    const guessCountryFromLocale = () => {
      const lang = navigator.language || ''
      const match = lang.match(/-([A-Z]{2})$/i)
      const detectedCountry = match ? match[1].toUpperCase() : null

      // Check if detected country is in our options
      const isValidCountry = COUNTRY_OPTIONS.some(option => option.code === detectedCountry)
      return isValidCountry ? detectedCountry : null
    }

    const detectCountryByIP = async () => {
      try {
        const response = await fetch('https://ipapi.co/json/')
        if (response.ok) {
          const data = await response.json()
          const detectedCountry = data.country_code?.toUpperCase()

          // Check if detected country is in our options
          const isValidCountry = COUNTRY_OPTIONS.some(option => option.code === detectedCountry)
          return isValidCountry ? detectedCountry : null
        }
      } catch (error) {
        console.log('IP detection failed, using browser locale')
      }
      return null
    }

    const initializeCountry = async () => {
      // First, try IP-based geolocation (most accurate)
      let detectedCountry = await detectCountryByIP()

      // Fallback to browser locale
      if (!detectedCountry) {
        detectedCountry = guessCountryFromLocale()
      }

      // Final fallback to Brazil
      if (!detectedCountry) {
        detectedCountry = 'BR'
      }

      setCountry(detectedCountry)
      setPhoneCountry(detectedCountry)
      setLanguage(guessLanguage())
    }

    initializeCountry()
  }, [])

  // Sync phoneCountry when country changes
  React.useEffect(() => {
    if (country) {
      setPhoneCountry(country)
    }
  }, [country])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!businessName.trim()) {
      newErrors.businessName = 'Nome do salão ou profissional é obrigatório'
    }

    if (!email.trim()) {
      newErrors.email = 'Email é obrigatório'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Email deve ter um formato válido'
    }

    if (!phone.trim()) {
      newErrors.phone = t('errors.phoneRequired')
    } else if (phone.replace(/\D/g, '').length < 10) {
      newErrors.phone = t('errors.phoneInvalid')
    }

    if (!password) {
      newErrors.password = 'Senha é obrigatória'
    } else if (password.length < 6) {
      newErrors.password = 'Senha deve ter pelo menos 6 caracteres'
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Confirmação de senha é obrigatória'
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'As senhas não coincidem'
    }

    if (!acceptTerms) {
      newErrors.acceptTerms = 'Você deve aceitar os termos de uso'
    }

    if (!country) {
      newErrors.country = 'País é obrigatório'
    }

    if (!language) {
      newErrors.language = t('auth.errors.languageRequired')
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }

    setLoading(true)
    setErrors({})

    try {
      await signUp(email, password, businessName, country, phone, phoneCountry, language)
      // O redirecionamento será automático via AuthContext
    } catch (err: any) {
      setErrors({
        general: err.message || 'Erro ao criar conta. Tente novamente.'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Logo e Título */}
        <div className="text-center">
          <div className="flex justify-center mb-6">
            <div className="absolute top-4 right-4">
              <LanguageSelector />
            </div>

            <div className="flex items-center space-x-3">
              <div className="bg-purple-600 p-3 rounded-xl">
                <img 
                  src="/icons/kllino_logo_192.png" 
                  alt="Kllino Logo" 
                  className="h-8 w-8"
                />
              </div>
              <span className="text-2xl font-bold text-gray-900">{APP_NAME}</span>
            </div>
          </div>
          
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
            {t('auth.signup.title')}
          </h2>
          <p className="text-lg text-purple-600 font-medium mb-2">
            {t('auth.signup.subtitle')}
          </p>
          <p className="text-sm text-gray-600">
            {t('auth.signup.tagline')}
          </p>
        </div>

        {/* Formulário */}
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <Input
              label={t('forms.businessName')}
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={t('forms.placeholder.businessName')}
              error={errors.businessName}
              required
            />

            <PhoneInput
              label={t('forms.phone')}
              value={phone}
              onChange={setPhone}
              countryCode={phoneCountry}
              onCountryChange={setPhoneCountry}
              placeholder={t('forms.placeholder.phone')}
              error={errors.phone}
              required
            />

            <Input
              label={t('forms.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('forms.placeholder.email')}
              error={errors.email}
              required
            />
            
            <div className="relative">
              <Input
                label={t('forms.password')}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('forms.placeholder.password')}
                error={errors.password}
                required
              />
              <button
                type="button"
                className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            
            <div className="relative">
              <Input
                label={t('forms.confirmPassword')}
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('forms.placeholder.password')}
                error={errors.confirmPassword}
                required
              />
              <button
                type="button"
                className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('forms.country')} <span className="text-red-500">*</span>
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                required
              >
                <option value="">{t('common.selectOption')}</option>
                {COUNTRY_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.flag} {t(`countries.${option.code}`)}
                  </option>
                ))}
              </select>
              {errors.country && (
                <p className="text-sm text-red-600 mt-1">{errors.country}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                Detectado automaticamente. Você pode alterar depois nas configurações.
              </p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('forms.language')} <span className="text-red-500">*</span>
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                required
              >
                <option value="">{t('common.selectOption')}</option>
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.flag} {t(`languages.${option.code}`)}
                  </option>
                ))}
              </select>
              {errors.language && (
                <p className="text-sm text-red-600 mt-1">{errors.language}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                Escolha o idioma da interface do sistema.
              </p>
            </div>
          </div>

          {/* Checkbox Termos */}
          <div className="flex items-start space-x-3">
            <input
              id="accept-terms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-1 h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
            />
            <label htmlFor="accept-terms" className="text-sm text-gray-700">
              {t('auth.signup.acceptTerms')}{' '}
              <a href="#" className="text-purple-600 hover:text-purple-500 font-medium">
                {t('auth.signup.termsOfUse')}
              </a>{' '}
              e{' '}
              <a href="#" className="text-purple-600 hover:text-purple-500 font-medium">
                {t('auth.signup.privacyPolicy')}
              </a>
            </label>
          </div>
          {errors.acceptTerms && (
            <p className="text-sm text-red-600">{errors.acceptTerms}</p>
          )}

          {/* Erro Geral */}
          {errors.general && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {errors.general}
            </div>
          )}

          {/* Botão Principal */}
          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
            size="lg"
          >
            {loading ? (
              <div className="flex items-center justify-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Criando sua conta...</span>
              </div>
            ) : (
              t('auth.signup.button')
            )}
          </Button>

          {/* Benefícios */}
          <div className="text-center text-xs text-gray-500 space-y-1">
            <p>✓ {t('auth.signup.benefits.noCard')}</p>
            <p>✓ {t('auth.signup.benefits.cancelAnytime')}</p>
            <p>✓ {t('auth.signup.benefits.fullSupport')}</p>
          </div>

          {/* Link para Login */}
          <div className="text-center">
            <p className="text-sm text-gray-600">
              {t('auth.signup.hasAccount')}{' '}
              <Link 
                to="/login" 
                className="font-medium text-purple-600 hover:text-purple-500 transition-colors"
              >
                {t('auth.signup.signIn')}
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}