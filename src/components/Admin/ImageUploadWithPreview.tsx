import { useState, useRef } from 'react';
import { Upload, X, Check, Image as ImageIcon } from 'lucide-react';
import { compressImage } from '../../hooks/useMarketingAssets';
import { Button } from '../ui/Button';

interface ImageUploadWithPreviewProps {
  assetKey: string;
  currentImageUrl?: string;
  altText?: string;
  onUpload: (file: File, altText: string) => Promise<void>;
  onCancel?: () => void;
}

export default function ImageUploadWithPreview({
  assetKey,
  currentImageUrl,
  altText: initialAltText = '',
  onUpload,
  onCancel,
}: ImageUploadWithPreviewProps) {
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [originalPreview, setOriginalPreview] = useState<string>('');
  const [compressedPreview, setCompressedPreview] = useState<string>('');
  const [altText, setAltText] = useState(initialAltText);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Por favor, selecione um arquivo de imagem válido');
      return;
    }

    setOriginalFile(file);
    const originalUrl = URL.createObjectURL(file);
    setOriginalPreview(originalUrl);

    setIsCompressing(true);
    try {
      const compressed = await compressImage(file);
      setCompressedFile(compressed);
      const compressedUrl = URL.createObjectURL(compressed);
      setCompressedPreview(compressedUrl);
    } catch (error) {
      console.error('Error compressing image:', error);
      alert('Erro ao comprimir a imagem');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleUploadClick = async () => {
    if (!compressedFile) return;

    setIsUploading(true);
    try {
      await onUpload(compressedFile, altText);
      setOriginalFile(null);
      setCompressedFile(null);
      setOriginalPreview('');
      setCompressedPreview('');
    } catch (error) {
      console.error('Error uploading:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleReset = () => {
    setOriginalFile(null);
    setCompressedFile(null);
    setOriginalPreview('');
    setCompressedPreview('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const compressionRate = originalFile && compressedFile
    ? Math.round((1 - compressedFile.size / originalFile.size) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {!originalFile && (
        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInputChange}
            className="hidden"
          />
          <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-lg font-medium text-gray-700 mb-2">
            Arraste uma imagem aqui ou clique para selecionar
          </p>
          <p className="text-sm text-gray-500 mb-4">
            Formatos suportados: JPG, PNG, WebP, GIF (máx. 10MB)
          </p>
          <Button
            onClick={() => fileInputRef.current?.click()}
            variant="outline"
          >
            <Upload className="h-4 w-4 mr-2" />
            Selecionar Imagem
          </Button>
        </div>
      )}

      {currentImageUrl && !originalFile && (
        <div>
          <h3 className="text-sm font-medium text-gray-700 mb-2">Imagem Atual</h3>
          <div className="border rounded-lg p-4">
            <img
              src={currentImageUrl}
              alt={altText || assetKey}
              className="w-full h-48 object-cover rounded"
            />
          </div>
        </div>
      )}

      {originalFile && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">Preview da Compressão</h3>
            <button
              onClick={handleReset}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-gray-700">Original</h4>
                <span className="text-sm text-gray-500">
                  {formatFileSize(originalFile.size)}
                </span>
              </div>
              <div className="border rounded-lg overflow-hidden">
                <img
                  src={originalPreview}
                  alt="Original"
                  className="w-full h-48 object-cover"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-gray-700">Otimizada</h4>
                <span className="text-sm text-green-600 font-medium">
                  {compressedFile ? formatFileSize(compressedFile.size) : 'Comprimindo...'}
                </span>
              </div>
              <div className="border rounded-lg overflow-hidden relative">
                {isCompressing ? (
                  <div className="flex items-center justify-center h-48 bg-gray-100">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  </div>
                ) : (
                  <img
                    src={compressedPreview}
                    alt="Compressed"
                    className="w-full h-48 object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          {compressedFile && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center">
                <Check className="h-5 w-5 text-green-600 mr-2" />
                <div>
                  <p className="text-sm font-medium text-green-900">
                    Redução de {compressionRate}%
                  </p>
                  <p className="text-xs text-green-700">
                    De {formatFileSize(originalFile.size)} para {formatFileSize(compressedFile.size)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Texto Alternativo (Acessibilidade)
            </label>
            <input
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Descreva a imagem para acessibilidade"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="flex justify-end space-x-3">
            {onCancel && (
              <Button
                onClick={onCancel}
                variant="outline"
                disabled={isUploading}
              >
                Cancelar
              </Button>
            )}
            <Button
              onClick={handleUploadClick}
              disabled={!compressedFile || isUploading}
            >
              {isUploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Enviando...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Confirmar Upload
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
