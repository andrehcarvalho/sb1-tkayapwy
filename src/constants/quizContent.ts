export const BUSINESS_TYPES = [
  { id: 'salon', label: 'Salão de Beleza', icon: 'Scissors' },
  { id: 'clinic', label: 'Clínica Estética', icon: 'Sparkles' },
  { id: 'spa', label: 'Spa', icon: 'Waves' },
  { id: 'barbershop', label: 'Barbearia', icon: 'Scissors' },
  { id: 'nails', label: 'Esmalteria', icon: 'Hand' },
  { id: 'other', label: 'Outro', icon: 'Store' },
];

export const TEAM_SIZES = [
  { id: 'solo', label: 'Só eu (Autônoma/o)' },
  { id: '2-5', label: '2 a 5 profissionais' },
  { id: '6-10', label: '6 a 10 profissionais' },
  { id: '11-20', label: '11 a 20 profissionais' },
  { id: '20+', label: 'Mais de 20 profissionais' },
];

export const YES_NO_QUESTIONS = [
  {
    step: 3,
    question: 'Você perde tempo anotando agendamentos em papel ou caderno?',
    subtitle: 'Seja honesta, ainda usa aquele caderninho?',
  },
  {
    step: 4,
    question: 'Clientes esquecem os horários marcados e você perde dinheiro?',
    subtitle: 'Quantas vezes já ficou esperando quem não apareceu?',
  },
  {
    step: 5,
    question: 'Você tem dificuldade em controlar o estoque de produtos?',
    subtitle: 'Nunca sabe quando vai acabar aquele produto que mais vende?',
  },
  {
    step: 6,
    question: 'Tem problemas para calcular as comissões da equipe?',
    subtitle: 'Passa horas fazendo conta no fim do mês?',
  },
  {
    step: 7,
    question: 'Não sabe quanto realmente lucra no seu negócio?',
    subtitle: 'Confunde faturamento com lucro?',
  },
  {
    step: 8,
    question: 'Perde clientes porque demora para responder no WhatsApp?',
    subtitle: 'Elas marcam com a concorrente enquanto você está ocupada?',
  },
  {
    step: 9,
    question: 'Você tem dificuldade para saber a lucratividade de cada serviço?',
    subtitle: 'Não sabe exatamente quanto lucra em cada procedimento?',
  },
  {
    step: 10,
    question: 'Você tem dificuldade para identificar qual serviço está te fazendo perder dinheiro?',
    subtitle: 'Não tem clareza se algum serviço está dando prejuízo?',
  },
];

export const RESULT_CONFIGS = {
  critical: {
    type: 'critical' as const,
    title: 'ALERTA: Seu negócio está em RISCO!',
    emoji: '🚨',
    color: 'from-red-400 to-pink-500',
    description: 'Identificamos PROBLEMAS SÉRIOS que estão fazendo você PERDER DINHEIRO todos os dias. Mas não se preocupe, a solução está mais perto do que você imagina!',
    message: 'A boa notícia? Você está a apenas UM CLIQUE de transformar completamente sua gestão e multiplicar seus lucros!',
  },
  warning: {
    type: 'warning' as const,
    title: 'ATENÇÃO: Você está deixando dinheiro na mesa!',
    emoji: '⚠️',
    color: 'from-yellow-400 to-orange-500',
    description: 'Seu negócio tem potencial, mas está LONGE de alcançar o máximo. Pequenos problemas estão custando BEM MAIS do que você imagina.',
    message: 'Imagine quanto você poderia faturar se resolvesse essas questões AGORA!',
  },
  good: {
    type: 'good' as const,
    title: 'PARABÉNS! Você está no caminho certo!',
    emoji: '✨',
    color: 'from-green-400 to-emerald-500',
    description: 'Você já tem uma boa gestão, mas ainda há oportunidades de CRESCER AINDA MAIS e automatizar processos que tomam seu tempo.',
    message: 'Descubra como levar seu negócio ao PRÓXIMO NÍVEL com as ferramentas certas!',
  },
};

export const VIDEO_CONFIG = {
  title: 'Veja como o Kllino pode transformar seu negócio em 3 minutos',
  videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  ctaText: 'Quero conhecer o Kllino!',
};

export const OBJECTIONS = {
  title: 'Por que milhares de profissionais já escolheram o Kllino?',
  items: [
    {
      icon: 'Clock',
      text: 'Economize 10+ horas por semana em tarefas administrativas',
    },
    {
      icon: 'DollarSign',
      text: 'Aumente seu faturamento em até 40% com melhor gestão',
    },
    {
      icon: 'Users',
      text: 'Reduza faltas em até 80% com lembretes automáticos',
    },
    {
      icon: 'TrendingUp',
      text: 'Tenha controle total de comissões, estoque e lucros',
    },
    {
      icon: 'Smartphone',
      text: '100% mobile - gerencie de qualquer lugar',
    },
    {
      icon: 'Heart',
      text: 'Suporte dedicado em português quando você precisar',
    },
  ],
};

export const FINAL_OFFER = {
  title: 'Comece HOJE e transforme seu negócio!',
  subtitle: 'Tudo o que você precisa em um só lugar:',
  features: [
    {
      icon: 'Calendar',
      title: 'Agenda Inteligente',
      description: 'Online 24/7 para seus clientes',
    },
    {
      icon: 'Bell',
      title: 'Lembretes Automáticos',
      description: 'WhatsApp, SMS e notificações',
    },
    {
      icon: 'Package',
      title: 'Controle de Estoque',
      description: 'Nunca mais fique sem produto',
    },
    {
      icon: 'Calculator',
      title: 'Gestão Financeira',
      description: 'Comissões, lucros e despesas',
    },
    {
      icon: 'BarChart',
      title: 'Relatórios Detalhados',
      description: 'Decisões baseadas em dados',
    },
    {
      icon: 'Users',
      title: 'Gestão de Equipe',
      description: 'Controle de horários e performance',
    },
  ],
  moreFeatures: [
    'Portal exclusivo para sua equipe',
    'Aniversários de clientes automáticos',
    'Controle de mensalistas e pacotes',
    'Agendamento online personalizado',
    'Backup automático na nuvem',
    'Atualizações constantes sem custo',
  ],
  testimonials: [
    {
      name: 'Marina Silva',
      business: 'Salão Elegance',
      image: 'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=400',
      text: 'Meu faturamento aumentou 45% em 3 meses! O Kllino mudou meu negócio completamente.',
      rating: 5,
    },
    {
      name: 'Carla Mendes',
      business: 'Spa Zen',
      image: 'https://images.pexels.com/photos/1181686/pexels-photo-1181686.jpeg?auto=compress&cs=tinysrgb&w=400',
      text: 'Economizo 15 horas por semana. Agora tenho tempo para focar no que importa: meus clientes!',
      rating: 5,
    },
    {
      name: 'Juliana Costa',
      business: 'Clínica Bella',
      image: 'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=400',
      text: 'As faltas diminuíram 80%. Os lembretes automáticos são INCRÍVEIS!',
      rating: 5,
    },
    {
      name: 'Patricia Alves',
      business: 'Esmalteria Glamour',
      image: 'https://images.pexels.com/photos/1181690/pexels-photo-1181690.jpeg?auto=compress&cs=tinysrgb&w=400',
      text: 'Finalmente sei quanto lucro de verdade. Nunca mais vou trabalhar no escuro!',
      rating: 5,
    },
  ],
  ctaText: 'Começar Agora - 7 Dias Grátis',
  guarantee: '✓ 7 dias grátis • ✓ Sem cartão de crédito • ✓ Cancele quando quiser',
};

export const TOTAL_STEPS = 14;

export function calculateResultType(yesCount: number): 'critical' | 'warning' | 'good' {
  if (yesCount >= 7) return 'critical';
  if (yesCount >= 4) return 'warning';
  return 'good';
}

export function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  const width = window.innerWidth;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function getUTMParams(): {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
} {
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get('utm_source') || undefined,
    utm_medium: params.get('utm_medium') || undefined,
    utm_campaign: params.get('utm_campaign') || undefined,
    utm_content: params.get('utm_content') || undefined,
  };
}
