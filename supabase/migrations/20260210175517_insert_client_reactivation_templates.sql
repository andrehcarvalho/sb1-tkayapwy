/*
  # Insert default client reactivation templates
  
  1. Templates Added
    - 5 pre-written message templates for client reactivation
    - Each template has placeholders: [NOME], [SERVICO], [DATA], [DIAS]
  
  2. Template Types
    - Template 1: Friendly and nostalgic tone
    - Template 2: Incentive-based approach
    - Template 3: News and novelty approach
    - Template 4: Caring and concerned tone
    - Template 5: VIP and exclusive treatment
  
  3. Security
    - Templates are system-wide (is_system = true)
    - Available to all users for their reactivation campaigns
    - No user_id assigned (global templates)
*/

INSERT INTO smart_actions_templates (
  user_id,
  action_type,
  template_name,
  message_template,
  is_system,
  usage_count,
  success_rate
) VALUES
  (
    NULL,
    'client_reactivation',
    'Amigável e Nostálgica',
    'Olá [NOME]! Sentimos sua falta por aqui. Da última vez você fez [SERVICO] em [DATA]. Que tal agendar novamente?',
    true,
    0,
    0
  ),
  (
    NULL,
    'client_reactivation',
    'Incentivo Especial',
    'Oi [NOME]! Faz tempo que não nos vemos. Preparamos um carinho especial para você voltar.',
    true,
    0,
    0
  ),
  (
    NULL,
    'client_reactivation',
    'Novidades',
    '[NOME], temos novidades que você vai adorar! Vamos marcar um horário?',
    true,
    0,
    0
  ),
  (
    NULL,
    'client_reactivation',
    'Cuidado e Atenção',
    'Olá [NOME]! Notamos que faz [DIAS] dias desde seu último atendimento. Está tudo bem? Estamos aqui quando precisar.',
    true,
    0,
    0
  ),
  (
    NULL,
    'client_reactivation',
    'VIP Exclusivo',
    '[NOME], você é especial para nós! Que tal voltar e conhecer nossos novos serviços?',
    true,
    0,
    0
  )
ON CONFLICT DO NOTHING;