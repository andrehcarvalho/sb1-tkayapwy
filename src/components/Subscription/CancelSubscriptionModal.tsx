import { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface CancelSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  currentPeriodEnd: number;
  amount: number;
  currency: string;
  isLoading: boolean;
}

export default function CancelSubscriptionModal({
  isOpen,
  onClose,
  onConfirm,
  currentPeriodEnd,
  amount,
  currency,
  isLoading,
}: CancelSubscriptionModalProps) {
  const [confirmed, setConfirmed] = useState(false);

  if (!isOpen) return null;

  const endDate = new Date(currentPeriodEnd * 1000);
  const formattedDate = format(endDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const formattedAmount = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount / 100);

  const handleConfirm = () => {
    if (confirmed) {
      onConfirm();
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-lg max-w-[90%] sm:max-w-md w-full shadow-xl">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Cancelar Assinatura</h2>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex items-start gap-3 mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-medium mb-1">Tem certeza que deseja cancelar?</p>
              <p>Esta ação cancelará a renovação automática da sua assinatura.</p>
            </div>
          </div>

          <div className="space-y-4 mb-6">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Valor Pago</span>
                <span className="text-sm font-semibold text-gray-900">{formattedAmount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Acesso até</span>
                <span className="text-sm font-semibold text-gray-900">{formattedDate}</span>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-900">
                <span className="font-semibold">Importante:</span> Você manterá acesso completo ao sistema até{' '}
                {formattedDate}, mesmo após o cancelamento.
              </p>
            </div>
          </div>

          <label className="flex items-start gap-4 mb-6 cursor-pointer p-4 bg-gray-50 border-2 border-gray-300 rounded-lg hover:border-gray-400 hover:bg-gray-100 transition-all">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={isLoading}
              className="mt-0.5 w-6 h-6 text-blue-600 border-gray-400 rounded focus:ring-blue-500 focus:ring-2 cursor-pointer"
            />
            <span className="text-sm text-gray-900 font-medium leading-relaxed">
              Confirmo que entendo que perderei acesso após {formattedDate} e que a renovação automática será cancelada.
            </span>
          </label>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
            >
              Manter Assinatura
            </button>
            <button
              onClick={handleConfirm}
              disabled={!confirmed || isLoading}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Cancelando...' : 'Confirmar Cancelamento'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
