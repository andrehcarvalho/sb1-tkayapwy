import { useState, useEffect } from 'react';
import { MessageCircle, Calendar, Clock, Filter, RefreshCw, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatPhoneForWhatsApp } from '../../utils/phoneUtils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ClientFollowup {
  out_client_id: string;
  out_client_name: string;
  out_client_phone: string;
  out_client_phone_country: string;
  out_last_service_name: string;
  out_last_service_category: string;
  out_last_appointment_date: string;
  out_days_since_service: number;
  out_followup_rule_id: string;
  out_followup_days_configured: number;
  out_last_appointment_id: string;
}

interface MessageTemplate {
  id: string;
  template_name: string;
  message_template: string;
}

interface Props {
  refreshKey: number;
}

export default function ClientFollowupList({ refreshKey }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [clients, setClients] = useState<ClientFollowup[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [categories, setCategories] = useState<string[]>([]);
  const [sendingTo, setSendingTo] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      loadClientsNeedingFollowup();
      loadTemplates();
    }
  }, [user?.id, refreshKey]);

  async function loadClientsNeedingFollowup() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .rpc('get_clients_needing_followup', { p_user_id: user?.id });

      if (error) throw error;

      setClients(data || []);

      const uniqueCategories = [...new Set(data?.map((c: ClientFollowup) => c.out_last_service_category).filter(cat => cat) || [])];
      setCategories(uniqueCategories);
    } catch (error) {
      console.error('Error loading clients:', error);
      showToast('Erro ao carregar clientes', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function loadTemplates() {
    try {
      const { data, error } = await supabase
        .from('smart_actions_templates')
        .select('*')
        .eq('action_type', 'service_followup')
        .or(`user_id.eq.${user?.id},is_system.eq.true`)
        .order('template_name');

      if (error) throw error;
      setTemplates(data || []);
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  }

  function getUrgencyColor(days: number, configuredDays: number) {
    const ratio = days / configuredDays;
    if (ratio < 1.2) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    if (ratio < 2) return 'text-orange-600 bg-orange-50 border-orange-200';
    return 'text-red-600 bg-red-50 border-red-200';
  }

  function formatMessage(template: string, client: ClientFollowup): string {
    return template
      .replace(/\[NOME\]/g, client.out_client_name.split(' ')[0])
      .replace(/\[SERVICO\]/g, client.out_last_service_name)
      .replace(/\[CATEGORIA\]/g, client.out_last_service_category)
      .replace(/\[DIAS\]/g, client.out_days_since_service.toString())
      .replace(/\[DATA\]/g, format(new Date(client.out_last_appointment_date), "dd 'de' MMMM", { locale: ptBR }));
  }

  async function handleSendWhatsApp(client: ClientFollowup) {
    setSendingTo(client.out_client_id);

    const template = templates.find(t =>
      t.template_name.toLowerCase().includes(client.out_last_service_category.toLowerCase()) ||
      t.template_name.toLowerCase().includes('genérico')
    );

    const message = template
      ? formatMessage(template.message_template, client)
      : `Oi ${client.out_client_name.split(' ')[0]}! Sentimos sua falta por aqui! Já faz ${client.out_days_since_service} dias desde sua última visita. Vamos agendar seu retorno? 😊`;

    const whatsappPhone = formatPhoneForWhatsApp(client.out_client_phone, client.out_client_phone_country);
    const whatsappUrl = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;

    try {
      await supabase.from('smart_actions_history').insert({
        user_id: user?.id,
        action_type: 'service_followup',
        category: client.out_last_service_category,
        result: 'sent',
        metadata: {
          client_id: client.out_client_id,
          service_name: client.out_last_service_name,
          days_since_service: client.out_days_since_service,
          followup_rule_id: client.out_followup_rule_id,
        },
      });

      window.open(whatsappUrl, '_blank');
      showToast('Mensagem enviada! Abrindo WhatsApp...', 'success');

      setTimeout(() => {
        loadClientsNeedingFollowup();
      }, 2000);
    } catch (error) {
      console.error('Error logging action:', error);
    } finally {
      setSendingTo(null);
    }
  }

  const filteredClients = selectedCategory
    ? clients.filter(c => c.out_last_service_category === selectedCategory)
    : clients;

  const groupedByCategory = filteredClients.reduce((acc, client) => {
    const cat = client.out_last_service_category;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(client);
    return acc;
  }, {} as Record<string, ClientFollowup[]>);

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      </div>
    );
  }

  if (clients.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="text-center py-12">
          <MessageCircle className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Nenhum cliente precisa de follow-up no momento
          </h3>
          <p className="text-gray-600 max-w-md mx-auto">
            Os clientes aparecerão aqui automaticamente quando atingirem o número de dias configurado em suas regras ativas. Fique tranquilo, estamos monitorando!
          </p>
          <div className="mt-4 p-4 bg-blue-50 rounded-lg max-w-md mx-auto">
            <p className="text-sm text-blue-800">
              <strong>Como funciona:</strong> Se você configurou uma regra para 30 dias após o serviço de "Corte", o cliente aparecerá aqui exatamente 30 dias após o último corte realizado.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="p-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Clientes para Follow-up</h2>
            <p className="text-sm text-gray-600 mt-1">
              {filteredClients.length} {filteredClients.length === 1 ? 'cliente precisa' : 'clientes precisam'} de atenção
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadClientsNeedingFollowup}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Atualizar lista"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
            <Filter className="h-5 w-5 text-gray-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Todas as categorias</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {Object.entries(groupedByCategory).map(([category, categoryClients]) => (
          <div key={category}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">{category}</h3>
              <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                {categoryClients.length} {categoryClients.length === 1 ? 'cliente' : 'clientes'}
              </span>
            </div>

            <div className="space-y-3">
              {categoryClients.map((client) => (
                <div
                  key={client.out_client_id}
                  className={`border rounded-lg p-4 ${getUrgencyColor(client.out_days_since_service, client.out_followup_days_configured)}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900">{client.out_client_name}</h4>
                      <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <MessageCircle className="h-4 w-4" />
                          {client.out_client_phone}
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {client.out_last_appointment_date && format(new Date(client.out_last_appointment_date), "dd/MM/yyyy")}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {client.out_days_since_service} dias atrás
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 mt-1">
                        Último serviço: <span className="font-medium">{client.out_last_service_name}</span>
                      </p>
                    </div>

                    <button
                      onClick={() => handleSendWhatsApp(client)}
                      disabled={sendingTo === client.out_client_id}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {sendingTo === client.out_client_id ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          Enviando...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          Enviar WhatsApp
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
