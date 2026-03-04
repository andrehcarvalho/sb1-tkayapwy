import React, { useState, useEffect } from 'react';
import { X, Target } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { startOfMonth } from 'date-fns';

interface GoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  month: Date;
  existingGoal?: {
    id: string;
    revenueGoal: number;
    appointmentGoal: number;
    newClientGoal: number;
    occupancyGoal: number;
  } | null;
  onSaved: () => void;
}

export function GoalModal({ isOpen, onClose, month, existingGoal, onSaved }: GoalModalProps) {
  const { user } = useAuth();
  const [revenueGoal, setRevenueGoal] = useState('');
  const [appointmentGoal, setAppointmentGoal] = useState('');
  const [newClientGoal, setNewClientGoal] = useState('');
  const [occupancyGoal, setOccupancyGoal] = useState('75');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (existingGoal) {
      setRevenueGoal(existingGoal.revenueGoal.toString());
      setAppointmentGoal(existingGoal.appointmentGoal.toString());
      setNewClientGoal(existingGoal.newClientGoal.toString());
      setOccupancyGoal(existingGoal.occupancyGoal.toString());
    } else {
      setRevenueGoal('');
      setAppointmentGoal('');
      setNewClientGoal('');
      setOccupancyGoal('75');
    }
    setError('');
  }, [existingGoal, isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!user) return;

    const revenue = parseFloat(revenueGoal) || 0;
    const appointments = parseInt(appointmentGoal) || 0;
    const newClients = parseInt(newClientGoal) || 0;
    const occupancy = parseFloat(occupancyGoal) || 75;

    if (revenue <= 0 && appointments <= 0 && newClients <= 0) {
      setError('Defina pelo menos uma meta');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const monthStr = startOfMonth(month).toISOString().split('T')[0];

      const goalData = {
        user_id: user.id,
        month: monthStr,
        revenue_goal: revenue,
        appointment_goal: appointments,
        new_client_goal: newClients,
        occupancy_goal: occupancy,
        updated_at: new Date().toISOString(),
      };

      if (existingGoal) {
        const { error: updateError } = await supabase
          .from('business_goals')
          .update(goalData)
          .eq('id', existingGoal.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('business_goals')
          .insert([goalData]);

        if (insertError) throw insertError;
      }

      onSaved();
      onClose();
    } catch (err) {
      console.error('Error saving goal:', err);
      setError(err instanceof Error ? err.message : 'Erro ao salvar meta');
    } finally {
      setSaving(false);
    }
  };

  const monthName = month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-[90%] sm:max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Target className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Definir Metas</h2>
              <p className="text-sm text-gray-500 capitalize">{monthName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Meta de Faturamento (R$)
            </label>
            <Input
              type="number"
              value={revenueGoal}
              onChange={(e) => setRevenueGoal(e.target.value)}
              placeholder="Ex: 50000"
              min="0"
              step="100"
            />
            <p className="text-xs text-gray-500 mt-1">
              Quanto você deseja faturar neste mês?
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Meta de Agendamentos
            </label>
            <Input
              type="number"
              value={appointmentGoal}
              onChange={(e) => setAppointmentGoal(e.target.value)}
              placeholder="Ex: 200"
              min="0"
              step="1"
            />
            <p className="text-xs text-gray-500 mt-1">
              Quantos agendamentos você quer realizar?
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Meta de Novos Clientes
            </label>
            <Input
              type="number"
              value={newClientGoal}
              onChange={(e) => setNewClientGoal(e.target.value)}
              placeholder="Ex: 30"
              min="0"
              step="1"
            />
            <p className="text-xs text-gray-500 mt-1">
              Quantos novos clientes você quer conquistar?
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Meta de Ocupação (%)
            </label>
            <Input
              type="number"
              value={occupancyGoal}
              onChange={(e) => setOccupancyGoal(e.target.value)}
              placeholder="Ex: 75"
              min="0"
              max="100"
              step="1"
            />
            <p className="text-xs text-gray-500 mt-1">
              Qual percentual de ocupação da agenda você almeja?
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-gray-700">
              <strong>Dica:</strong> Defina metas desafiadoras mas realistas. Você poderá acompanhar
              seu progresso em tempo real nos gráficos do dashboard.
            </p>
          </div>
        </div>

        <div className="flex gap-3 p-6 border-t border-gray-200">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            className="flex-1"
            disabled={saving}
          >
            {saving ? 'Salvando...' : existingGoal ? 'Atualizar Metas' : 'Salvar Metas'}
          </Button>
        </div>
      </div>
    </div>
  );
}
