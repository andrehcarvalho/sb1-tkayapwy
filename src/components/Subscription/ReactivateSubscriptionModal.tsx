import { X, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ReactivateSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  currentPeriodEnd: number;
  amount: number;
  currency: string;
  isLoading: boolean;
}

export default function ReactivateSubscriptionModal({
  isOpen,
  onClose,
  onConfirm,
  currentPeriodEnd,
  amount,
  currency,
  isLoading,
}: ReactivateSubscriptionModalProps) {
  if (!isOpen) return null;

  const endDate = new Date(currentPeriodEnd * 1000);
  const formattedDate = format(endDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const formattedAmount = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount / 100);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-lg max-w-[90%] sm:max-w-md w-full shadow-xl">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Reativar Assinatura</h2>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex items-start gap-3 mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
            <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-green-900">
              <p className="font-medium mb-1">Que bom ter você de volta!</p>
              <p>Sua assinatura será reativada e continuará normalmente.</p>
            </div>
          </div>

          <div className="space-y-4 mb-6">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Próxima Cobrança</span>
                <span className="text-sm font-semibold text-gray-900">{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Valor</span>
                <span className="text-sm font-semibold text-gray-900">{formattedAmount}</span>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-900">
                Ao reativar, sua assinatura continuará ativa e será renovada automaticamente em{' '}
                {formattedDate}.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={onConfirm}
              disabled={isLoading}
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
            >
              {isLoading ? 'Reativando...' : 'Reativar Assinatura'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
