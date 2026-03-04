import React from 'react'
import { StripeBanner } from '../components/Marketing/StripeBanner'
import { ArrowLeft, Download } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export const StripeBannerPreview: React.FC = () => {
  const navigate = useNavigate()

  const downloadBanner = (variant: 'horizontal' | 'square') => {
    // Instructions for downloading
    alert(
      `Para baixar o banner:\n\n` +
      `1. Clique com botão direito no banner\n` +
      `2. Selecione "Inspecionar Elemento"\n` +
      `3. Use uma ferramenta de screenshot ou:\n` +
      `   - macOS: Cmd + Shift + 4 (selecione a área)\n` +
      `   - Windows: Win + Shift + S\n\n` +
      `Ou use uma extensão de browser como "Full Page Screen Capture" para exportar o elemento específico.`
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="h-5 w-5" />
            Voltar
          </button>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Banners para Stripe
          </h1>
          <p className="text-gray-600">
            Escolha o formato ideal para sua página no Stripe. Clique com botão direito e salve a imagem.
          </p>
        </div>

        {/* Horizontal Banner */}
        <div className="mb-12">
          <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Banner Horizontal</h2>
                <p className="text-sm text-gray-600">1200 x 400px - Ideal para header/topo da página</p>
              </div>
              <button
                onClick={() => downloadBanner('horizontal')}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Como Baixar
              </button>
            </div>
            <div className="overflow-auto bg-gray-100 rounded-lg p-4">
              <StripeBanner variant="horizontal" />
            </div>
          </div>
        </div>

        {/* Square Banner */}
        <div className="mb-12">
          <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Banner Quadrado</h2>
                <p className="text-sm text-gray-600">800 x 800px - Ideal para imagem de produto</p>
              </div>
              <button
                onClick={() => downloadBanner('square')}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Como Baixar
              </button>
            </div>
            <div className="overflow-auto bg-gray-100 rounded-lg p-4 flex justify-center">
              <StripeBanner variant="square" />
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">
            📋 Como usar no Stripe
          </h3>
          <div className="space-y-2 text-blue-800">
            <p><strong>1. Capturar o banner:</strong></p>
            <ul className="list-disc list-inside ml-4 space-y-1 text-sm">
              <li>Use Print Screen ou ferramenta de screenshot</li>
              <li>Ou use extensão de navegador para captura de tela</li>
              <li>Corte exatamente a área do banner</li>
            </ul>

            <p className="mt-4"><strong>2. Upload no Stripe:</strong></p>
            <ul className="list-disc list-inside ml-4 space-y-1 text-sm">
              <li>Acesse seu produto no Stripe Dashboard</li>
              <li>Clique em "Add images"</li>
              <li>Faça upload do banner</li>
              <li>Use o banner horizontal para header e o quadrado como imagem principal</li>
            </ul>

            <p className="mt-4"><strong>3. Ferramentas recomendadas:</strong></p>
            <ul className="list-disc list-inside ml-4 space-y-1 text-sm">
              <li><strong>Windows:</strong> Ferramenta de Captura (Win + Shift + S)</li>
              <li><strong>macOS:</strong> Screenshot (Cmd + Shift + 4)</li>
              <li><strong>Chrome:</strong> Extensão "GoFullPage" ou "Awesome Screenshot"</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
