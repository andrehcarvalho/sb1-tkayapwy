import { useState } from 'react';
import { Image as ImageIcon, Edit, Trash2, Plus, X } from 'lucide-react';
import { useMarketingAssets, uploadMarketingAsset, deleteMarketingAsset, MarketingAsset } from '../../hooks/useMarketingAssets';
import ImageUploadWithPreview from '../../components/Admin/ImageUploadWithPreview';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../contexts/ToastContext';
import { toDate } from '../../utils/timeUtils';

const ASSET_KEYS = [
  { key: 'hero_desktop', label: 'Hero Desktop', description: 'Imagem principal do hero (desktop)' },
  { key: 'hero_mobile', label: 'Hero Mobile', description: 'Imagem principal do hero (mobile)' },
  { key: 'feature_agenda', label: 'Feature: Agenda', description: 'Imagem da funcionalidade Agenda Inteligente' },
  { key: 'feature_clientes', label: 'Feature: Clientes', description: 'Imagem da funcionalidade Gestão de Clientes' },
  { key: 'feature_financeiro', label: 'Feature: Financeiro', description: 'Imagem da funcionalidade Relatório Financeiro' },
  { key: 'feature_equipe', label: 'Feature: Equipe', description: 'Imagem da funcionalidade Controle de Equipe' },
  { key: 'feature_estoque', label: 'Feature: Estoque', description: 'Imagem da funcionalidade Estoque Inteligente' },
  { key: 'feature_agendamento', label: 'Feature: Agendamento Online', description: 'Imagem da funcionalidade Agendamento Online' },
];

export default function MarketingAssets() {
  const { assets, loading, refetch } = useMarketingAssets();
  const { showToast } = useToast();
  const [editingAsset, setEditingAsset] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedAssetKey, setSelectedAssetKey] = useState<string>('');

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateString: string): string => {
    return toDate(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleUpload = async (file: File, altText: string, assetKey: string) => {
    try {
      const result = await uploadMarketingAsset(file, assetKey, altText);

      if (result.success) {
        showToast('Imagem enviada com sucesso!', 'success');
        await refetch();
        setEditingAsset(null);
        setShowAddModal(false);
        setSelectedAssetKey('');
      } else {
        showToast(result.error || 'Erro ao enviar imagem', 'error');
      }
    } catch (error) {
      showToast('Erro ao enviar imagem', 'error');
    }
  };

  const handleDelete = async (assetId: string) => {
    if (!confirm('Tem certeza que deseja excluir esta imagem?')) {
      return;
    }

    try {
      const result = await deleteMarketingAsset(assetId);

      if (result.success) {
        showToast('Imagem excluída com sucesso!', 'success');
        await refetch();
      } else {
        showToast(result.error || 'Erro ao excluir imagem', 'error');
      }
    } catch (error) {
      showToast('Erro ao excluir imagem', 'error');
    }
  };

  const getAssetInfo = (assetKey: string) => {
    return ASSET_KEYS.find(a => a.key === assetKey);
  };

  const getExistingAssetKeys = () => {
    return assets.map(a => a.asset_key);
  };

  const getAvailableAssetKeys = () => {
    const existing = getExistingAssetKeys();
    return ASSET_KEYS.filter(a => !existing.includes(a.key));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Marketing Assets</h1>
          <p className="text-gray-600 mt-1">
            Gerencie as imagens da página Benefits
          </p>
        </div>
        {getAvailableAssetKeys().length > 0 && (
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="h-5 w-5 mr-2" />
            Adicionar Imagem
          </Button>
        )}
      </div>

      {assets.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <ImageIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Nenhuma imagem cadastrada
          </h3>
          <p className="text-gray-600 mb-4">
            Comece adicionando imagens para a página Benefits
          </p>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="h-5 w-5 mr-2" />
            Adicionar Primeira Imagem
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assets.map((asset) => {
            const assetInfo = getAssetInfo(asset.asset_key);

            return (
              <div key={asset.id} className="bg-white rounded-lg shadow-md overflow-hidden">
                {editingAsset === asset.id ? (
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {assetInfo?.label}
                      </h3>
                      <button
                        onClick={() => setEditingAsset(null)}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    <ImageUploadWithPreview
                      assetKey={asset.asset_key}
                      currentImageUrl={asset.image_url}
                      altText={asset.alt_text}
                      onUpload={(file, altText) => handleUpload(file, altText, asset.asset_key)}
                      onCancel={() => setEditingAsset(null)}
                    />
                  </div>
                ) : (
                  <>
                    <img
                      src={asset.image_url}
                      alt={asset.alt_text || assetInfo?.label}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-4">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        {assetInfo?.label || asset.asset_key}
                      </h3>
                      <p className="text-sm text-gray-600 mb-3">
                        {assetInfo?.description}
                      </p>
                      <div className="text-xs text-gray-500 space-y-1 mb-4">
                        <div className="flex justify-between">
                          <span>Tamanho:</span>
                          <span className="font-medium">{formatFileSize(asset.file_size)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Dimensões:</span>
                          <span className="font-medium">{asset.width} × {asset.height}px</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Atualizado:</span>
                          <span className="font-medium">{formatDate(asset.updated_at)}</span>
                        </div>
                      </div>
                      {asset.alt_text && (
                        <div className="text-xs text-gray-600 mb-4 p-2 bg-gray-50 rounded">
                          <span className="font-medium">Alt text:</span> {asset.alt_text}
                        </div>
                      )}
                      <div className="flex space-x-2">
                        <Button
                          onClick={() => setEditingAsset(asset.id)}
                          variant="outline"
                          className="flex-1"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Editar
                        </Button>
                        <Button
                          onClick={() => handleDelete(asset.id)}
                          variant="outline"
                          className="flex-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Excluir
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
          <div className="bg-white rounded-lg max-w-[95%] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">Adicionar Nova Imagem</h2>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setSelectedAssetKey('');
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              {!selectedAssetKey ? (
                <div className="space-y-3">
                  <p className="text-gray-600 mb-4">
                    Selecione o tipo de imagem que deseja adicionar:
                  </p>
                  {getAvailableAssetKeys().map((assetInfo) => (
                    <button
                      key={assetInfo.key}
                      onClick={() => setSelectedAssetKey(assetInfo.key)}
                      className="w-full text-left p-4 border border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors"
                    >
                      <h3 className="font-semibold text-gray-900">{assetInfo.label}</h3>
                      <p className="text-sm text-gray-600 mt-1">{assetInfo.description}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div>
                  <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h3 className="font-semibold text-blue-900">
                      {getAssetInfo(selectedAssetKey)?.label}
                    </h3>
                    <p className="text-sm text-blue-700 mt-1">
                      {getAssetInfo(selectedAssetKey)?.description}
                    </p>
                  </div>
                  <ImageUploadWithPreview
                    assetKey={selectedAssetKey}
                    onUpload={(file, altText) => handleUpload(file, altText, selectedAssetKey)}
                    onCancel={() => setSelectedAssetKey('')}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
