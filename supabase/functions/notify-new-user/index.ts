import { createClient } from 'npm:@supabase/supabase-js@2.39.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface NotifyNewUserRequest {
  userId: string
  email: string
  businessName?: string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { userId, email, businessName }: NotifyNewUserRequest = await req.json()

    if (!userId || !email) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Missing userId or email'
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    const adminEmail = Deno.env.get('ADMIN_NOTIFICATION_EMAIL') || 'admin@kllino.com'
    const telegramBotToken = Deno.env.get('TELEGRAM_BOT_TOKEN')
    const telegramChatId = Deno.env.get('TELEGRAM_ADMIN_CHAT_ID')

    let emailSent = false
    let telegramSent = false

    const formatDate = (date: Date): string => {
      return date.toLocaleString('pt-BR', {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: 'America/Sao_Paulo'
      })
    }

    if (telegramBotToken && telegramChatId) {
      try {
        const telegramMessage = `
🎉 *NOVO CADASTRO NO KLLINO\\!*

📧 *Email:* ${email.replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&')}
${businessName ? `🏢 *Nome do Negócio:* ${businessName.replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&')}` : ''}
🆔 *User ID:* \`${userId}\`
📅 *Data:* ${formatDate(new Date()).replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&')}
⏰ *Status:* Trial Iniciado \\(7 dias\\)

💡 O usuário tem 7 dias de trial para explorar a plataforma\\.
        `.trim()

        const telegramResponse = await fetch(
          `https://api.telegram.org/bot${telegramBotToken}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: telegramChatId,
              text: telegramMessage,
              parse_mode: 'MarkdownV2'
            })
          }
        )

        if (telegramResponse.ok) {
          console.log('✅ Notificação do Telegram enviada com sucesso')
          telegramSent = true
        } else {
          const errorData = await telegramResponse.text()
          console.error('❌ Erro ao enviar notificação do Telegram:', telegramResponse.status, errorData)
        }
      } catch (error: any) {
        console.error('❌ Erro ao enviar mensagem do Telegram:', error.message)
      }
    } else {
      console.warn('⚠️ Telegram não configurado. Variáveis TELEGRAM_BOT_TOKEN ou TELEGRAM_ADMIN_CHAT_ID ausentes.')
    }

    if (resendApiKey) {
      try {
        const emailHtml = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Novo Cadastro - Kllino</title>
              <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #9333ea, #ec4899); color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
                .content { background: white; padding: 30px 20px; border: 1px solid #e5e7eb; }
                .footer { background: #f9fafb; padding: 20px; text-align: center; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; border-top: none; }
                .user-details { background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0; }
                .detail-row { display: flex; justify-content; space-between; margin-bottom: 10px; }
                .detail-label { font-weight: bold; color: #374151; }
                .detail-value { color: #6b7280; word-break: break-all; }
                .badge { display: inline-block; padding: 4px 12px; background: #10b981; color: white; border-radius: 12px; font-size: 12px; font-weight: bold; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>🎉 Novo Cadastro no Kllino!</h1>
                  <p style="margin: 10px 0 0 0; opacity: 0.9;">Um novo usuário se cadastrou na plataforma</p>
                </div>

                <div class="content">
                  <h2 style="color: #9333ea; margin-top: 0;">Detalhes do Novo Usuário</h2>

                  <div class="user-details">
                    <div class="detail-row">
                      <span class="detail-label">📧 Email:</span>
                      <span class="detail-value">${email}</span>
                    </div>

                    ${businessName ? `
                    <div class="detail-row">
                      <span class="detail-label">🏢 Nome do Negócio:</span>
                      <span class="detail-value">${businessName}</span>
                    </div>
                    ` : ''}

                    <div class="detail-row">
                      <span class="detail-label">🆔 User ID:</span>
                      <span class="detail-value">${userId}</span>
                    </div>

                    <div class="detail-row">
                      <span class="detail-label">📅 Data do Cadastro:</span>
                      <span class="detail-value">${formatDate(new Date())}</span>
                    </div>

                    <div class="detail-row">
                      <span class="detail-label">⏰ Status:</span>
                      <span class="detail-value"><span class="badge">Trial Iniciado (7 dias)</span></span>
                    </div>
                  </div>

                  <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                    💡 <strong>Próximos passos:</strong> O usuário tem 7 dias de trial para explorar a plataforma antes de precisar assinar.
                  </p>
                </div>

                <div class="footer">
                  <p style="margin: 0; color: #6b7280; font-size: 12px;">
                    Este e-mail foi enviado automaticamente pelo sistema Kllino.<br>
                    Notificação de administrador.
                  </p>
                </div>
              </div>
            </body>
          </html>
        `

        const emailResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'Kllino Sistema <noreply@kllino.com>',
            to: [adminEmail],
            subject: `🎉 Novo cadastro no Kllino: ${businessName || email}`,
            html: emailHtml
          })
        })

        if (emailResponse.ok) {
          const result = await emailResponse.json()
          console.log('✅ E-mail de notificação enviado com sucesso:', result.id)
          emailSent = true
        } else {
          const errorData = await emailResponse.text()
          console.error('❌ Erro na API do Resend:', emailResponse.status, errorData)
        }
      } catch (error: any) {
        console.error('❌ Erro ao enviar email:', error.message)
      }
    } else {
      console.warn('⚠️ RESEND_API_KEY não configurado. Email não será enviado.')
    }

    if (!emailSent && !telegramSent) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Nenhuma notificação foi enviada. Verifique as configurações.'
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    return new Response(
      JSON.stringify({
        success: true,
        emailSent,
        telegramSent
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
