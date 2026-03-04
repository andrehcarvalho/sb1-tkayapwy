import { createClient } from 'npm:@supabase/supabase-js@2.39.3'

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
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface CreatePublicAppointmentRequest {
  salonId: string
  clientName: string
  clientPhone: string
  selectedServices: Array<{
    id: string
    name: string
    duration_minutes: number
    price: number
    preco_variavel: boolean
    category: string
  }>
  selectedProfessionalId: string | null
  selectedProfessionalName: string
  selectedDate: string
  selectedTime: string
  totalDuration: number
  totalPrice: number | null
  salonCountry: string
}

const normalizePhoneNumber = (phone: string, userCountry: string = 'BR'): string => {
  if (!phone) return ''
  let cleaned = phone.replace(/[^\d+]/g, '')
  if (cleaned.startsWith('+')) {
    return cleaned
  }
  if (cleaned.startsWith('00')) {
    return '+' + cleaned.slice(2)
  }
  const dialingCodes: Record<string, string> = {
    'BR': '+55',
    'IE': '+353',
    'US': '+1',
    'GB': '+44',
    'DE': '+49',
    'FR': '+33',
    'ES': '+34',
    'IT': '+39',
    'PT': '+351'
  }
  const dialingCode = dialingCodes[userCountry] || dialingCodes['BR']
  if (userCountry === 'BR') {
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.slice(1)
    }
    if (cleaned.length === 8 || cleaned.length === 9) {
      cleaned = '11' + cleaned
    }
  }
  if (userCountry === 'IE') {
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.slice(1)
    }
  }
  return dialingCode + cleaned
}

const addMinutesToTime = (time: string, minutesToAdd: number): string => {
  if (!time || !time.includes(':')) {
    return '09:00'
  }
  const [hours, mins] = time.split(':').map(Number)
  if (isNaN(hours) || isNaN(mins) || hours < 0 || hours > 23 || mins < 0 || mins > 59) {
    return '09:00'
  }
  const totalMinutes = hours * 60 + mins + minutesToAdd
  const maxMinutesInDay = 23 * 60 + 59
  const finalMinutes = Math.min(Math.max(0, totalMinutes), maxMinutesInDay)
  const finalHours = Math.floor(finalMinutes / 60)
  const finalMins = finalMinutes % 60
  return `${finalHours.toString().padStart(2, '0')}:${finalMins.toString().padStart(2, '0')}`
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing configuration' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const {
      salonId,
      clientName,
      clientPhone,
      selectedServices,
      selectedProfessionalId,
      selectedProfessionalName,
      selectedDate,
      selectedTime,
      totalDuration,
      totalPrice,
      salonCountry
    }: CreatePublicAppointmentRequest = await req.json()

    if (
      !salonId ||
      !clientName ||
      !clientPhone ||
      !selectedServices ||
      selectedServices.length === 0 ||
      !selectedDate ||
      !selectedTime ||
      !totalDuration ||
      !selectedProfessionalName
    ) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // Resolve username to user_id if necessary
    const resolvedSalonId = await resolveUsernameToUserId(salonId, supabaseAdmin);
    if (!resolvedSalonId) {
      return new Response(
        JSON.stringify({ success: false, error: 'Salon not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Checagem de trial do salão
    const { data: salonProfile, error: salonProfError } = await supabaseAdmin
      .from('profiles')
      .select('created_at')
      .eq('id', resolvedSalonId)
      .single()

    if (salonProfError || !salonProfile) {
      console.error('Salon not found or error:', salonProfError)
      return new Response(
        JSON.stringify({ success: false, error: 'Salon not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log('*** TRIAL CHECK START ***', { salonId: resolvedSalonId, salonCreatedAt: salonProfile.created_at })
    const { isExpired } = getTrialInfo(salonProfile.created_at)
    console.log('*** TRIAL INFO ***', { isExpired })

    const { data: customer } = await supabaseAdmin
      .from('stripe_customers')
      .select('customer_id')
      .eq('user_id', resolvedSalonId)
      .maybeSingle()

    const { data: subs } = await supabaseAdmin
      .from('stripe_subscriptions')
      .select('status')
      .eq('customer_id', customer?.customer_id)
      .eq('status', 'active')
      .maybeSingle()

    const hasActiveSubscription = !!(subs && subs.status === 'active')
    if (isExpired && !hasActiveSubscription) {
      return new Response(
        JSON.stringify({ success: false, error: 'Trial period expired' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // prosseguir com lógica de cliente / agendamento etc
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const normalizedPhone = normalizePhoneNumber(clientPhone, salonCountry)

    // Validate that phone has actual digits beyond country code
    if (!normalizedPhone || normalizedPhone.length < 5) {
      return new Response(
        JSON.stringify({ success: false, error: 'Telefone é obrigatório para criar um agendamento' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let clientId: string
    let clientPhoneCountry: string = salonCountry
    let finalClientName: string = clientName

    const { data: existingClient, error: clientSearchError } = await supabase
      .from('clients')
      .select('id, phone_country, name')
      .eq('user_id', resolvedSalonId)
      .eq('phone', normalizedPhone)
      .maybeSingle()

    if (clientSearchError) {
      console.error('Error searching for existing client:', clientSearchError)
      throw new Error('Erro ao verificar cliente existente: ' + clientSearchError.message)
    }

    if (existingClient) {
      clientId = existingClient.id
      clientPhoneCountry = existingClient.phone_country || salonCountry
      finalClientName = existingClient.name
    } else {
      const phoneSuffix = normalizedPhone.replace(/^\+\d{1,4}/, '')
      const { data: fallbackClients, error: fallbackSearchError } = await supabase
        .from('clients')
        .select('id, phone_country, phone, name')
        .eq('user_id', resolvedSalonId)
        .like('phone', `%${phoneSuffix}`)

      if (fallbackSearchError) {
        console.error('Error in fallback client search:', fallbackSearchError)
        throw new Error('Erro ao verificar cliente existente: ' + fallbackSearchError.message)
      }

      if (fallbackClients && fallbackClients.length > 0) {
        if (fallbackClients.length > 1) {
          console.error('Multiple clients found with similar phone numbers:', fallbackClients)
          throw new Error('Múltiplos clientes encontrados com números similares')
        }
        const found = fallbackClients[0]
        clientId = found.id
        clientPhoneCountry = found.phone_country || salonCountry
        finalClientName = found.name
      } else {
        const { data: newClient, error: clientCreateError } = await supabase
          .from('clients')
          .insert({
            user_id: resolvedSalonId,
            name: clientName,
            phone: normalizedPhone,
            phone_country: salonCountry,
            email: ''
          })
          .select('id')
          .single()

        if (clientCreateError) {
          if (clientCreateError.code === '23505') {
            const { data: raceClient, error: raceError } = await supabase
              .from('clients')
              .select('id, phone_country')
              .eq('user_id', resolvedSalonId)
              .eq('phone', normalizedPhone)
              .maybeSingle()
            if (raceError) {
              throw new Error('Erro após conflito: ' + raceError.message)
            }
            if (raceClient) {
              clientId = raceClient.id
              clientPhoneCountry = raceClient.phone_country || salonCountry
              finalClientName = raceClient.name
            } else {
              throw new Error('Erro inesperado: cliente não encontrado')
            }
          } else {
            console.error('Error creating new client:', clientCreateError)
            throw new Error('Erro ao criar cliente: ' + clientCreateError.message)
          }
        } else {
          clientId = newClient.id
        }
      }
    }

    const endTime = addMinutesToTime(selectedTime, totalDuration) + ':00'
    const startTimeWithSeconds = selectedTime + ':00'

    const appointmentCategory = selectedServices.length === 1 ? selectedServices[0].category : 'Múltiplos Serviços'
    const appointmentServiceId = selectedServices.length === 1 ? selectedServices[0].id : null
    const appointmentServiceRevenue = totalPrice

    // All public bookings require confirmation, regardless of professional selection
    const requiresConfirmation = true

    const appointmentData = {
      user_id: resolvedSalonId,
      client_id: clientId,
      client_name: finalClientName,
      date: selectedDate,
      start_time: startTimeWithSeconds,
      end_time: endTime,
      category: appointmentCategory,
      products_used: [],
      cost: 0,
      service_revenue_price: appointmentServiceRevenue,
      discount_value: 0,
      professional_name: selectedProfessionalName,
      professional_id: selectedProfessionalId,
      payment_method: 'A Pagar no Local',
      status: 'pendente',
      requires_confirmation: true,
      service_id: appointmentServiceId,
      stock_updated: false
    }

    console.log('🔍 DEBUG: Appointment data BEFORE insert:', JSON.stringify({
      professional_id: appointmentData.professional_id,
      professional_name: appointmentData.professional_name,
      status: appointmentData.status,
      requires_confirmation: appointmentData.requires_confirmation,
      payment_method: appointmentData.payment_method
    }))

    console.log('📥 Debug BEFORE insert — appointmentData full:', JSON.stringify(appointmentData, null, 2))
    const { data: newAppointment, error: appointmentInsertError } = await supabase
      .from('appointments')
      .insert(appointmentData)
      .select('id, status, requires_confirmation, professional_id, professional_name')
      .single()

    if (appointmentInsertError) {
      console.error('❌ Error inserting appointment:', appointmentInsertError)
      throw new Error('Erro ao confirmar agendamento: ' + appointmentInsertError.message)
    }

    console.log('📤 Debug AFTER insert — newAppointment:', JSON.stringify(newAppointment, null, 2))
    console.log('✅ DEBUG: Appointment created successfully:', JSON.stringify({
      id: newAppointment.id,
      status: newAppointment.status,
      requires_confirmation: newAppointment.requires_confirmation,
      professional_id: newAppointment.professional_id,
      professional_name: newAppointment.professional_name
    }))

    const appointmentServicesData = selectedServices.map((service, index) => ({
      appointment_id: newAppointment.id,
      service_id: service.id,
      service_name: service.name,
      category: service.category,
      unit_price: service.price,
      duration_minutes: service.duration_minutes,
      professional_id: selectedProfessionalId,
      position: index + 1
    }))

    const { error: servicesInsertError } = await supabase
      .from('appointment_services')
      .insert(appointmentServicesData)

    if (servicesInsertError) {
      await supabase.from('appointments').delete().eq('id', newAppointment.id)
      throw new Error('Erro ao registrar serviços: ' + servicesInsertError.message)
    }

    try {
      const notifyResponse = await fetch(`${supabaseUrl}/functions/v1/notify-appointment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseServiceKey}`
        },
        body: JSON.stringify({
          appointmentId: newAppointment.id,
          userId: resolvedSalonId
        })
      })

      if (!notifyResponse.ok) {
        console.error('Failed to send notification email:', await notifyResponse.text())
      }
    } catch (emailError) {
      console.error('Error sending notification email:', emailError)
    }

    return new Response(
      JSON.stringify({ success: true, appointmentId: newAppointment.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    console.error('Error in create-public-appointment:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
