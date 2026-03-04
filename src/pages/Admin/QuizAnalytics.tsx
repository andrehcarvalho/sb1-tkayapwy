import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Download, TrendingUp, Users, CheckCircle, Target } from 'lucide-react';

interface QuizResponse {
  id: string;
  session_id: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  business_type: string | null;
  team_size: string | null;
  no_count: number;
  result_type: string | null;
  video_watched: boolean;
  converted_to_signup: boolean;
  last_step_reached: number;
  device_type: string | null;
  utm_source: string | null;
}

const COLORS = ['#ec4899', '#f43f5e', '#fb923c', '#fbbf24', '#a3e635', '#34d399'];

export default function QuizAnalytics() {
  const [responses, setResponses] = useState<QuizResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchResponses();
  }, [filter]);

  const fetchResponses = async () => {
    try {
      let query = supabase
        .from('quiz_responses')
        .select('*')
        .order('created_at', { ascending: false });

      if (filter === 'today') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        query = query.gte('created_at', today.toISOString());
      } else if (filter === '7days') {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        query = query.gte('created_at', sevenDaysAgo.toISOString());
      } else if (filter === '30days') {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        query = query.gte('created_at', thirtyDaysAgo.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;

      setResponses(data || []);
    } catch (error) {
      console.error('Error fetching quiz responses:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalSessions = responses.filter((r) => r.business_type !== null).length;
  const completedSessions = responses.filter((r) => r.completed_at !== null).length;
  const convertedSessions = responses.filter((r) => r.converted_to_signup).length;
  const completionRate = totalSessions > 0 ? (completedSessions / totalSessions) * 100 : 0;
  const conversionRate = completedSessions > 0 ? (convertedSessions / completedSessions) * 100 : 0;
  const avgStepsReached =
    responses.length > 0
      ? responses.reduce((sum, r) => sum + r.last_step_reached, 0) / responses.length
      : 0;

  const businessTypeData = responses
    .filter((r) => r.business_type)
    .reduce((acc: any, r) => {
      const type = r.business_type || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

  const businessTypeChartData = Object.entries(businessTypeData).map(([name, value]) => ({
    name,
    value,
  }));

  const deviceTypeData = responses
    .filter((r) => r.device_type)
    .reduce((acc: any, r) => {
      const type = r.device_type || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

  const deviceTypeChartData = Object.entries(deviceTypeData).map(([name, value]) => ({
    name,
    value,
  }));

  const funnelData = [];
  for (let step = 1; step <= 14; step++) {
    const count = responses.filter((r) => r.last_step_reached >= step).length;
    funnelData.push({ step: `Step ${step}`, count });
  }

  const exportToCSV = () => {
    const headers = [
      'Session ID',
      'Created At',
      'Completed',
      'Business Type',
      'Team Size',
      'No Count',
      'Result Type',
      'Video Watched',
      'Converted',
      'Last Step',
      'Device',
      'UTM Source',
    ];

    const rows = responses.map((r) => [
      r.session_id,
      new Date(r.created_at).toLocaleString(),
      r.completed_at ? 'Yes' : 'No',
      r.business_type || '',
      r.team_size || '',
      r.no_count,
      r.result_type || '',
      r.video_watched ? 'Yes' : 'No',
      r.converted_to_signup ? 'Yes' : 'No',
      r.last_step_reached,
      r.device_type || '',
      r.utm_source || '',
    ]);

    const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz_responses_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-pink-500 border-t-transparent mb-4" />
          <p className="text-gray-600">Carregando analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Quiz Analytics</h1>

        <div className="flex gap-4">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500"
          >
            <option value="all">Todos os Períodos</option>
            <option value="today">Hoje</option>
            <option value="7days">Últimos 7 Dias</option>
            <option value="30days">Últimos 30 Dias</option>
          </select>

          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 bg-pink-500 text-white rounded-lg hover:bg-pink-600 transition-colors"
          >
            <Download size={20} />
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-md">
          <div className="flex items-center gap-3 mb-2">
            <Users className="text-pink-500" size={24} />
            <h3 className="text-sm font-medium text-gray-600">Total Sessões</h3>
          </div>
          <p className="text-3xl font-bold text-gray-800">{totalSessions}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md">
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle className="text-green-500" size={24} />
            <h3 className="text-sm font-medium text-gray-600">Completas</h3>
          </div>
          <p className="text-3xl font-bold text-gray-800">{completedSessions}</p>
          <p className="text-sm text-gray-500 mt-1">{completionRate.toFixed(1)}% taxa</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md">
          <div className="flex items-center gap-3 mb-2">
            <Target className="text-blue-500" size={24} />
            <h3 className="text-sm font-medium text-gray-600">Conversões</h3>
          </div>
          <p className="text-3xl font-bold text-gray-800">{convertedSessions}</p>
          <p className="text-sm text-gray-500 mt-1">{conversionRate.toFixed(1)}% taxa</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp className="text-purple-500" size={24} />
            <h3 className="text-sm font-medium text-gray-600">Média Steps</h3>
          </div>
          <p className="text-3xl font-bold text-gray-800">{avgStepsReached.toFixed(1)}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp className="text-orange-500" size={24} />
            <h3 className="text-sm font-medium text-gray-600">Vídeos Assistidos</h3>
          </div>
          <p className="text-3xl font-bold text-gray-800">
            {responses.filter((r) => r.video_watched).length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-md">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Funil de Conversão</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={funnelData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="step" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#ec4899" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Tipos de Negócio</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={businessTypeChartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label
              >
                {businessTypeChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Dispositivos</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={deviceTypeChartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label
              >
                {deviceTypeChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">Sessões Recentes</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tipo Negócio
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  No Count
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Resultado
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Último Step
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {responses.slice(0, 50).map((response) => (
                <tr key={response.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(response.created_at).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {response.business_type || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {response.no_count}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        response.result_type === 'critical'
                          ? 'bg-red-100 text-red-800'
                          : response.result_type === 'warning'
                          ? 'bg-yellow-100 text-yellow-800'
                          : response.result_type === 'good'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {response.result_type || '-'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {response.last_step_reached}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {response.converted_to_signup ? (
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Convertido
                      </span>
                    ) : response.completed_at ? (
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        Completo
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        Incompleto
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
