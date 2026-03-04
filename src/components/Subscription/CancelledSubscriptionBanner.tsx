import { AlertCircle, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface CancelledSubscriptionBannerProps {
  currentPeriodEnd: number;
}

export default function CancelledSubscriptionBanner({ currentPeriodEnd }: CancelledSubscriptionBannerProps) {
  const navigate = useNavigate();
  const endDate = new Date(currentPeriodEnd * 1000);
  const daysRemaining = differenceInDays(endDate, new Date());
  const formattedDate = format(endDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  return (
    <div className="mb-6 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-lg p-4 shadow-sm animate-fade-in">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          <AlertCircle className="w-6 h-6 text-amber-600" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-amber-900 mb-1">
            Assinatura Cancelada
          </h3>
          <p className="text-amber-800 mb-3">
            Sua assinatura foi cancelada e você terá acesso até{' '}
            <span className="font-semibold">{formattedDate}</span>
            {daysRemaining > 0 && (
              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                {daysRemaining} {daysRemaining === 1 ? 'dia restante' : 'dias restantes'}
              </span>
            )}
          </p>
          <button
            onClick={() => navigate('/perfil')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium shadow-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Reativar Minha Assinatura
          </button>
        </div>
      </div>
    </div>
  );
}
