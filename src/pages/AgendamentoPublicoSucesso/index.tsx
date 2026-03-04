import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { CheckCircle, Scissors, Home, Calendar } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { clearBookingDraft } from '../../utils/bookingDraftUtils'
import { APP_NAME } from '../../config/app'
import { resolveUsernameToUserId } from '../../lib/supabasePublic'

export const AgendamentoPublicoSucesso: React.FC = () => {
  const { salonId: identifier } = useParams<{ salonId: string }>()
  const navigate = useNavigate()
  const [salonId, setSalonId] = useState<string | null>(null)
  const [salonInfo, setSalonInfo] = useState<{ business_name: string; country: string } | null>(null)

  // Resolve username to user_id
  useEffect(() => {
    if (!identifier) return

    ;(async () => {
      try {
        const resolvedId = await resolveUsernameToUserId(identifier)
        if (resolvedId) {
          setSalonId(resolvedId)
        }
      } catch (err) {
        console.error('Error resolving username:', err)
      }
    })()
  }, [identifier])

  // Fetch salon information
  useEffect(() => {
    const fetchSalonInfo = async () => {
      if (!salonId) return

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('business_name')
          .eq('id', salonId)
          .single()

        if (error) throw error
        setSalonInfo(data)
      } catch (error: any) {
        console.error('Erro ao buscar informações do salão:', error)
      }
    }

    if (salonId) {
      fetchSalonInfo()
    }
  }, [salonId])

  const handleNewBooking = () => {
    // Clear booking draft and start fresh
    clearBookingDraft()
    navigate(`/book/${identifier}`)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        {/* Success Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          {/* Success Icon */}
          <div className="flex justify-center mb-6">
            <div className="bg-green-100 p-4 rounded-full">
              <img 
                src="/icons/kllino_logo_192.png" 
                alt="Kllino Logo" 
                className="h-12 w-12"
              />
            </div>
          </div>

          {/* Success Message */}
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Agendamento Confirmado!
          </h1>
          
          {salonInfo && (
            <p className="text-lg text-purple-600 font-medium mb-4">
              {capitalizeWords(salonInfo.business_name)}
            </p>
          )}

          <p className="text-gray-600 mb-6 leading-relaxed">
            Seu agendamento foi registrado com sucesso! 
            Você receberá a confirmação em breve.
          </p>

          {/* Success Details */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-center space-x-2 mb-2">
              <Scissors className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium text-green-800">
                Próximos Passos
              </span>
            </div>
            <div className="text-sm text-green-700 space-y-1">
              <p>• Aguarde a confirmação por telefone</p>
              <p>• Chegue 10 minutos antes do horário</p>
              <p>• Traga um documento de identificação</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <Button
              onClick={handleNewBooking}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
            >
              <div className="flex items-center justify-center space-x-2">
                <Calendar className="h-5 w-5" />
                <span>Fazer Novo Agendamento</span>
              </div>
            </Button>

            <Button
              onClick={() => window.close()}
              variant="outline"
              className="w-full"
            >
              <div className="flex items-center justify-center space-x-2">
                <Home className="h-4 w-4" />
                <span>Fechar</span>
              </div>
            </Button>
          </div>

          {/* Contact Info */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500">
              Dúvidas? Entre em contato com o negócio diretamente.
            </p>
          </div>
        </div>

        {/* Additional Info */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            Obrigado por escolher {APP_NAME}! 💜
          </p>
        </div>
      </div>
    </div>
  )
}