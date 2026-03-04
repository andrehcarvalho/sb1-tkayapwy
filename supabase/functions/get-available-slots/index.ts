// functions/get-available-slots/index.ts
import { createClient } from 'npm:@supabase/supabase-js@2.39.3';

const TRIAL_DAYS = 7

async function resolveUsernameToUserId(identifier: string, supabaseClient: any): Promise<string | null> {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (uuidRegex.test(identifier)) {
    return identifier;
  }

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id')
    .eq('username', identifier)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data.id;
}

function getTrialInfo(createdAtISO?: string | null) {
  if (!createdAtISO) {
    return { isExpired: true, daysLeft: 0, start: null, end: null }
  }

  const start = new Date(createdAtISO)
  const end = new Date(start)
  end.setDate(end.getDate() + TRIAL_DAYS)

  const now = new Date()
  const isExpired = now >= end

  const msLeft = end.getTime() - now.getTime()
  const daysLeft = isExpired ? 0 : Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)))

  return { isExpired, daysLeft, start, end }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

// ====== CONFIG ======
const DEFAULT_DAYS_AHEAD = 14;  // padrão saudável
const MAX_DAYS_AHEAD = 365;     // trava de segurança
const SLOT_INTERVAL_MIN = 30;  // minutos
const DEFAULT_START_HOUR = 8;  // 08:00
const DEFAULT_END_HOUR = 18;   // 18:00

// ====== Tipos ======
interface TimeSlot {
  time: string;
  available: boolean;
}

interface AppointmentData {
  id: string;
  date: string;           // YYYY-MM-DD
  start_time: string;     // HH:MM
  end_time: string;       // HH:MM
  status: string;
  professional_id: string;
}

interface Professional {
  id: string;
  nome: string;
}

// ====== Helpers ======
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.substring(0,5).split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

/**
 * Converte HH:MM para Date usando a data de referência (UTC).
 * Ex.: timeStringToDate('09:30', '2025-10-01')
 */
function timeStringToDate(timeStr: string, referenceDate: string): Date {
  const hhmm = timeStr.substring(0, 5);
  return new Date(`${referenceDate}T${hhmm}:00.000Z`);
}

/**
 * Interseção em intervalo semiaberto [start, end)
 */
function overlaps(candidateStart: Date, candidateEnd: Date, existingStart: Date, existingEnd: Date): boolean {
  return candidateStart < existingEnd && candidateEnd > existingStart;
}

function generateTimeSlots(
  startMinutes: number,
  endMinutes: number,
  intervalMinutes: number = 30
): string[] {
  const out: string[] = []
  for (let m = startMinutes; m + intervalMinutes <= endMinutes; m += intervalMinutes) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0')
    const mm = String(m % 60).padStart(2, '0')
    out.push(`${hh}:${mm}`)
  }
  return out
}


// ====== Cálculo de disponibilidade ======
function getAvailableTimeSlots(
  appointments: AppointmentData[],
  professionalId: string,
  selectedDate: string,
  serviceDurationMinutes: number,
  dayStartMinutes: number,
  dayEndMinutes: number
): TimeSlot[] {
  const timeSlots = generateTimeSlots(dayStartMinutes, dayEndMinutes, 30)
  const occupiedStatuses = ['pendente', 'finalizado', 'confirmado'];

  const dayApts = appointments.filter(
    apt => apt.professional_id === professionalId &&
           apt.date === selectedDate &&
           occupiedStatuses.includes(apt.status)
  );

  return timeSlots.map(slot => {
    const startMin = timeToMinutes(slot);
    const endMin = startMin + serviceDurationMinutes;
    // ❗ o serviço precisa TERMINAR antes (ou exatamente em) dayEndMinutes
    if (endMin > dayEndMinutes || endMin > 1439) {
      return { time: slot, available: false };
    }

    const candStart = timeStringToDate(slot, selectedDate);
    const candEnd = timeStringToDate(minutesToTime(endMin), selectedDate);

    const conflict = dayApts.some(apt => {
      const exStart = timeStringToDate(apt.start_time, selectedDate);
      const exEnd = timeStringToDate(apt.end_time, selectedDate);
      return overlaps(candStart, candEnd, exStart, exEnd);
    });

    return { time: slot, available: !conflict };
  });
}

function getAvailableTimeSlotsForAnyProfessional(
  appointments: AppointmentData[],
  professionals: Array<{ id: string; nome: string }>,
  selectedDate: string,
  serviceDurationMinutes: number,
  dayStartMinutes: number,
  dayEndMinutes: number
): TimeSlot[] {
  const timeSlots = generateTimeSlots(dayStartMinutes, dayEndMinutes, 30)
  const occupiedStatuses = ['pendente', 'finalizado', 'confirmado'];

  const dayApts = appointments.filter(
    apt => apt.date === selectedDate && occupiedStatuses.includes(apt.status)
  );

  return timeSlots.map(slot => {
    const startMin = timeToMinutes(slot);
    const endMin = startMin + serviceDurationMinutes;
    if (endMin > dayEndMinutes || endMin > 1439) {
      return { time: slot, available: false };
    }

    const candStart = timeStringToDate(slot, selectedDate);
    const candEnd = timeStringToDate(minutesToTime(endMin), selectedDate);

    // Livre se pelo menos um profissional estiver livre nesse slot
    const someoneFree = professionals.some(prof => {
      const profApts = dayApts.filter(a => a.professional_id === prof.id);
      const conflict = profApts.some(apt => {
        const exStart = timeStringToDate(apt.start_time, selectedDate);
        const exEnd = timeStringToDate(apt.end_time, selectedDate);
        return overlaps(candStart, candEnd, exStart, exEnd);
      });
      return !conflict;
    });

    return { time: slot, available: someoneFree };
  });
}

function timeToMinutesFlexible(t: string): number {
  // aceita 'HH:MM' ou 'HH:MM:SS'
  const [hh, mm] = t.split(':').map(Number)
  return (hh || 0) * 60 + (mm || 0)
}

// ====== Maps de horários do salão (batch) ======
type SalonHourRow = {
  weekday: number
  is_open: boolean
  open_time: string | null
  close_time: string | null
}

type SalonExceptionRow = {
  date: string        // YYYY-MM-DD
  is_closed: boolean
  open_time: string | null
  close_time: string | null
}

/**
 * Decide a janela do dia usando dados já carregados (sem novas queries).
 * Regras:
 * - Se houver exceção:
 *   - is_closed = true  -> fechado
 *   - is_closed = false com open/close -> usa esses horários
 *   - is_closed = false sem horários   -> ignora exceção e cai para salon_hours
 * - Caso contrário, usa salon_hours pelo weekday (0=domingo).
 */
function computeDayWindowFromMaps(
  dayISO: string,
  hoursByWeekday: Map<number, SalonHourRow>,
  excByDate: Map<string, SalonExceptionRow>
): { start: number; end: number } | null {
  const exc = excByDate.get(dayISO)
  if (exc) {
    if (exc.is_closed) return null
    if (exc.open_time && exc.close_time) {
      const start = timeToMinutesFlexible(String(exc.open_time))
      const end = timeToMinutesFlexible(String(exc.close_time))
      if (start >= end) return null
      return { start, end }
    }
    // exceção sem horários => ignora e usa o horário padrão do salão
  }

  const weekday = new Date(dayISO + 'T00:00:00Z').getUTCDay()
  const sh = hoursByWeekday.get(weekday)
  if (!sh || !sh.is_open) return null

  const start = timeToMinutesFlexible(String(sh.open_time))
  const end = timeToMinutesFlexible(String(sh.close_time))
  if (start >= end) return null
  return { start, end }
}

// ====== Handler ======
Deno.serve(async (req) => {
   console.log('*** ENTER get-available-slots ***', {
    method: req.method,
    headers: Object.fromEntries(req.headers),
    body: await req.clone().json().catch(() => null)
  })
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required environment variables' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Body
    const body = await req.json().catch(() => ({}));
    const {
      salonId,                                   // required
      professionalId,                            // can be 'any' or null
      date,                                      // YYYY-MM-DD (first day of window)
      serviceDurationMinutes = 30,               // default 30
      daysAhead,                   // novo (opcional) — qtd de dias
      startDate,                   // novo (opcional) — se vier, sobrepõe "date"
    } = body;

    if (!salonId || !date) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required parameters: salonId and date' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Resolve username to user_id if necessary
    const resolvedSalonId = await resolveUsernameToUserId(salonId, supabaseAdmin);
    if (!resolvedSalonId) {
      return new Response(
        JSON.stringify({ success: false, error: 'Salon not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // CRITICAL: Validate trial of SALON OWNER (salonId), not the requesting user
    // Public booking should check if the salon's trial is valid, not the customer's
    const { data: salonProfile, error: salonProfError } = await supabaseAdmin
      .from('profiles')
      .select('created_at')
      .eq('id', resolvedSalonId)
      .single();

    if (salonProfError || !salonProfile) {
      console.error('*** SALON NOT FOUND ***', { salonId, error: salonProfError });
      return new Response(
        JSON.stringify({ success: false, error: 'Salon not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('--- DEBUG TRIAL CHECK ---')
    console.log('Salon ID:', salonId)
    console.log('Salon Profile.created_at:', salonProfile.created_at)

    console.log('*** TRIAL CHECK START ***', { salonId: resolvedSalonId, salonCreatedAt: salonProfile.created_at })

    const { isExpired } = getTrialInfo(salonProfile.created_at);
    console.log('*** TRIAL INFO ***', { isExpired })

    // Get customer_id for the SALON OWNER via stripe_customers table
    const { data: customer } = await supabaseAdmin
      .from('stripe_customers')
      .select('customer_id')
      .eq('user_id', resolvedSalonId)
      .maybeSingle();
    console.log('*** CUSTOMER ***', { customer })

    // Check subscription status using customer_id
    const { data: subs } = await supabaseAdmin
      .from('stripe_subscriptions')
      .select('status')
      .eq('customer_id', customer?.customer_id)
      .eq('status', 'active')
      .maybeSingle();
    console.log('*** SUBS ROW ***', { subs })

    const hasActiveSubscription = !!(subs && subs.status === 'active');
    console.log('*** HAS ACTIVE SUBS? ***', hasActiveSubscription)
    
    if (isExpired && !hasActiveSubscription) {
      return new Response(
        JSON.stringify({ success: false, error: 'Trial period expired' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Cliente service-role
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1.2 Definir janela de datas
    const firstDate = (startDate && typeof startDate === 'string') ? startDate : date; // Use startDate if provided, else date

    let windowDays: number;
    if (daysAhead === -1) {
      // Modo "todos os dias" (limitado por MAX_DAYS_AHEAD)
      windowDays = MAX_DAYS_AHEAD;
    } else if (typeof daysAhead === 'number' && daysAhead > 0) {
      windowDays = clamp(daysAhead, 1, MAX_DAYS_AHEAD);
    } else {
      windowDays = DEFAULT_DAYS_AHEAD;
    }

    const datesToCheck: string[] = Array.from({ length: windowDays }, (_, i) => {
      const d = new Date(`${firstDate}T00:00:00.000Z`); // Use Z for UTC to avoid local timezone issues
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });

    // Busca compromissos da janela toda de uma vez para otimizar
    const { data: allAppointments, error: appointmentsError } = await supabase
      .from('appointments')
      .select('id, date, start_time, end_time, status, professional_id')
      .eq('user_id', resolvedSalonId)
      .in('date', datesToCheck)
      .in('status', ['pendente', 'finalizado', 'confirmado']);

    if (appointmentsError) {
      return new Response(
        JSON.stringify({ success: false, error: `Failed to fetch appointments: ${appointmentsError.message}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Se for "any", buscar profissionais uma vez
    let professionals: Professional[] = [];
    if (professionalId === 'any' || professionalId === null) {
      const { data: profs, error: profError } = await supabase
        .from('staff')
        .select('id, nome')
        .eq('user_id', resolvedSalonId)
        .eq('ativo', true);

      if (profError) {
        return new Response(
          JSON.stringify({ success: false, error: `Failed to fetch professionals: ${profError.message}` }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      professionals = (profs || []) as Professional[];
    }

    // === Carregar horários (7 linhas) e exceções (janela) UMA VEZ ===
    const firstISO = datesToCheck[0]
    const lastISO  = datesToCheck[datesToCheck.length - 1]
    
    // 7 linhas no máx., por usuário
    const { data: hoursRows, error: shErr } = await supabase
      .from('salon_hours')
      .select('weekday, is_open, open_time, close_time')
      .eq('user_id', resolvedSalonId)
    if (shErr) {
      return new Response(
        JSON.stringify({ success:false, error:`Failed to fetch salon_hours: ${shErr.message}` }),
        { status:500, headers:{ ...corsHeaders, 'Content-Type':'application/json' } }
      )
    }
    
    // exceções dentro do intervalo pedido
    const { data: excRows, error: excErr } = await supabase
      .from('salon_exceptions')
      .select('date, is_closed, open_time, close_time')
      .eq('user_id', resolvedSalonId)
      .gte('date', firstISO)
      .lte('date', lastISO)
    if (excErr) {
      return new Response(
        JSON.stringify({ success:false, error:`Failed to fetch salon_exceptions: ${excErr.message}` }),
        { status:500, headers:{ ...corsHeaders, 'Content-Type':'application/json' } }
      )
    }
    
    // Montar Maps em memória
    const hoursByWeekday = new Map<number, SalonHourRow>()
    ;(hoursRows || []).forEach(r => hoursByWeekday.set(r.weekday, r as SalonHourRow))
    
    const excByDate = new Map<string, SalonExceptionRow>()
    ;(excRows || []).forEach(r => excByDate.set(r.date, r as SalonExceptionRow))


    // Calcula slots por dia
  type DayResult = { date: string; availableSlots: TimeSlot[] };
  const days: DayResult[] = [];
    
    for (const dayISO of datesToCheck) {
  // ➕ NOVO: janela do dia (salon_exceptions → salon_hours)
    const window = computeDayWindowFromMaps(dayISO, hoursByWeekday, excByDate)
  if (!window) {
    days.push({ date: dayISO, availableSlots: [] })
    continue
  }
  const { start: dayStartMinutes, end: dayEndMinutes } = window

      // Se a duração do serviço é maior que a janela do dia, não há slots nesse dia
      if (serviceDurationMinutes > (dayEndMinutes - dayStartMinutes)) {
        days.push({ date: dayISO, availableSlots: [] });
        continue;
      }

  const dayApts = (allAppointments || []).filter(a => a.date === dayISO)
  let slots: TimeSlot[] = []
  
  if (professionalId && professionalId !== 'any' && professionalId !== null) {
    // passe a janela aqui ⤵
    slots = getAvailableTimeSlots(
      dayApts,
      professionalId,
      dayISO,
      serviceDurationMinutes,
      dayStartMinutes,
      dayEndMinutes
    )
  } else {
    // 'any' — também com janela ⤵
    slots = getAvailableTimeSlotsForAnyProfessional(
      dayApts,
      professionals,
      dayISO,
      serviceDurationMinutes,
      dayStartMinutes,
      dayEndMinutes
    )
  }

  days.push({ date: dayISO, availableSlots: slots })
}

    // 1.4 Retorno (com retrocompatibilidade e metadados)
    // compat: manter availableSlots do primeiro dia
    const firstDayResult = days.find(d => d.date === datesToCheck[0]) || { date: date, availableSlots: [] };

    // meta para paginação
    const lastDate = datesToCheck[datesToCheck.length - 1];

    return new Response(
      JSON.stringify({
        success: true,
        availableSlots: firstDayResult.availableSlots, // compatível com versões anteriores
        days,                                       // novo: janela de dias
        meta: { 
          daysAheadUsed: windowDays,
          firstDate,
          lastDate,
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});