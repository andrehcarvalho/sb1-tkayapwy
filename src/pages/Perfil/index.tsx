import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { User, CreditCard as Edit, Save, X, Lock, Building, Globe, CreditCard, Calendar, AlertCircle, XCircle, RefreshCw, Cake, Phone } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { PhoneInput } from '../../components/ui/PhoneInput'
import { SubscriptionStatus } from '../../components/Stripe/SubscriptionStatus'
import { CheckoutButton } from '../../components/Stripe/CheckoutButton'
import { useStripeSubscription } from '../../hooks/useStripeSubscription'
import { STRIPE_PRODUCTS } from '../../stripe-config'
import { formatStripePriceWithFrequency } from '../../utils/stripeUtils'
import CancelSubscriptionModal from '../../components/Subscription/CancelSubscriptionModal'
import ReactivateSubscriptionModal from '../../components/Subscription/ReactivateSubscriptionModal'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../contexts/ToastContext'
import { UsernameInput } from '../../components/Common/UsernameInput'
import { toDate } from '../../utils/timeUtils'

export const Perfil: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile, updateProfileName, updateProfileUsername, updateUserPassword, updateProfileCountry, updateProfileLanguage, updateProfilePhone, refreshProfile } = useAuth()
  const { subscription, refetch } = useStripeSubscription()
  const { showError, showSuccess } = useToast()
  const [isEditing, setIsEditing] = useState(false)
  const [isEditingUsername, setIsEditingUsername] = useState(false)
  const [isEditingPhone, setIsEditingPhone] = useState(false)
  const [isEditingCountry, setIsEditingCountry] = useState(false)
  const [isEditingLanguage, setIsEditingLanguage] = useState(false)
  const [businessName, setBusinessName] = useState('')
  const [username, setUsername] = useState('')
  const [phone, setPhone] = useState('')
  const [phoneCountry, setPhoneCountry] = useState('BR')
  const [country, setCountry] = useState('BR')
  const [language, setLanguage] = useState('pt')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loadingName, setLoadingName] = useState(false)
  const [loadingUsername, setLoadingUsername] = useState(false)
  const [loadingPhone, setLoadingPhone] = useState(false)
  const [loadingCountry, setLoadingCountry] = useState(false)
  const [loadingLanguage, setLoadingLanguage] = useState(false)
  const [loadingPassword, setLoadingPassword] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [showReactivateModal, setShowReactivateModal] = useState(false)
  const [loadingCancel, setLoadingCancel] = useState(false)
  const [loadingReactivate, setLoadingReactivate] = useState(false)
  const [isEditingBirthdayLookback, setIsEditingBirthdayLookback] = useState(false)
  const [birthdayLookbackDays, setBirthdayLookbackDays] = useState(7)
  const [loadingBirthdayLookback, setLoadingBirthdayLookback] = useState(false)
  const [isPageLoading, setIsPageLoading] = useState(true)

  const kllinoProduct = STRIPE_PRODUCTS.find(p => p.name === 'Kllino')!
  const hasActiveSubscription = subscription?.subscription_status === 'active'

  // Country options
  const countryOptions = [
    { code: 'BR', name: 'Brasil', flag: '🇧🇷' },
    { code: 'IE', name: 'Irlanda', flag: '🇮🇪' },
    { code: 'US', name: 'Estados Unidos', flag: '🇺🇸' }, // Keep for direct mapping
    { code: 'GB', name: 'Reino Unido', flag: '🇬🇧' },
    { code: 'DE', name: 'Alemanha', flag: '🇩🇪' },
    { code: 'FR', name: 'França', flag: '🇫🇷' },
    { code: 'ES', name: 'Espanha', flag: '🇪🇸' },
    { code: 'IT', name: 'Itália', flag: '🇮🇹' },
    { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
    { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
    { code: 'MX', name: 'México', flag: '🇲🇽' },
    { code: 'CO', name: 'Colômbia', flag: '🇨🇴' },
    { code: 'CL', name: 'Chile', flag: '🇨🇱' },
    { code: 'PE', name: 'Peru', flag: '🇵🇪' }
  ]

  // Language options
  const languageOptions = [
    { code: 'pt', name: 'Português', flag: '🇧🇷' },
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'es', name: 'Español', flag: '🇪🇸' }
  ]

  const getCountryName = (countryCode: string) => {
    const country = countryOptions.find(c => c.code === countryCode)
    return country ? `${country.flag} ${t(`countries.${countryCode}`, country.name)}` : countryCode
  }

  const getLanguageName = (languageCode: string) => {
    const lang = languageOptions.find(l => l.code === languageCode)
    return lang ? `${lang.flag} ${t(`languages.${languageCode}`, lang.name)}` : languageCode
  }

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingName(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await updateProfileName(businessName)
      setSuccessMessage('Nome atualizado com sucesso!')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      setErrorMessage(error.message || 'Erro ao atualizar nome')
    } finally {
      setLoadingName(false)
    }
  }

  const handleUpdateUsername = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingUsername(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await updateProfileUsername(username)
      showSuccess('Username atualizado com sucesso!')
      setIsEditingUsername(false)
    } catch (error: any) {
      showError(error.message || 'Erro ao atualizar username')
    } finally {
      setLoadingUsername(false)
    }
  }

  const handleUpdatePhone = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingPhone(true)
    setErrorMessage('')
    setSuccessMessage('')

    if (!phone.trim()) {
      showError(t('errors.phoneRequired'))
      setLoadingPhone(false)
      return
    }

    if (phone.replace(/\D/g, '').length < 10) {
      showError(t('errors.phoneInvalid'))
      setLoadingPhone(false)
      return
    }

    try {
      await updateProfilePhone(phone, phoneCountry)
      showSuccess(t('messages.updateSuccess'))
      setIsEditingPhone(false)
    } catch (error: any) {
      showError(error.message || 'Erro ao atualizar telefone')
    } finally {
      setLoadingPhone(false)
    }
  }

  const handleUpdateCountry = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingCountry(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await updateProfileCountry(country)
      setSuccessMessage('País atualizado com sucesso!')
      setIsEditingCountry(false)
      setErrorMessage('') // Clear any previous errors
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('❌ Erro ao atualizar país:', error)
      setErrorMessage(error.message || 'Erro ao atualizar país')
    } finally {
      setLoadingCountry(false)
    }
  }

  const handleUpdateLanguage = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingLanguage(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await updateProfileLanguage(language)
      setSuccessMessage(t('messages.updateSuccess'))
      setIsEditingLanguage(false)
      setErrorMessage('')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('❌ Erro ao atualizar idioma:', error)
      setErrorMessage(error.message || 'Erro ao atualizar idioma')
    } finally {
      setLoadingLanguage(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingPassword(true)
    setErrorMessage('')
    setSuccessMessage('')

    if (newPassword !== confirmPassword) {
      setErrorMessage('As senhas não coincidem')
      setLoadingPassword(false)
      return
    }

    if (newPassword.length < 6) {
      setErrorMessage(t('auth.errors.passwordTooShort'))
      setLoadingPassword(false)
      return
    }

    try {
      await updateUserPassword(newPassword)
      setSuccessMessage(t('messages.updateSuccess'))
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      setErrorMessage(error.message || 'Erro ao atualizar senha')
    } finally {
      setLoadingPassword(false)
    }
  }

  const handleCancel = () => {
    setIsEditing(false)
    setIsEditingUsername(false)
    setIsEditingPhone(false)
    setIsEditingCountry(false)
    setIsEditingLanguage(false)
    setIsEditingBirthdayLookback(false)
    setBusinessName(profile?.business_name || '')
    setUsername(profile?.username || '')
    setPhone(profile?.phone || '')
    setPhoneCountry(profile?.phone_country || profile?.country || 'BR')
    setCountry(profile?.country || 'BR')
    setLanguage(profile?.language || 'pt')
    setBirthdayLookbackDays(profile?.birthday_lookback_days || 7)
    setNewPassword('')
    setConfirmPassword('')
    setErrorMessage('')
    setSuccessMessage('')
  }

  const handleUpdateBirthdayLookback = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingBirthdayLookback(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ birthday_lookback_days: birthdayLookbackDays })
        .eq('id', user?.id)

      if (error) throw error

      await refreshProfile()

      setSuccessMessage('Configuração de aniversários atualizada!')
      setIsEditingBirthdayLookback(false)
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      setErrorMessage(error.message || 'Erro ao atualizar configuração')
    } finally {
      setLoadingBirthdayLookback(false)
    }
  }

  const handleCancelSubscription = async () => {
    setLoadingCancel(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        showError('Erro de autenticação')
        return
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cancel-subscription`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao cancelar assinatura')
      }

      const endDate = new Date(result.current_period_end * 1000)
      const formattedDate = endDate.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      })

      showSuccess(`Assinatura cancelada. Você terá acesso até ${formattedDate}`)
      setShowCancelModal(false)
      await refetch()
    } catch (error: any) {
      console.error('Error cancelling subscription:', error)
      showError(error.message || 'Erro ao cancelar assinatura')
    } finally {
      setLoadingCancel(false)
    }
  }

  const handleReactivateSubscription = async () => {
    setLoadingReactivate(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        showError('Erro de autenticação')
        return
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/reactivate-subscription`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao reativar assinatura')
      }

      showSuccess('Assinatura reativada com sucesso!')
      setShowReactivateModal(false)
      await refetch()
    } catch (error: any) {
      console.error('Error reactivating subscription:', error)
      showError(error.message || 'Erro ao reativar assinatura')
    } finally {
      setLoadingReactivate(false)
    }
  }

  // Sync local state with profile from AuthContext
  useEffect(() => {
    if (profile) {
      setBusinessName(profile.business_name || '')
      setUsername(profile.username || '')
      setPhone(profile.phone || '')
      setPhoneCountry(profile.phone_country || profile.country || 'BR')
      setCountry(profile.country || 'BR')
      setLanguage(profile.language || 'pt')
      setBirthdayLookbackDays(profile.birthday_lookback_days || 7)
      setIsPageLoading(false)
      console.log('🔧 Debug - Sincronizando estado local com profile:', {
        businessName: profile.business_name,
        phone: profile.phone,
        phone_country: profile.phone_country,
        country: profile.country,
        language: profile.language,
        birthday_lookback_days: profile.birthday_lookback_days
      })
    }
  }, [profile])

  // Loading state while profile is being fetched
  if (!user || !profile || isPageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando perfil...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{t('profile.title')}</h1>
        <p className="mt-2 text-gray-600">{t('profile.subtitle')}</p>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Subscription Status */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Status da Assinatura</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Plano Atual:</span>
              <SubscriptionStatus />
            </div>

            {hasActiveSubscription && subscription?.unit_amount && subscription?.currency && (
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <span className="text-sm font-medium text-gray-700">Valor Mensal:</span>
                <span className="text-sm font-semibold text-gray-900">
                  {formatStripePriceWithFrequency(subscription.unit_amount, subscription.currency, 'month')}
                </span>
              </div>
            )}

            {hasActiveSubscription && (
              <>
                {/* Payment Method */}
                {subscription?.payment_method_brand && subscription?.payment_method_last4 && (
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <span className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                      <CreditCard className="h-4 w-4" />
                      <span>Método de Pagamento:</span>
                    </span>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-semibold text-gray-900 capitalize">
                        {subscription.payment_method_brand}
                      </span>
                      <span className="text-sm text-gray-600">•••• {subscription.payment_method_last4}</span>
                    </div>
                  </div>
                )}

                {/* Billing Dates */}
                {subscription?.current_period_start && subscription?.current_period_end && (
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                        <Calendar className="h-4 w-4" />
                        <span>Última Cobrança:</span>
                      </span>
                      <span className="text-sm text-gray-900">
                        {new Date(subscription.current_period_start * 1000).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                        <Calendar className="h-4 w-4" />
                        <span>Próxima Cobrança:</span>
                      </span>
                      <span className="text-sm font-semibold text-gray-900">
                        {new Date(subscription.current_period_end * 1000).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </span>
                    </div>
                  </div>
                )}

                {/* Cancellation Warning */}
                {subscription?.cancel_at_period_end && (
                  <div className="pt-2 border-t border-gray-100">
                    <div className="flex items-start space-x-2 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3">
                      <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-amber-900">Assinatura será cancelada</p>
                        <p className="text-sm text-amber-700 mt-1">
                          Sua assinatura permanecerá ativa até {new Date(subscription.current_period_end * 1000).toLocaleDateString('pt-BR')} e não será renovada.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowReactivateModal(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium shadow-sm"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Reativar Assinatura
                    </button>
                  </div>
                )}

                {/* Cancel Subscription Button */}
                {!subscription?.cancel_at_period_end && hasActiveSubscription && (
                  <div className="pt-2 border-t border-gray-100">
                    <button
                      onClick={() => setShowCancelModal(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition-colors font-medium"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancelar Assinatura
                    </button>
                  </div>
                )}
              </>
            )}

            {!hasActiveSubscription && (
              <div className="border-t border-gray-200 pt-4">
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-4">
                  <h4 className="text-sm font-medium text-purple-800 mb-2">
                    Desbloqueie todo o potencial do {kllinoProduct.name}
                  </h4>
                  <p className="text-sm text-purple-700 mb-3">
                    {kllinoProduct.description}
                  </p>
                </div>
                
                <CheckoutButton
                  product={kllinoProduct}
                  className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                >
                  Assinar {kllinoProduct.name}
                </CheckoutButton>
              </div>
            )}
          </div>
        </div>

        {/* Profile Information */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">{t('profile.businessInfo')}</h3>
            {!isEditing && !isEditingUsername && !isEditingPhone && !isEditingCountry && !isEditingLanguage && !isEditingBirthdayLookback && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="flex items-center space-x-2"
              >
                <Edit className="h-4 w-4" />
                <span>{t('actions.edit')} {t('profile.title')}</span>
              </Button>
            )}
          </div>

          <div className="space-y-4">
            {/* Profile Avatar */}
            <div className="flex items-center space-x-4">
              <div className="bg-purple-100 p-4 rounded-full">
                <User className="h-8 w-8 text-purple-600" />
              </div>
              <div>
                <h4 className="text-lg font-medium text-gray-900">
                  {profile?.business_name || 'Seu negócio'}
                </h4>
                <p className="text-gray-500">{user?.email}</p>
              </div>
            </div>

            {/* Profile Details */}
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('forms.email')}
                </label>
                <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600">
                  {user?.email}
                </div>
              </div>

              {isEditing ? (
                <form onSubmit={handleUpdateName} className="space-y-4">
                  <Input
                    label={t('forms.businessName')}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={t('forms.placeholder.businessName')}
                    required
                  />
                  <div className="flex space-x-3">
                    <Button
                      type="submit"
                      disabled={loadingName}
                      className="flex items-center space-x-2"
                    >
                      <Save className="h-4 w-4" />
                      <span>{loadingName ? t('actions.saving') + '...' : t('actions.save')}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCancel}
                      className="flex items-center space-x-2"
                    >
                      <X className="h-4 w-4" />
                      <span>{t('actions.cancel')}</span>
                    </Button>
                  </div>
                </form>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('forms.businessName')}
                  </label>
                  <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600 flex items-center space-x-2">
                    <Building className="h-4 w-4" />
                    <span>{profile?.business_name || 'Seu negócio'}</span>
                  </div>
                </div>
              )}

              {/* Username Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-md font-medium text-gray-900">
                    Username para Agendamento Público
                  </h4>
                  {!isEditingUsername && !isEditing && !isEditingPhone && !isEditingCountry && !isEditingLanguage && !isEditingBirthdayLookback && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingUsername(true)}
                      className="flex items-center space-x-2"
                    >
                      <Edit className="h-4 w-4" />
                      <span>Editar Username</span>
                    </Button>
                  )}
                </div>

                {isEditingUsername ? (
                  <form onSubmit={handleUpdateUsername} className="space-y-4">
                    <UsernameInput
                      value={username}
                      onChange={setUsername}
                      businessName={businessName}
                      required
                    />
                    <div className="flex space-x-3">
                      <Button
                        type="submit"
                        disabled={loadingUsername}
                        className="flex items-center space-x-2"
                      >
                        <Save className="h-4 w-4" />
                        <span>{loadingUsername ? 'Salvando...' : 'Salvar'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={loadingUsername}
                        onClick={handleCancel}
                        className="flex items-center space-x-2"
                      >
                        <X className="h-4 w-4" />
                        <span>Cancelar</span>
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600">
                      <span className="font-mono">{profile?.username || 'não configurado'}</span>
                    </div>
                    {profile?.username && (
                      <div className="text-sm text-gray-500">
                        Link público: <span className="font-mono text-blue-600">{window.location.origin}/book/{profile.username}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Phone Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-md font-medium text-gray-900 flex items-center space-x-2">
                    <Phone className="h-4 w-4" />
                    <span>{t('profile.phone')}</span>
                  </h4>
                  {!isEditingPhone && !isEditing && !isEditingUsername && !isEditingPhone && !isEditingCountry && !isEditingLanguage && !isEditingBirthdayLookback && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingPhone(true)}
                      className="flex items-center space-x-2"
                    >
                      <Edit className="h-4 w-4" />
                      <span>{profile?.phone ? 'Editar Telefone' : 'Adicionar Telefone'}</span>
                    </Button>
                  )}
                </div>

                {isEditingPhone ? (
                  <form onSubmit={handleUpdatePhone} className="space-y-4">
                    <PhoneInput
                      value={phone}
                      onChange={setPhone}
                      countryCode={phoneCountry}
                      onCountryChange={setPhoneCountry}
                      required
                    />
                    <div className="flex space-x-3">
                      <Button
                        type="submit"
                        disabled={loadingPhone}
                        className="flex items-center space-x-2"
                      >
                        <Save className="h-4 w-4" />
                        <span>{loadingPhone ? 'Salvando...' : 'Salvar'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={loadingPhone}
                        onClick={handleCancel}
                        className="flex items-center space-x-2"
                      >
                        <X className="h-4 w-4" />
                        <span>Cancelar</span>
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600">
                      {profile?.phone ? (
                        <span>
                          {countryOptions.find(c => c.code === profile.phone_country)?.flag} {profile.phone}
                        </span>
                      ) : (
                        <span className="text-gray-400">{t('profile.phoneRequired')}</span>
                      )}
                    </div>
                    {!profile?.phone && (
                      <div className="text-sm text-yellow-600">
                        {t('profile.phoneRequiredMessage')}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Country Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-md font-medium text-gray-900 flex items-center space-x-2">
                    <Globe className="h-4 w-4" />
                    <span>{t('profile.countryRegion')}</span>
                  </h4>
                  {!isEditingCountry && !isEditing && !isEditingUsername && !isEditingLanguage && !isEditingBirthdayLookback && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingCountry(true)}
                      className="flex items-center space-x-2"
                    >
                      <Edit className="h-4 w-4" />
                      <span>{t('profile.changeCountry')}</span>
                    </Button>
                  )}
                </div>

                {isEditingCountry ? (
                  <form onSubmit={handleUpdateCountry} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('forms.country')}
                      </label>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                        required
                      >
                        {countryOptions.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.flag} {t(`countries.${option.code}`, option.name)}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-sm text-gray-500">
                        Isso afeta como os números de telefone são formatados e normalizados.
                      </p>
                    </div>
                    <div className="flex space-x-3">
                      <Button
                        type="submit"
                        disabled={loadingCountry || country === profile?.country}
                        className="flex items-center space-x-2"
                      >
                        <Save className="h-4 w-4" />
                        <span>{loadingCountry ? t('actions.saving') + '...' : t('actions.save')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={loadingCountry}
                        onClick={handleCancel}
                        className="flex items-center space-x-2"
                      >
                        <X className="h-4 w-4" />
                        <span>{t('actions.cancel')}</span>
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600 flex items-center space-x-2">
                      <Globe className="h-4 w-4" />
                      <span>{getCountryName(profile?.country || 'BR')}</span>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      Usado para formatação de telefones e configurações regionais.
                    </p>
                  </div>
                )}
              </div>
              
              {/* Birthday Lookback Configuration Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-md font-medium text-gray-900 flex items-center space-x-2">
                    <Cake className="h-4 w-4" />
                    <span>Configurações de Aniversários</span>
                  </h4>
                  {!isEditingBirthdayLookback && !isEditing && !isEditingUsername && !isEditingCountry && !isEditingLanguage && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingBirthdayLookback(true)}
                      className="flex items-center space-x-2"
                    >
                      <Edit className="h-4 w-4" />
                      <span>Editar</span>
                    </Button>
                  )}
                </div>

                {isEditingBirthdayLookback ? (
                  <form onSubmit={handleUpdateBirthdayLookback} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Dias para manter aniversários visíveis após a data
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="30"
                        value={birthdayLookbackDays}
                        onChange={(e) => setBirthdayLookbackDays(parseInt(e.target.value))}
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                      />
                      <div className="flex justify-between text-sm text-gray-600 mt-1">
                        <span>1 dia</span>
                        <span className="font-semibold text-purple-600 text-base">{birthdayLookbackDays} dias</span>
                        <span>30 dias</span>
                      </div>
                      <p className="mt-3 text-sm text-gray-500 bg-blue-50 border border-blue-200 rounded-lg p-3">
                        Aniversários dos últimos <strong>{birthdayLookbackDays} dias</strong> continuarão aparecendo como pendentes até serem marcados como enviados.
                        Útil para recuperar mensagens de aniversário após períodos de fechamento do salão.
                      </p>
                    </div>
                    <div className="flex space-x-3">
                      <Button
                        type="submit"
                        disabled={loadingBirthdayLookback || birthdayLookbackDays === profile?.birthday_lookback_days}
                        className="flex items-center space-x-2"
                      >
                        <Save className="h-4 w-4" />
                        <span>{loadingBirthdayLookback ? 'Salvando...' : 'Salvar'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={loadingBirthdayLookback}
                        onClick={handleCancel}
                        className="flex items-center space-x-2"
                      >
                        <X className="h-4 w-4" />
                        <span>Cancelar</span>
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600 flex items-center space-x-2">
                      <Cake className="h-4 w-4" />
                      <span>Últimos {profile?.birthday_lookback_days || 7} dias ficam visíveis</span>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      Aniversários permanecem visíveis por {profile?.birthday_lookback_days || 7} dias após a data, até serem marcados como enviados.
                    </p>
                  </div>
                )}
              </div>

              {/* Language Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-md font-medium text-gray-900 flex items-center space-x-2">
                    <Globe className="h-4 w-4" />
                    <span>{t('profile.currentLanguage')}</span>
                  </h4>
                  {!isEditingLanguage && !isEditing && !isEditingUsername && !isEditingCountry && !isEditingBirthdayLookback && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingLanguage(true)}
                      className="flex items-center space-x-2"
                    >
                      <Edit className="h-4 w-4" />
                      <span>{t('profile.changeLanguage')}</span>
                    </Button>
                  )}
                </div>

                {isEditingLanguage ? (
                  <form onSubmit={handleUpdateLanguage} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('forms.language')}
                      </label>
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                        required
                      >
                        {languageOptions.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.flag} {t(`languages.${option.code}`, option.name)}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-sm text-gray-500">
                        Isso afeta o idioma de toda a interface do sistema.
                      </p>
                    </div>
                    <div className="flex space-x-3">
                      <Button
                        type="submit"
                        disabled={loadingLanguage || language === profile?.language}
                        className="flex items-center space-x-2"
                      >
                        <Save className="h-4 w-4" />
                        <span>{loadingLanguage ? t('actions.saving') + '...' : t('actions.save')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={loadingLanguage}
                        onClick={handleCancel}
                        className="flex items-center space-x-2"
                      >
                        <X className="h-4 w-4" />
                        <span>{t('actions.cancel')}</span>
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600 flex items-center space-x-2">
                      <Globe className="h-4 w-4" />
                      <span>{getLanguageName(profile?.language || 'pt')}</span>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      Idioma usado em toda a interface do sistema.
                    </p>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>

        {/* Change Password */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center space-x-2 mb-6">
            <Lock className="h-5 w-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">{t('profile.changePassword')}</h3>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <Input
              label={t('profile.newPassword')}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('forms.placeholder.password')}
              required
              minLength={6}
            />

            <Input
              label={t('profile.confirmNewPassword')}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('forms.placeholder.password')}
              required
              minLength={6}
            />

            <Button
              type="submit"
              disabled={loadingPassword || !newPassword || !confirmPassword}
              className="w-full flex items-center justify-center space-x-2"
            >
              <Lock className="h-4 w-4" />
              <span>{loadingPassword ? t('actions.updating') + '...' : t('profile.updatePassword')}</span>
            </Button>
          </form>

          <div className="mt-4 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-600">
              <strong>Dica:</strong> Use uma senha forte com pelo menos 6 caracteres, 
              incluindo letras, números e símbolos.
            </p>
          </div>
        </div>
      </div>

      {/* Account Information */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('profile.accountInfo')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-medium text-gray-700">ID do Usuário:</span>
            <span className="ml-2 text-gray-600 font-mono">{user?.id}</span>
          </div>
          <div>
            <span className="font-medium text-gray-700">Conta criada em:</span>
            <span className="ml-2 text-gray-600">
              {user?.created_at ? toDate(user.created_at).toLocaleDateString('pt-BR') : 'N/A'}
            </span>
          </div>
          <div>
            <span className="font-medium text-gray-700">Último login:</span>
            <span className="ml-2 text-gray-600">
              {user?.last_sign_in_at ? toDate(user.last_sign_in_at).toLocaleDateString('pt-BR') : 'N/A'}
            </span>
          </div>
          <div>
            <span className="font-medium text-gray-700">Email confirmado:</span>
            <span className="ml-2 text-gray-600">
              {user?.email_confirmed_at ? 'Sim' : 'Não'}
            </span>
          </div>
        </div>
      </div>

      {/* Modals */}
      {hasActiveSubscription && subscription && (
        <>
          <CancelSubscriptionModal
            isOpen={showCancelModal}
            onClose={() => setShowCancelModal(false)}
            onConfirm={handleCancelSubscription}
            currentPeriodEnd={subscription.current_period_end || 0}
            amount={subscription.unit_amount || 0}
            currency={subscription.currency || 'brl'}
            isLoading={loadingCancel}
          />
          <ReactivateSubscriptionModal
            isOpen={showReactivateModal}
            onClose={() => setShowReactivateModal(false)}
            onConfirm={handleReactivateSubscription}
            currentPeriodEnd={subscription.current_period_end || 0}
            amount={subscription.unit_amount || 0}
            currency={subscription.currency || 'brl'}
            isLoading={loadingReactivate}
          />
        </>
      )}
    </div>
  )
}