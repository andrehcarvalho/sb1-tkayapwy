/**
 * Email utilities using Resend API
 */
import { safeNumber, formatCurrency } from './numberUtils'

interface SendNewBookingEmailParams {
  to: string
  salonName: string
  salonCountry: string
  servicesSummary: string
  date: string
  startTime: string
  endTime: string
  clientName: string
  clientPhone: string
  appointmentId: string
}

/**
 * Send email notification for new booking requiring confirmation
 */
export const sendNewBookingEmail = async (params: SendNewBookingEmailParams): Promise<boolean> => {
  const resendApiKey = import.meta.env.VITE_RESEND_API_KEY
  const appUrl = import.meta.env.VITE_APP_URL || 'http://localhost:5174'

  if (!resendApiKey) {
    console.warn('⚠️ VITE_RESEND_API_KEY não configurada. E-mail de notificação não será enviado.')
    return false
  }

  try {
    const approveUrl = `${appUrl}/#/agenda?view=pending&approve=${params.appointmentId}`
    const rejectUrl = `${appUrl}/#/agenda?view=pending&reject=${params.appointmentId}`

    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Novo Agendamento - ${params.salonName}</title>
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
              <h2 style="color: #9333ea; margin-top: 0;">Olá, ${params.salonName}!</h2>
              
              <p>Você recebeu um novo agendamento através do sistema online que precisa da sua aprovação:</p>
              
              <div class="appointment-details">
                <h3 style="margin-top: 0; color: #374151;">📋 Detalhes do Agendamento</h3>
                
                <div class="detail-row">
                  <span class="detail-label">👤 Cliente:</span>
                  <span class="detail-value">${params.clientName}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">📞 Telefone:</span>
                  <span class="detail-value">${params.clientPhone}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">📅 Data:</span>
                  <span class="detail-value">${params.date}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">🕐 Horário:</span>
                  <span class="detail-value">${params.startTime} - ${params.endTime}</span>
                </div>
                
                <div class="detail-row">
                  <span class="detail-label">✂️ Serviços:</span>
                  <span class="detail-value">${params.servicesSummary}</span>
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
                Este e-mail foi enviado automaticamente pelo sistema Klino.<br>
                Para alterar suas preferências de notificação, acesse as configurações do sistema.
              </p>
            </div>
          </div>
        </body>
      </html>
    `

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'Kllino <noreply@kllino.com>',
        to: [params.to],
        subject: `🔔 Kllino: Novo agendamento aguardando aprovação - ${params.salonName}`,
        html: emailHtml
      })
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error('❌ Erro na API do Resend:', response.status, errorData)
      return false
    }

    const result = await response.json()
    console.log('✅ E-mail de notificação enviado com sucesso:', result.id)
    return true

  } catch (error: any) {
    console.error('❌ Erro ao enviar e-mail de notificação:', error)
    return false
  }
}

/**
 * Format date for email display
 */
export const formatDateForEmail = (dateString: string): string => {
  const date = new Date(dateString + 'T00:00:00') // Avoid timezone issues
  return date.toLocaleDateString('pt-BR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

/**
 * Format time for email display
 */
export const formatTimeForEmail = (timeString: string): string => {
  return timeString.slice(0, 5) // Remove seconds: "09:00:00" -> "09:00"
}

/**
 * Create services summary for email
 */
export const createServicesSummary = (services: Array<{ name: string; duration_minutes: number; price: number; preco_variavel: boolean }>, salonCountry: string = 'BR'): string => {
  
  const totalDuration = services.reduce((total, service) => total + safeNumber(service.duration_minutes), 0)
  const hasVariablePrice = services.some(s => s.preco_variavel)
  
  const servicesList = services.map(service => {
    const mins = safeNumber(service.duration_minutes)
    const duration = mins < 60 
      ? `${mins}min`
      : `${Math.floor(mins / 60)}h${mins % 60 > 0 ? ` ${mins % 60}min` : ''}`
    
    const price = service.preco_variavel 
      ? 'A confirmar'
      : formatCurrency(safeNumber(service.price), salonCountry)
    
    return `${service.name} (${duration} - ${price})`
  }).join(', ')
  
  const totalDurationFormatted = totalDuration < 60 
    ? `${totalDuration}min`
    : `${Math.floor(totalDuration / 60)}h${totalDuration % 60 > 0 ? ` ${totalDuration % 60}min` : ''}`
  
  return `${servicesList} | Duração total: ${totalDurationFormatted}`
}