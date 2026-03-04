import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { LanguageSelector } from '../../components/Common/LanguageSelector'
import { ArrowLeft, Mail, CheckCircle } from 'lucide-react'
import { APP_NAME } from '../../config/app'
import { supabase } from '../../lib/supabase'

export const ForgotPassword: React.FC = () => {
  const { t } = useTranslation('common')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!email.trim()) {
      setError('Email é obrigatório')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Email deve ter um formato válido')
      return
    }

    setLoading(true)
    setError('')

    try {
      // Call Edge Function to request password reset
      const { data, error: functionError } = await supabase.functions.invoke('request-password-reset', {
        body: { email }
      })

      if (functionError) {
        console.error('Error calling password reset function:', functionError)
        throw new Error(functionError.message || 'Erro ao solicitar redefinição de senha')
      }

      if (!data || !data.success) {
        throw new Error(data?.error || 'Erro desconhecido ao solicitar redefinição')
      }

      setSuccess(true)
      console.log('Password reset email sent successfully')
    } catch (err: any) {
      console.error('Error requesting password reset:', err)
      setError(err.message || 'Erro ao enviar email de redefinição. Tente novamente.')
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
                src="/icons/kllino_logo_192.png" 
                alt="Kllino Logo" 
                className="h-12 w-12"
              />
              <span className="text-3xl font-bold text-gray-900">{APP_NAME}</span>
            </div>
          </div>
          
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Esqueci minha senha
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Digite seu email para receber instruções de redefinição
          </p>
        </div>

        {success ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <div className="bg-green-100 p-3 rounded-full">
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
              </div>
              
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Email enviado com sucesso!
              </h3>
              
              <p className="text-gray-600 mb-6">
                Verifique sua caixa de entrada e siga as instruções para redefinir sua senha.
              </p>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <p className="text-sm text-blue-700">
                  <strong>Não recebeu o email?</strong> Verifique sua pasta de spam ou lixo eletrônico.
                </p>
              </div>

              <Link to="/login">
                <Button variant="outline" className="w-full">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Voltar para o Login
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="seu@email.com"
                  className="pl-10"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <div className="flex items-center justify-center space-x-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Enviando...</span>
                </div>
              ) : (
                'Enviar Email de Redefinição'
              )}
            </Button>

            <div className="text-center">
              <Link 
                to="/login" 
                className="flex items-center justify-center space-x-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar para o Login</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}