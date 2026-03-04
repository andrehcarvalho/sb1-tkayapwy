import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Power, PowerOff, Clock, TrendingUp, Users, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import FollowupRuleModal from '../../components/AcoesInteligentes/FollowupRuleModal';
import ClientFollowupList from '../../components/AcoesInteligentes/ClientFollowupList';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

interface FollowupRule {
  id: string;
  category: string;
  service_name: string | null;
  followup_days: number;
  is_active: boolean;
  created_at: string;
}

interface FollowupStats {
  total_rules: number;
  active_rules: number;
  clients_needing_followup: number;
}

export default function Tab2() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rules, setRules] = useState<FollowupRule[]>([]);
  const [stats, setStats] = useState<FollowupStats>({ total_rules: 0, active_rules: 0, clients_needing_followup: 0 });
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<FollowupRule | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<FollowupRule | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user?.id, refreshKey]);

  // Update stats whenever rules change
  useEffect(() => {
    if (rules.length > 0) {
      updateStatsFromRules();
    }
  }, [rules]);

  async function loadData() {
    setLoading(true);
    try {
      // Load rules first
      const { data: rulesData, error: rulesError } = await supabase
        .from('service_followup_rules')
        .select('*')
        .eq('user_id', user?.id)
        .order('category', { ascending: true })
        .order('service_name', { ascending: true });

      if (rulesError) throw rulesError;
      setRules(rulesData || []);

      // Load clients needing followup
      const { data: clientsData, error: clientsError } = await supabase
        .rpc('get_clients_needing_followup', { p_user_id: user?.id });

      if (clientsError) throw clientsError;

      // Calculate stats with fresh data
      const activeRulesCount = (rulesData || []).filter(r => r.is_active).length;

      setStats({
        total_rules: (rulesData || []).length,
        active_rules: activeRulesCount,
        clients_needing_followup: clientsData?.length || 0,
      });
    } catch (error) {
      console.error('Error loading data:', error);
      showToast('Erro ao carregar dados', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function updateStatsFromRules() {
    try {
      const { data: clientsData, error: clientsError } = await supabase
        .rpc('get_clients_needing_followup', { p_user_id: user?.id });

      if (clientsError) throw clientsError;

      const activeRulesCount = rules.filter(r => r.is_active).length;

      setStats({
        total_rules: rules.length,
        active_rules: activeRulesCount,
        clients_needing_followup: clientsData?.length || 0,
      });
    } catch (error) {
      console.error('Error updating stats:', error);
    }
  }

  async function handleToggleActive(rule: FollowupRule) {
    try {
      const { error } = await supabase
        .from('service_followup_rules')
        .update({ is_active: !rule.is_active })
        .eq('id', rule.id);

      if (error) throw error;

      showToast(`Regra ${!rule.is_active ? 'ativada' : 'desativada'} com sucesso`, 'success');
      setRefreshKey(prev => prev + 1);
    } catch (error) {
      console.error('Error toggling rule:', error);
      showToast('Erro ao alterar status da regra', 'error');
    }
  }

  function handleDeleteRule(rule: FollowupRule) {
    setRuleToDelete(rule);
    setIsDeleteModalOpen(true);
  }

  async function confirmDelete() {
    if (!ruleToDelete) return;

    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from('service_followup_rules')
        .delete()
        .eq('id', ruleToDelete.id);

      if (error) throw error;

      showToast('Regra excluída com sucesso', 'success');
      setRefreshKey(prev => prev + 1);
      setIsDeleteModalOpen(false);
      setRuleToDelete(null);
    } catch (error) {
      console.error('Error deleting rule:', error);
      showToast('Erro ao excluir regra', 'error');
    } finally {
      setIsDeleting(false);
    }
  }

  function handleEditRule(rule: FollowupRule) {
    setEditingRule(rule);
    setIsModalOpen(true);
  }

  function handleNewRule() {
    setEditingRule(null);
    setIsModalOpen(true);
  }

  function handleCloseModal() {
    setIsModalOpen(false);
    setEditingRule(null);
  }

  function handleRuleSaved() {
    setRefreshKey(prev => prev + 1);
    handleCloseModal();
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total de Regras</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total_rules}</p>
            </div>
            <Clock className="h-12 w-12 text-blue-500 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Regras Ativas</p>
              <p className="text-3xl font-bold text-green-600 mt-1">{stats.active_rules}</p>
            </div>
            <TrendingUp className="h-12 w-12 text-green-500 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Clientes para Follow-up</p>
              <p className="text-3xl font-bold text-orange-600 mt-1">{stats.clients_needing_followup}</p>
            </div>
            <Users className="h-12 w-12 text-orange-500 opacity-20" />
          </div>
        </div>
      </div>

      {/* Rules Management Section */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="p-6 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Minhas Regras de Follow-up</h2>
              <p className="text-sm text-gray-600 mt-1">
                Crie regras personalizadas para acompanhar seus clientes
              </p>
            </div>
            <button
              onClick={handleNewRule}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-5 w-5" />
              Nova Regra
            </button>
          </div>
        </div>

        <div className="p-6">
          {rules.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Nenhuma regra cadastrada
              </h3>
              <p className="text-gray-600 mb-6">
                Crie sua primeira regra para começar a fazer follow-up automático dos seus clientes
              </p>
              <button
                onClick={handleNewRule}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Plus className="h-5 w-5" />
                Criar Primeira Regra
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Categoria
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Serviço
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Dias para Follow-up
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{rule.category}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-600">
                          {rule.service_name || (
                            <span className="italic text-gray-400">Todos os serviços</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {rule.followup_days} {rule.followup_days === 1 ? 'dia' : 'dias'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {rule.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <Power className="h-3 w-3" />
                            Ativa
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            <PowerOff className="h-3 w-3" />
                            Inativa
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleToggleActive(rule)}
                            className={`p-2 rounded-lg transition-colors ${
                              rule.is_active
                                ? 'text-orange-600 hover:bg-orange-50'
                                : 'text-green-600 hover:bg-green-50'
                            }`}
                            title={rule.is_active ? 'Desativar' : 'Ativar'}
                          >
                            {rule.is_active ? (
                              <PowerOff className="h-4 w-4" />
                            ) : (
                              <Power className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            onClick={() => handleEditRule(rule)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteRule(rule)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Client Followup List */}
      {stats.total_rules > 0 && (
        <ClientFollowupList refreshKey={refreshKey} />
      )}

      {/* Rule Modal */}
      {isModalOpen && (
        <FollowupRuleModal
          rule={editingRule}
          onClose={handleCloseModal}
          onSave={handleRuleSaved}
        />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setRuleToDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Excluir Regra de Follow-up"
        message={
          ruleToDelete
            ? `Tem certeza que deseja excluir a regra de follow-up para "${ruleToDelete.service_name || 'todos os serviços'}" da categoria "${ruleToDelete.category}"? Esta ação não pode ser desfeita.`
            : 'Tem certeza que deseja excluir esta regra?'
        }
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  );
}
