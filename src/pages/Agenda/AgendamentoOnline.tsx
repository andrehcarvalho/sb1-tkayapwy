import React, { useState, useEffect } from 'react'
import { Link2, Copy, ExternalLink, QrCode, CheckCircle, Globe, Smartphone, Monitor } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { QRCodeCanvas } from 'qrcode.react'

// Helper: transforma "Mãos & Pés" -> "maos-pes"
const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu,'') // remove acentos
    .replace(/&/g, 'e')
    .replace(/[^\w\s-]/g, '') // remove caracteres fora letras/números/_
    .replace(/\s+/g, '-');

const buildPublicBookingLink = (username: string) => {
  const base = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/+$/, '')
  const path = '/book'
  return `${base}${path}/${username}`
}

export const AgendamentoOnline: React.FC = () => {
  const { user, profile } = useAuth()
  const [bookingLink, setBookingLink] = useState<string>('')
  const [showQRCode, setShowQRCode] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
  if (user && profile?.username) {
    const link = buildPublicBookingLink(profile.username)
    setBookingLink(link)
    setLoading(false)
  }
  }, [user, profile])

  // container que rola
const listRef = React.useRef<HTMLDivElement>(null);

// rola até a categoria dentro do container
const scrollToCategory = (categoryName: string) => {
  const container = listRef.current;
  if (!container) return;

  const target = container.querySelector<HTMLElement>(`#cat-${slug(categoryName)}`);
  if (!target) return;

  // margem para não colar no topo (se tiver cabeçalho dentro do container, ajuste)
  const HEADER_IN_CONTAINER = 12; 
  const y = target.offsetTop - HEADER_IN_CONTAINER;

  container.scrollTo({ top: y, behavior: 'smooth' });
};


  const handleCopyLink = async () => {
    if (!bookingLink) return

    try {
      await navigator.clipboard.writeText(bookingLink)
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 3000)
    } catch (error) {
      console.error('Erro ao copiar link:', error)
      // Fallback for older browsers
      const textArea = document.createElement('textarea')
      textArea.value = bookingLink
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 3000)
    }
  }

  const handleOpenLink = () => {
    if (!bookingLink) return
    window.open(bookingLink, '_blank')
  }

  const toggleQRCode = () => {
    setShowQRCode(!showQRCode)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
        <span className="ml-3 text-gray-600">Carregando link de agendamento...</span>
      </div>
    )
  }

  if (!bookingLink) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="text-center py-12">
          <Link2 className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Nenhum link de agendamento encontrado
          </h3>
          <p className="text-gray-500">
            Não foi possível gerar o link de agendamento público. Verifique sua conexão.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Agendamento Online</h2>
        <p className="mt-1 text-gray-600">Compartilhe seu link de agendamento público com clientes</p>
      </div>

      {/* Success Message */}
      {copySuccess && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg flex items-center space-x-2">
          <CheckCircle className="h-5 w-5" />
          <span>Link copiado para a área de transferência!</span>
        </div>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Link Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center space-x-2 mb-4">
            <Link2 className="h-5 w-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">Link de Agendamento Público</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                URL do Agendamento
              </label>
              <Input
                value={bookingLink}
                readOnly
                className="bg-gray-50 text-gray-700 font-mono text-sm"
              />
              <p className="mt-1 text-xs text-gray-500">
                Compartilhe este link com seus clientes para que possam fazer agendamentos online
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleCopyLink}
                className="flex items-center justify-center space-x-2 flex-1"
              >
                <Copy className="h-4 w-4" />
                <span>Copiar Link</span>
              </Button>

              <Button
                onClick={handleOpenLink}
                variant="outline"
                className="flex items-center justify-center space-x-2 flex-1"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Abrir Link</span>
              </Button>

              <Button
                onClick={toggleQRCode}
                variant="outline"
                className="flex items-center justify-center space-x-2 flex-1"
              >
                <QrCode className="h-4 w-4" />
                <span>{showQRCode ? 'Ocultar' : 'Mostrar'} QR Code</span>
              </Button>
            </div>
          </div>
        </div>

        {/* QR Code Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center space-x-2 mb-4">
            <QrCode className="h-5 w-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">QR Code</h3>
          </div>

          {showQRCode ? (
            <div className="text-center">
              <div className="inline-block p-4 bg-white border-2 border-gray-200 rounded-lg">
                {bookingLink ? (
                  <QRCodeCanvas
                    value={bookingLink}
                    size={200}
                    level="M"
                    includeMargin={true}
                    fgColor="#7c3aed"
                    bgColor="#ffffff"
                  />
                ) : (
                  <p className="text-sm text-gray-500">Nenhum link disponível.</p>
                )}
              </div>
              <p className="mt-3 text-sm text-gray-600">
                Clientes podem escanear este QR Code para acessar o agendamento
              </p>
            </div>
          ) : (
            <div className="text-center py-12">
              <QrCode className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">
                Clique em "Mostrar QR Code" para exibir o código QR
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Usage Instructions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-4">
          <Globe className="h-5 w-5 text-purple-600" />
          <h3 className="text-lg font-semibold text-gray-900">Como Usar o Agendamento Online</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="bg-blue-50 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Link2 className="h-6 w-6 text-blue-600" />
            </div>
            <h4 className="font-medium text-gray-900 mb-2">1. Compartilhe o Link</h4>
            <p className="text-sm text-gray-600">
              Envie o link por WhatsApp, redes sociais ou email para seus clientes
            </p>
          </div>

          <div className="text-center">
            <div className="bg-green-50 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Smartphone className="h-6 w-6 text-green-600" />
            </div>
            <h4 className="font-medium text-gray-900 mb-2">2. Cliente Agenda</h4>
            <p className="text-sm text-gray-600">
              Clientes escolhem serviços, data, horário e preenchem seus dados
            </p>
          </div>

          <div className="text-center">
            <div className="bg-purple-50 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <CheckCircle className="h-6 w-6 text-purple-600" />
            </div>
            <h4 className="font-medium text-gray-900 mb-2">3. Você Aprova</h4>
            <p className="text-sm text-gray-600">
              Receba notificação e aprove ou ajuste o agendamento na sua agenda
            </p>
          </div>
        </div>
      </div>

      {/* Tips Section */}
      <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl border border-purple-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">💡 Dicas para Maximizar Agendamentos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-700">
          <div className="space-y-2">
            <p>• <strong>WhatsApp:</strong> Cole o link em conversas com clientes</p>
            <p>• <strong>Instagram:</strong> Adicione o link na bio do seu perfil</p>
            <p>• <strong>Facebook:</strong> Compartilhe em posts e stories</p>
          </div>
          <div className="space-y-2">
            <p>• <strong>QR Code:</strong> Imprima e cole no seu estabelecimento</p>
            <p>• <strong>Cartão de Visita:</strong> Adicione o QR Code impresso</p>
            <p>• <strong>Email:</strong> Inclua o link na assinatura do email</p>
          </div>
        </div>
      </div>
    </div>
  )
}