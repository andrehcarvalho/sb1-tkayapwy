import { createClient } from 'npm:@supabase/supabase-js@2.39.3'

const TRIAL_DAYS = 7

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

interface NotifyAppointmentRequest {
  appointmentId: string
  userId: string
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Parse request body
    const { appointmentId, userId }: NotifyAppointmentRequest = await req.json()

    if (!appointmentId || !userId) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Missing appointmentId or userId' 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Not authenticated' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    const token = authHeader.replace('Bearer ', '')
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token)
    if (userError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid user' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    const { data: profile, error: profError } = await supabaseAdmin
      .from('profiles')
      .select('created_at')
      .eq('id', user.id)
      .single()
    if (profError || !profile) {
      return new Response(
        JSON.stringify({ success: false, error: 'Profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    const { isExpired } = getTrialInfo(user.created_at)

    const { data: subs, error: subErr } = await supabaseAdmin
      .from('stripe_subscriptions')
      .select('status')
      .eq('customer_id', user.id)
      .eq('status', 'active')
      .single()

    const hasActiveSubscription = !!(subs && subs.status === 'active')
    if (isExpired && !hasActiveSubscription) {
      return new Response(
        JSON.stringify({ success: false, error: 'Trial period expired' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Fetch appointment details
    const { data: appointment, error: appointmentError } = await supabase
      .from('appointments')
      .select(`
        id,
        client_name,
        date,
        start_time,
        end_time,
        category,
        service_revenue_price,
        services:service_id (
          name,
          duration_minutes,
          price,
          preco_variavel
        ),
        appointment_services(
          service_name,
          category,
          unit_price,
          duration_minutes
        )
      `)
      .eq('id', appointmentId)
      .single()

    if (appointmentError || !appointment) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Appointment not found' 
        }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Fetch salon owner details
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('business_name, email')
      .eq('id', userId)
      .single()

    if (profileError || !profile || !profile.email) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Salon owner email not found' 
        }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get Resend API key from environment
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    const appBaseUrl = Deno.env.get('PUBLIC_APP_BASE_URL') || 'http://localhost:5174'

    if (!resendApiKey) {
      console.warn('⚠️ RESEND_API_KEY not configured. Email notification will not be sent.')
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Email service not configured' 
        }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Format appointment data for email
    const formatDate = (dateString: string): string => {
      const date = new Date(dateString + 'T00:00:00')
      return date.toLocaleDateString('pt-BR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    }

    const formatTime = (timeString: string): string => {
      return timeString.slice(0, 5)
    }

    const createServicesSummary = (): string => {
      // Use appointment_services if available, fallback to legacy fields
      if (appointment.appointment_services && appointment.appointment_services.length > 0) {
        const servicesList = appointment.appointment_services.map(service => {
          const duration = service.duration_minutes < 60 
            ? `${service.duration_minutes}min`
            : `${Math.floor(service.duration_minutes / 60)}h${service.duration_minutes % 60 > 0 ? ` ${service.duration_minutes % 60}min` : ''}`
          
          const price = service.unit_price > 0
            ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(service.unit_price)
            : 'A confirmar'
          
          return `${service.service_name} (${duration} - ${price})`
        }).join(', ')
        
        const totalDuration = appointment.appointment_services.reduce((sum, service) => sum + service.duration_minutes, 0)
        const totalDurationFormatted = totalDuration < 60 
          ? `${totalDuration}min`
          : `${Math.floor(totalDuration / 60)}h${totalDuration % 60 > 0 ? ` ${totalDuration % 60}min` : ''}`
        
        return `${servicesList} | Duração total: ${totalDurationFormatted}`
      } else if (appointment.services?.name) {
        // Fallback to legacy single service
        const duration = appointment.services.duration_minutes < 60 
          ? `${appointment.services.duration_minutes}min`
          : `${Math.floor(appointment.services.duration_minutes / 60)}h${appointment.services.duration_minutes % 60 > 0 ? ` ${appointment.services.duration_minutes % 60}min` : ''}`
        
        const price = appointment.services.preco_variavel 
          ? 'A confirmar'
          : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(appointment.services.price)
        
        return `${appointment.services.name} (${duration} - ${price})`
      }
      return appointment.category
    }

    // Prepare email content
    const approveUrl = `${appBaseUrl}/#/agenda?view=pending&approve=${appointmentId}`
    const rejectUrl = `${appBaseUrl}/#/agenda?view=pending&reject=${appointmentId}`

    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Novo Agendamento - ${profile.business_name}</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #9333ea, #ec4899); color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: white; padding: 30px 20px; border: 1px solid #e5e7eb; }
            .footer { background: #f9fafb; padding: 20px; text-align: center; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; border-top: none; }
            .appointment-details { background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0; }
            .detail-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
            .detail-label { font-weight: bold; color: #374151; }
            .detail-value { color: #6b7280; }
            .actions { margin: 30px 0; text-align: center; }
            .btn { display: inline-block; padding: 12px 24px; margin: 0 10px; text-decoration: none; border-radius: 6px; font-weight: bold; }
            .btn-approve { background: #10b981; color: white; }
            .btn-reject { background: #ef4444; color: white; }
            .btn:hover { opacity: 0.9; }
            .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 6px; margin: 20px 0; }
            .warning-icon { color: #f59e0b; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✂️ Novo Agendamento</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.9;">Aguardando sua aprovação</p>
            </div>
            
            <div class="content">
              <h2 style="color: #9333ea; margin-top: 0;">Olá, ${profile.business_name}!</h2>
              
              <p>Você recebeu um novo agendamento através do sistema online que precisa da sua aprovação:</p>
              
              <div class="appointment-details">
                <h3 style="margin-top: 0; color: #374151;">📋 Detalhes do Agendamento</h3>
                
                <div class="detail-row">
                  <span class="detail-label">👤 Cliente:</span>
                  <span class="detail-value">${appointment.client_name}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">📅 Data:</span>
                  <span class="detail-value">${formatDate(appointment.date)}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">🕐 Horário:</span>
                  <span class="detail-value">${formatTime(appointment.start_time)} - ${formatTime(appointment.end_time)}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">✂️ Serviços:</span>
                  <span class="detail-value">${createServicesSummary()}</span>
                </div>
              </div>
              
              <div class="warning">
                <p><span class="warning-icon">⚠️</span> <strong>Ação Necessária:</strong> Este agendamento precisa ser aprovado ou recusado por você.</p>
              </div>
              
              <div class="actions">
                <a href="${approveUrl}" class="btn btn-approve">✅ Aprovar Agendamento</a>
                <a href="${rejectUrl}" class="btn btn-reject">❌ Recusar Agendamento</a>
              </div>
              
              <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                💡 <strong>Dica:</strong> Você também pode gerenciar este agendamento diretamente na sua agenda do sistema.
              </p>
            </div>
            
            <div class="footer">
              <p style="margin: 0; color: #6b7280; font-size: 12px;">
                Este e-mail foi enviado automaticamente pelo sistema Kllino.<br>
                Para alterar suas preferências de notificação, acesse as configurações do sistema.
              </p>
            </div>
          </div>
        </body>
      </html>
    `

    // Send email using Resend API
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'Kllino <noreply@kllino.com>',
        to: [profile.email],
        subject: `🔔 Kllino: Novo agendamento aguardando aprovação - ${profile.business_name}`,
        html: emailHtml
      })
    })

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text()
      console.error('❌ Erro na API do Resend:', emailResponse.status, errorData)
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Failed to send email notification' 
        }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const result = await emailResponse.json()
    console.log('✅ E-mail de notificação enviado com sucesso:', result.id)

    return new Response(
      JSON.stringify({ 
        success: true, 
        emailId: result.id 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: any) {
    console.error('❌ Erro no Edge Function:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || 'Internal server error' 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})