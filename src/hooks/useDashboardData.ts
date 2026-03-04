import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface DashboardKPIs {
  totalRevenue: number;
  totalAppointments: number;
  avgTicket: number;
  newClients: number;
  occupancyRate: number;
  conversionRate: number;
}

export interface DailyRevenue {
  date: string;
  revenue: number;
  appointmentCount: number;
}

export interface TopService {
  serviceId: string;
  serviceName: string;
  category: string;
  totalRevenue?: number;
  appointmentCount: number;
  avgPrice?: number;
}

export interface PaymentDistribution {
  paymentMethod: string;
  totalRevenue: number;
  appointmentCount: number;
  percentage: number;
}

export interface StaffPerformance {
  staffId: string;
  staffName: string;
  totalRevenue: number;
  appointmentCount: number;
  avgTicket: number;
  occupancyRate: number;
}

export interface WeeklyOccupancy {
  dayOfWeek: number;
  dayName: string;
  availableHours: number;
  bookedHours: number;
  occupancyRate: number;
  appointmentCount: number;
}

export interface OccupancyHeatmap {
  dayOfWeek: number;
  hour: number;
  appointmentCount: number;
}

export interface OccupancyRateDetailed {
  staffId: string;
  staffName: string;
  usesCustomShifts: boolean;
  shiftMinutes: number;
  salonMinutes: number;
  blockedMinutes: number;
  availableMinutes: number;
  occupiedMinutes: number;
  freeMinutes: number;
  occupancyRate: number;
  appointmentCount: number;
}

export interface BusinessGoal {
  id: string;
  month: string;
  revenueGoal: number;
  appointmentGoal: number;
  newClientGoal: number;
  occupancyGoal: number;
}

export function useDashboardData(startDate: Date, endDate: Date) {
  const { user } = useAuth();
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchKPIs = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[useDashboardData] Fetching KPIs:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
      });

      const { data, error: rpcError } = await supabase.rpc('get_dashboard_kpis', {
        p_user_id: user.id,
        p_start_date: startDateStr,
        p_end_date: endDateStr,
      });

      if (rpcError) {
        console.error('[useDashboardData] RPC Error:', rpcError);
        throw rpcError;
      }

      console.log('[useDashboardData] Raw data from RPC:', data);

      // get_dashboard_kpis returns an array with a single row
      const row = Array.isArray(data) ? data[0] : data;

      if (row && typeof row === 'object') {
        const processedKpis = {
          totalRevenue: Number(row.total_revenue) || 0,
          totalAppointments: Number(row.total_appointments) || 0,
          avgTicket: Number(row.avg_ticket) || 0,
          newClients: Number(row.new_clients) || 0,
          occupancyRate: Number(row.occupancy_rate) || 0,
          conversionRate: Number(row.conversion_rate) || 0,
        };
        console.log('[useDashboardData] Processed KPIs:', processedKpis);
        setKpis(processedKpis);
      } else {
        console.warn('[useDashboardData] No data returned from RPC');
        setKpis({
          totalRevenue: 0,
          totalAppointments: 0,
          avgTicket: 0,
          newClients: 0,
          occupancyRate: 0,
          conversionRate: 0,
        });
      }
    } catch (err) {
      console.error('[useDashboardData] Error fetching KPIs:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar KPIs');
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    fetchKPIs();
  }, [fetchKPIs]);

  return { kpis, loading, error, refetch: fetchKPIs };
}

export function useDailyRevenue(startDate: Date, endDate: Date) {
  const { user } = useAuth();
  const [data, setData] = useState<DailyRevenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[useDailyRevenue] Fetching data:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
      });

      const { data: result, error: rpcError } = await supabase.rpc('get_daily_revenue', {
        p_user_id: user.id,
        p_start_date: startDateStr,
        p_end_date: endDateStr,
      });

      if (rpcError) {
        console.error('[useDailyRevenue] RPC Error:', rpcError);
        throw rpcError;
      }

      console.log('[useDailyRevenue] Raw data:', result);

      const processed = (result || []).map((item: any) => ({
        date: item.date,
        revenue: Number(item.revenue) || 0,
        appointmentCount: Number(item.appointment_count) || 0,
      }));

      console.log('[useDailyRevenue] Processed data:', processed);
      setData(processed);
    } catch (err) {
      console.error('[useDailyRevenue] Error:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar receita diária');
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}

export function useTopServices(startDate: Date, endDate: Date, limit = 5) {
  const { user } = useAuth();
  const [byRevenue, setByRevenue] = useState<TopService[]>([]);
  const [byCount, setByCount] = useState<TopService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[useTopServices] Fetching data:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
        limit,
      });

      const [revenueResult, countResult] = await Promise.all([
        supabase.rpc('get_top_services_by_revenue', {
          p_user_id: user.id,
          p_start_date: startDateStr,
          p_end_date: endDateStr,
          p_limit: limit,
        }),
        supabase.rpc('get_top_services_by_count', {
          p_user_id: user.id,
          p_start_date: startDateStr,
          p_end_date: endDateStr,
          p_limit: limit,
        }),
      ]);

      if (revenueResult.error) {
        console.error('[useTopServices] Revenue RPC Error:', revenueResult.error);
        throw revenueResult.error;
      }
      if (countResult.error) {
        console.error('[useTopServices] Count RPC Error:', countResult.error);
        throw countResult.error;
      }

      console.log('[useTopServices] Revenue data:', revenueResult.data);
      console.log('[useTopServices] Count data:', countResult.data);

      setByRevenue(
        (revenueResult.data || []).map((item: any) => ({
          serviceId: item.service_id,
          serviceName: item.service_name,
          category: item.category,
          totalRevenue: Number(item.total_revenue) || 0,
          appointmentCount: Number(item.appointment_count) || 0,
          avgPrice: Number(item.avg_price) || 0,
        }))
      );

      setByCount(
        (countResult.data || []).map((item: any) => ({
          serviceId: item.service_id,
          serviceName: item.service_name,
          category: item.category,
          appointmentCount: Number(item.appointment_count) || 0,
          totalRevenue: Number(item.total_revenue) || 0,
        }))
      );
    } catch (err) {
      console.error('[useTopServices] Error:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar serviços');
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate, limit]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { byRevenue, byCount, loading, error, refetch: fetch };
}

export function usePaymentDistribution(startDate: Date, endDate: Date) {
  const { user } = useAuth();
  const [data, setData] = useState<PaymentDistribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[usePaymentDistribution] Fetching data:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
      });

      const { data: result, error: rpcError } = await supabase.rpc('get_payment_method_distribution', {
        p_user_id: user.id,
        p_start_date: startDateStr,
        p_end_date: endDateStr,
      });

      if (rpcError) {
        console.error('[usePaymentDistribution] RPC Error:', rpcError);
        throw rpcError;
      }

      console.log('[usePaymentDistribution] Raw data:', result);

      setData(
        (result || []).map((item: any) => ({
          paymentMethod: item.payment_method,
          totalRevenue: Number(item.total_amount) || 0, // Fixed: was total_revenue, should be total_amount
          appointmentCount: Number(item.count) || 0, // Fixed: was appointment_count, should be count
          percentage: Number(item.percentage) || 0,
        }))
      );
    } catch (err) {
      console.error('[usePaymentDistribution] Error:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar distribuição de pagamentos');
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}

export function useStaffPerformance(startDate: Date, endDate: Date) {
  const { user } = useAuth();
  const [data, setData] = useState<StaffPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[useStaffPerformance] Fetching data:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
      });

      const { data: result, error: rpcError } = await supabase.rpc('get_staff_performance', {
        p_user_id: user.id,
        p_start_date: startDateStr,
        p_end_date: endDateStr,
      });

      if (rpcError) {
        console.error('[useStaffPerformance] RPC Error:', rpcError);
        throw rpcError;
      }

      console.log('[useStaffPerformance] Raw data:', result);

      setData(
        (result || []).map((item: any) => ({
          staffId: item.staff_id,
          staffName: item.staff_name,
          totalRevenue: Number(item.total_revenue) || 0,
          appointmentCount: Number(item.appointment_count) || 0,
          avgTicket: Number(item.avg_ticket) || 0,
          occupancyRate: Number(item.occupancy_rate) || 0,
        }))
      );
    } catch (err) {
      console.error('[useStaffPerformance] Error:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar performance');
      setData([]); // Ensure data is always an array
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}

export function useWeeklyOccupancy(startDate: Date, endDate: Date) {
  const { user } = useAuth();
  const [data, setData] = useState<WeeklyOccupancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[useWeeklyOccupancy] Fetching data:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
      });

      const { data: result, error: rpcError } = await supabase.rpc('get_weekly_occupancy', {
        p_user_id: user.id,
        p_start_date: startDateStr,
        p_end_date: endDateStr,
      });

      if (rpcError) {
        console.error('[useWeeklyOccupancy] RPC Error:', rpcError);
        throw rpcError;
      }

      console.log('[useWeeklyOccupancy] Raw data:', result);

      setData(
        (result || []).map((item: any) => ({
          dayOfWeek: Number(item.day_of_week),
          dayName: item.day_name,
          availableHours: Number(item.available_hours) || 0,
          bookedHours: Number(item.booked_hours) || 0,
          occupancyRate: Number(item.occupancy_rate) || 0,
          appointmentCount: Number(item.appointment_count) || 0,
        }))
      );
    } catch (err) {
      console.error('[useWeeklyOccupancy] Error:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar ocupação semanal');
      setData([]); // Ensure data is always an array
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}

export function useBusinessGoal(month: Date) {
  const { user } = useAuth();
  const [goal, setGoal] = useState<BusinessGoal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const monthStr = month.toISOString().split('T')[0].substring(0, 7) + '-01';

      const { data, error: queryError } = await supabase
        .from('business_goals')
        .select('*')
        .eq('user_id', user.id)
        .eq('month', monthStr)
        .maybeSingle();

      if (queryError) throw queryError;

      if (data) {
        setGoal({
          id: data.id,
          month: data.month,
          revenueGoal: Number(data.revenue_goal) || 0,
          appointmentGoal: Number(data.appointment_goal) || 0,
          newClientGoal: Number(data.new_client_goal) || 0,
          occupancyGoal: Number(data.occupancy_goal) || 75,
        });
      } else {
        setGoal(null);
      }
    } catch (err) {
      console.error('Error fetching business goal:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar meta');
    } finally {
      setLoading(false);
    }
  }, [user, month]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { goal, loading, error, refetch: fetch };
}

export function useOccupancyRateDetailed(startDate: Date, endDate: Date) {
  const { user } = useAuth();
  const [data, setData] = useState<OccupancyRateDetailed[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      console.log('[useOccupancyRateDetailed] Fetching data:', {
        userId: user.id,
        startDate: startDateStr,
        endDate: endDateStr,
      });

      const { data: result, error: rpcError } = await supabase.rpc('get_occupancy_rate_detailed', {
        p_user_id: user.id,
        p_start_date: startDateStr,
        p_end_date: endDateStr,
      });

      if (rpcError) {
        console.error('[useOccupancyRateDetailed] RPC Error:', rpcError);
        throw rpcError;
      }

      console.log('[useOccupancyRateDetailed] Raw data:', result);

      setData(
        (result || []).map((item: any) => ({
          staffId: item.staff_id,
          staffName: item.staff_name,
          usesCustomShifts: item.uses_custom_shifts,
          shiftMinutes: Number(item.shift_minutes) || 0,
          salonMinutes: Number(item.salon_minutes) || 0,
          blockedMinutes: Number(item.blocked_minutes) || 0,
          availableMinutes: Number(item.available_minutes) || 0,
          occupiedMinutes: Number(item.occupied_minutes) || 0,
          freeMinutes: Number(item.free_minutes) || 0,
          occupancyRate: Number(item.occupancy_rate) || 0,
          appointmentCount: Number(item.appointment_count) || 0,
        }))
      );
    } catch (err) {
      console.error('[useOccupancyRateDetailed] Error:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar detalhes de ocupação');
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}
