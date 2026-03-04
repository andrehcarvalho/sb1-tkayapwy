import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Calendar, Users, TrendingUp, Info } from 'lucide-react';
import { useOccupancyRateDetailed } from '../../hooks/useDashboardData';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function OccupancyRateDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { startDate, endDate } = location.state || {
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    endDate: new Date(),
  };

  const { data: staffDetails, loading, error } = useOccupancyRateDetailed(startDate, endDate);

  const totalAvailableMinutes = staffDetails.reduce((sum, s) => sum + s.availableMinutes, 0);
  const totalOccupiedMinutes = staffDetails.reduce((sum, s) => sum + s.occupiedMinutes, 0);
  const totalBlockedMinutes = staffDetails.reduce((sum, s) => sum + s.blockedMinutes, 0);
  const totalAppointments = staffDetails.reduce((sum, s) => sum + s.appointmentCount, 0);
  const overallOccupancyRate = totalAvailableMinutes > 0
    ? (totalOccupiedMinutes / totalAvailableMinutes) * 100
    : 0;

  const formatMinutesToHours = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hours}h${mins.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Voltar
          </button>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Detalhamento da Taxa de Ocupação</h1>
              <p className="text-gray-600 mt-2 flex items-center">
                <Calendar className="w-4 h-4 mr-2" />
                {format(startDate, "dd 'de' MMMM", { locale: ptBR })} até {format(endDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
              </p>
            </div>
          </div>
        </div>

        {loading && (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Carregando dados...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Overall Summary Card */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg shadow-lg p-6 mb-8 text-white">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div>
                  <p className="text-blue-100 text-sm mb-1">Taxa Geral de Ocupação</p>
                  <p className="text-4xl font-bold">{overallOccupancyRate.toFixed(1)}%</p>
                </div>
                <div>
                  <p className="text-blue-100 text-sm mb-1 flex items-center">
                    <Users className="w-4 h-4 mr-1" />
                    Profissionais Ativos
                  </p>
                  <p className="text-3xl font-semibold">{staffDetails.length}</p>
                </div>
                <div>
                  <p className="text-blue-100 text-sm mb-1 flex items-center">
                    <Clock className="w-4 h-4 mr-1" />
                    Tempo Disponível
                  </p>
                  <p className="text-3xl font-semibold">{formatMinutesToHours(totalAvailableMinutes)}</p>
                </div>
                <div>
                  <p className="text-blue-100 text-sm mb-1 flex items-center">
                    <TrendingUp className="w-4 h-4 mr-1" />
                    Total de Agendamentos
                  </p>
                  <p className="text-3xl font-semibold">{totalAppointments}</p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-6">
                <div className="flex justify-between text-sm text-blue-100 mb-2">
                  <span>Ocupado: {formatMinutesToHours(totalOccupiedMinutes)}</span>
                  <span>Disponível: {formatMinutesToHours(totalAvailableMinutes)}</span>
                </div>
                <div className="w-full bg-blue-800 rounded-full h-4">
                  <div
                    className="bg-green-400 h-4 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(overallOccupancyRate, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Info Card */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-start">
                <Info className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                <div className="text-sm text-blue-900">
                  <p className="font-semibold mb-2">Como a Taxa de Ocupação é Calculada:</p>
                  <ul className="space-y-1 list-disc list-inside">
                    <li><strong>Horário Personalizado:</strong> Usa os turnos configurados especificamente para o profissional</li>
                    <li><strong>Horário do Salão:</strong> Usado quando o profissional não tem turnos personalizados</li>
                    <li><strong>Bloqueios:</strong> Dias de folga, férias ou indisponibilidades configuradas</li>
                    <li><strong>Ocupação:</strong> Tempo total de todos os agendamentos (pendentes e finalizados)</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Staff Details Cards */}
            {staffDetails.length === 0 ? (
              <div className="bg-white rounded-lg shadow p-8 text-center">
                <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-600 text-lg">Nenhum profissional ativo encontrado neste período</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {staffDetails.map((staff) => {
                  const baseMinutes = staff.usesCustomShifts ? staff.shiftMinutes : staff.salonMinutes;
                  const occupiedPercent = staff.availableMinutes > 0
                    ? (staff.occupiedMinutes / staff.availableMinutes) * 100
                    : 0;
                  const blockedPercent = baseMinutes > 0
                    ? (staff.blockedMinutes / baseMinutes) * 100
                    : 0;
                  const freePercent = staff.availableMinutes > 0
                    ? (staff.freeMinutes / staff.availableMinutes) * 100
                    : 0;

                  return (
                    <div key={staff.staffId} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow">
                      {/* Header */}
                      <div className="bg-gradient-to-r from-gray-800 to-gray-700 text-white p-4 rounded-t-lg">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xl font-bold">{staff.staffName}</h3>
                          <span className="text-3xl font-bold">{staff.occupancyRate.toFixed(1)}%</span>
                        </div>
                        <p className="text-gray-300 text-sm mt-1">
                          {staff.usesCustomShifts ? 'Horário Personalizado' : 'Horário do Salão'}
                        </p>
                      </div>

                      {/* Content */}
                      <div className="p-5">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 gap-4 mb-4">
                          <div className="bg-gray-50 p-3 rounded">
                            <p className="text-gray-600 text-xs mb-1">Tempo Base</p>
                            <p className="text-lg font-semibold text-gray-900">{formatMinutesToHours(baseMinutes)}</p>
                          </div>
                          <div className="bg-red-50 p-3 rounded">
                            <p className="text-red-600 text-xs mb-1">Bloqueios</p>
                            <p className="text-lg font-semibold text-red-700">{formatMinutesToHours(staff.blockedMinutes)}</p>
                          </div>
                          <div className="bg-blue-50 p-3 rounded">
                            <p className="text-blue-600 text-xs mb-1">Disponível</p>
                            <p className="text-lg font-semibold text-blue-700">{formatMinutesToHours(staff.availableMinutes)}</p>
                          </div>
                          <div className="bg-green-50 p-3 rounded">
                            <p className="text-green-600 text-xs mb-1">Ocupado</p>
                            <p className="text-lg font-semibold text-green-700">{formatMinutesToHours(staff.occupiedMinutes)}</p>
                          </div>
                        </div>

                        {/* Visual Breakdown */}
                        <div className="mb-4">
                          <p className="text-sm font-medium text-gray-700 mb-2">Distribuição do Tempo:</p>
                          <div className="flex h-8 rounded-lg overflow-hidden">
                            {staff.blockedMinutes > 0 && (
                              <div
                                className="bg-red-400 flex items-center justify-center text-white text-xs font-medium"
                                style={{ width: `${blockedPercent}%` }}
                                title={`Bloqueado: ${formatMinutesToHours(staff.blockedMinutes)}`}
                              >
                                {blockedPercent > 10 && `${blockedPercent.toFixed(0)}%`}
                              </div>
                            )}
                            {staff.occupiedMinutes > 0 && (
                              <div
                                className="bg-green-500 flex items-center justify-center text-white text-xs font-medium"
                                style={{ width: `${occupiedPercent}%` }}
                                title={`Ocupado: ${formatMinutesToHours(staff.occupiedMinutes)}`}
                              >
                                {occupiedPercent > 10 && `${occupiedPercent.toFixed(0)}%`}
                              </div>
                            )}
                            {staff.freeMinutes > 0 && (
                              <div
                                className="bg-gray-300 flex items-center justify-center text-gray-700 text-xs font-medium"
                                style={{ width: `${freePercent}%` }}
                                title={`Livre: ${formatMinutesToHours(staff.freeMinutes)}`}
                              >
                                {freePercent > 10 && `${freePercent.toFixed(0)}%`}
                              </div>
                            )}
                          </div>
                          <div className="flex justify-between text-xs text-gray-500 mt-1">
                            <span>0%</span>
                            <span>100%</span>
                          </div>
                        </div>

                        {/* Appointments */}
                        <div className="pt-3 border-t border-gray-200">
                          <p className="text-sm text-gray-600">
                            <span className="font-semibold">{staff.appointmentCount}</span> agendamento{staff.appointmentCount !== 1 ? 's' : ''} no período
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Summary Totals */}
            {staffDetails.length > 0 && (
              <div className="bg-white rounded-lg shadow-md p-6 mt-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Resumo Geral</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-gray-600 text-sm mb-1">Total Disponível</p>
                    <p className="text-2xl font-bold text-blue-600">{formatMinutesToHours(totalAvailableMinutes)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-sm mb-1">Total Ocupado</p>
                    <p className="text-2xl font-bold text-green-600">{formatMinutesToHours(totalOccupiedMinutes)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-sm mb-1">Total Bloqueado</p>
                    <p className="text-2xl font-bold text-red-600">{formatMinutesToHours(totalBlockedMinutes)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-sm mb-1">Total Livre</p>
                    <p className="text-2xl font-bold text-gray-600">{formatMinutesToHours(totalAvailableMinutes - totalOccupiedMinutes)}</p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
