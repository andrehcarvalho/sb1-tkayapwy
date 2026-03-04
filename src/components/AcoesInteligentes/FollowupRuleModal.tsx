import { useState, useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

interface FollowupRule {
  id: string;
  category: string;
  service_name: string | null;
  followup_days: number;
  is_active: boolean;
}

interface Props {
  rule: FollowupRule | null;
  onClose: () => void;
  onSave: () => void;
}

interface ServiceCategory {
  name: string;
}

interface Service {
  name: string;
  category: string;
}

const SUGGESTED_RULES = [
  { category: 'Cabelo', service: 'Coloração', days: 30, icon: '🎨' },
  { category: 'Cabelo', service: 'Corte', days: 21, icon: '✂️' },
  { category: 'Cabelo', service: 'Hidratação', days: 15, icon: '💧' },
  { category: 'Sobrancelha', service: null, days: 15, icon: '👁️' },
  { category: 'Manicure', service: null, days: 7, icon: '💅' },
  { category: 'Pedicure', service: null, days: 14, icon: '🦶' },
  { category: 'Barba', service: null, days: 7, icon: '🧔' },
  { category: 'Depilação', service: null, days: 20, icon: '✨' },
];

export default function FollowupRuleModal({ rule, onClose, onSave }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [filteredServices, setFilteredServices] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    category: rule?.category || '',
    service_name: rule?.service_name || '',
    followup_days: rule?.followup_days || 30,
    is_active: rule?.is_active ?? true,
  });

  const [showSuggestions, setShowSuggestions] = useState(!rule);

  useEffect(() => {
    loadCategories();
    loadServices();
  }, []);

  useEffect(() => {
    if (formData.category) {
      const filtered = services
        .filter(s => s.category === formData.category)
        .map(s => s.name);
      setFilteredServices(filtered);
    } else {
      setFilteredServices([]);
    }
  }, [formData.category, services]);

  async function loadCategories() {
    try {
      const { data, error } = await supabase
        .from('service_categories')
        .select('name')
        .eq('user_id', user?.id)
        .order('name');

      if (error) throw error;
      setCategories(data?.map(c => c.name) || []);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  }

  async function loadServices() {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('name, category')
        .eq('user_id', user?.id)
        .order('name');

      if (error) throw error;
      setServices(data || []);
    } catch (error) {
      console.error('Error loading services:', error);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!formData.category) {
      showToast('Selecione uma categoria', 'error');
      return;
    }

    if (formData.followup_days < 1 || formData.followup_days > 365) {
      showToast('Os dias devem estar entre 1 e 365', 'error');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        user_id: user?.id,
        category: formData.category,
        service_name: formData.service_name || null,
        followup_days: formData.followup_days,
        is_active: formData.is_active,
      };

      if (rule) {
        const { error } = await supabase
          .from('service_followup_rules')
          .update(payload)
          .eq('id', rule.id);

        if (error) throw error;
        showToast('Regra atualizada com sucesso', 'success');
      } else {
        const { error } = await supabase
          .from('service_followup_rules')
          .insert(payload);

        if (error) throw error;
        showToast('Regra criada com sucesso', 'success');
      }

      onSave();
    } catch (error) {
      console.error('Error saving rule:', error);
      showToast('Erro ao salvar regra', 'error');
    } finally {
      setLoading(false);
    }
  }

  function applySuggestion(suggestion: typeof SUGGESTED_RULES[0]) {
    setFormData({
      ...formData,
      category: suggestion.category,
      service_name: suggestion.service || '',
      followup_days: suggestion.days,
    });
    setShowSuggestions(false);
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-lg max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">
            {rule ? 'Editar Regra' : 'Nova Regra de Follow-up'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {showSuggestions && !rule && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-blue-600" />
                <h3 className="font-medium text-blue-900">Sugestões Inteligentes</h3>
              </div>
              <p className="text-sm text-blue-700 mb-4">
                Selecione uma sugestão baseada no seu tipo de negócio:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SUGGESTED_RULES.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => applySuggestion(suggestion)}
                    className="text-left p-3 bg-white hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xl">{suggestion.icon}</span>
                      <span className="font-medium text-gray-900">{suggestion.category}</span>
                    </div>
                    {suggestion.service && (
                      <p className="text-sm text-gray-600">{suggestion.service}</p>
                    )}
                    <p className="text-xs text-blue-600 mt-1">
                      Follow-up em {suggestion.days} dias
                    </p>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSuggestions(false)}
                className="mt-4 text-sm text-blue-600 hover:text-blue-700"
              >
                Criar regra personalizada
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Categoria *
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value, service_name: '' })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            >
              <option value="">Selecione uma categoria</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Escolha a categoria de serviço para aplicar esta regra
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Serviço Específico (opcional)
            </label>
            <select
              value={formData.service_name}
              onChange={(e) => setFormData({ ...formData, service_name: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={!formData.category}
            >
              <option value="">Todos os serviços da categoria</option>
              {filteredServices.map((service) => (
                <option key={service} value={service}>{service}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Deixe em branco para aplicar a todos os serviços da categoria
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Dias para Follow-up *
            </label>
            <input
              type="number"
              min="1"
              max="365"
              value={formData.followup_days}
              onChange={(e) => setFormData({ ...formData, followup_days: parseInt(e.target.value) || 0 })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              Quantos dias após o último serviço fazer o follow-up (1-365 dias)
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="is_active"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="is_active" className="text-sm text-gray-700">
              Ativar regra imediatamente
            </label>
          </div>

          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">Preview da Regra</h4>
            <p className="text-sm text-gray-600">
              {formData.category ? (
                <>
                  Clientes que fizeram{' '}
                  <span className="font-semibold text-gray-900">
                    {formData.service_name || `qualquer serviço de ${formData.category}`}
                  </span>{' '}
                  há{' '}
                  <span className="font-semibold text-gray-900">
                    {formData.followup_days} {formData.followup_days === 1 ? 'dia' : 'dias'}
                  </span>{' '}
                  ou mais serão listados para follow-up.
                </>
              ) : (
                <span className="italic">Selecione uma categoria para ver o preview</span>
              )}
            </p>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Salvando...' : rule ? 'Atualizar' : 'Criar Regra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
