import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle,
  Shield,
  Clock,
  Smartphone,
  Calendar,
  Users,
  BarChart3,
  Package,
  UserCheck,
  Zap,
  TrendingUp,
  HeartHandshake,
  Star
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { APP_NAME } from '../../config/app'
import { PricingCard } from '../../components/Pricing/PricingCard'

export const VSLPage: React.FC = () => {
  const navigate = useNavigate()

  const guidedTrialFeatures = [
    {
      icon: HeartHandshake,
      title: 'Suporte Completo',
      description: 'Nossa equipe te acompanha durante todo o período de teste.'
    },
    {
      icon: CheckCircle,
      title: 'Passo a Passo Facilitado',
      description: 'Onboarding guiado que te ensina a usar cada funcionalidade.'
    },
    {
      icon: Shield,
      title: 'Sem Cartão de Crédito',
      description: 'Teste completo por 7 dias sem precisar cadastrar forma de pagamento.'
    },
    {
      icon: Zap,
      title: 'Comece em Minutos',
      description: 'Configure seu salão e faça o primeiro agendamento hoje mesmo.'
    }
  ]

  const systemBenefits = [
    {
      icon: Calendar,
      title: 'Agenda Inteligente',
      description: 'Gerencie todos os agendamentos com facilidade, visualize por dia, semana ou profissional.',
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      icon: Users,
      title: 'Gestão de Clientes',
      description: 'Base completa com histórico de atendimentos, aniversários e valores pendentes.',
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      icon: BarChart3,
      title: 'Relatórios Financeiros',
      description: 'Acompanhe receitas, despesas e lucros com relatórios claros e detalhados.',
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      icon: UserCheck,
      title: 'Controle de Equipe',
      description: 'Gerencie profissionais, comissões e horários individuais de cada colaborador.',
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    },
    {
      icon: Package,
      title: 'Estoque Inteligente',
      description: 'Controle produtos, compras e baixa automática no estoque com sistema FIFO.',
      color: 'text-pink-600',
      bgColor: 'bg-pink-50'
    },
    {
      icon: Smartphone,
      title: 'Agendamento Online',
      description: 'Seus clientes podem agendar 24/7 através do link público do seu salão.',
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50'
    }
  ]

  const pricingFeatures = [
    'Agendamentos ilimitados',
    'Gestão completa de clientes',
    'Controle de estoque com FIFO',
    'Relatórios financeiros detalhados',
    'Agendamento online 24/7',
    'Gestão de equipe e comissões',
    'Portal exclusivo para profissionais',
    'Suporte completo incluído',
    'Atualizações automáticas',
    'Backup na nuvem'
  ]

  // Placeholder testimonials - will be replaced with real ones
  const testimonials = [
    {
      name: '[Nome do Cliente]',
      business: '[Nome do Salão]',
      text: '[Depoimento do cliente sobre como o Kllino transformou a gestão do salão dele. Este é um placeholder que será substituído por depoimentos reais.]',
      rating: 5
    },
    {
      name: '[Nome do Cliente]',
      business: '[Nome do Salão]',
      text: '[Depoimento do cliente sobre como aumentou a produtividade e lucros. Este é um placeholder que será substituído por depoimentos reais.]',
      rating: 5
    },
    {
      name: '[Nome do Cliente]',
      business: '[Nome do Salão]',
      text: '[Depoimento do cliente sobre a facilidade de uso e suporte. Este é um placeholder que será substituído por depoimentos reais.]',
      rating: 5
    }
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-purple-50 via-blue-50 to-blue-50 py-12 px-4">
        <div className="max-w-5xl mx-auto text-center">
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <div className="bg-white p-3 rounded-full shadow-md">
              <img
                src="/icons/Kllino_logo_oficial.png"
                alt="Kllino Logo"
                className="h-12 w-12"
              />
            </div>
          </div>

          {/* Headline */}
          <h1 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4 leading-tight">
            Descubra Como Transformar Seu Salão em um
            <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent"> Negócio Lucrativo e Organizado</span>
          </h1>

          <p className="text-lg md:text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Assista ao vídeo completo e veja como profissionais de beleza estão economizando tempo,
            aumentando lucros e simplificando a gestão dos seus salões
          </p>
        </div>
      </section>

      {/* Video Section */}
      <section className="py-12 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8">
            {/* Video intro text */}
            <div className="text-center mb-6">
              <p className="text-lg font-semibold text-gray-900 mb-2">
                Assista ao vídeo completo (aproximadamente 10 minutos)
              </p>
              <p className="text-sm text-gray-600">
                Descubra como o {APP_NAME} pode revolucionar a gestão do seu salão
              </p>
            </div>

            {/* Video Container - VTURB code goes here */}
            <div className="relative w-full bg-gray-100 rounded-lg overflow-hidden" style={{ paddingBottom: '56.25%' }}>
              {/* Aspect ratio 16:9 container */}
              <div className="absolute inset-0 flex items-center justify-center">
                {/* PLACEHOLDER - Replace this entire div with VTURB embed code */}
                <div className="text-center p-8">
                  <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg p-6 inline-block">
                    <p className="text-lg font-semibold mb-2">📹 Vídeo VSL</p>
                    <p className="text-sm opacity-90">Inserir código VTURB aqui</p>
                  </div>
                </div>
                {/*
                  ============================================
                  INSTRUÇÕES: INSERIR CÓDIGO VTURB AQUI
                  ============================================

                  Substitua todo o conteúdo dentro desta div
                  (incluindo o div com "PLACEHOLDER") pelo
                  código embed fornecido pelo VTURB.

                  O container pai já está configurado com:
                  - Aspect ratio 16:9 responsivo
                  - Largura 100%
                  - Position absolute para o player

                  ============================================
                */}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Oferta Especial de Lançamento
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Garanta agora o Plano Premium por apenas R$ 49,90 por mês. Economize mais de 50% do valor regular!
            </p>
          </div>

          <div className="max-w-xl mx-auto">
            <PricingCard
              originalPrice="97,00"
              promotionalPrice="49,90"
              period="mês"
              features={pricingFeatures}
              badgeText="Oferta de Lançamento"
              ctaText="Começar Teste Grátis Agora"
              onCtaClick={() => navigate('/signup')}
            />
          </div>
        </div>
      </section>

      {/* Guided Trial Explanation */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Teste de 7 Dias com Acompanhamento Passo a Passo
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Assim como nossa ferramenta, o teste foi feito pra facilitar sua vida, não te trazer mais trabalho
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {guidedTrialFeatures.map((feature, index) => (
              <div
                key={index}
                className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-xl p-6 border border-purple-100 hover:shadow-lg transition-shadow"
              >
                <div className="bg-white p-3 rounded-lg w-fit mb-4 shadow-sm">
                  <feature.icon className="h-8 w-8 text-purple-600" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl p-8 text-center text-white">
            <p className="text-lg md:text-xl font-medium max-w-3xl mx-auto">
              Durante o teste, você vai seguir um checklist completo que te ensina cada funcionalidade
              do sistema. É como ter um consultor ao seu lado, garantindo que você aproveite ao máximo o {APP_NAME}.
            </p>
          </div>
        </div>
      </section>

      {/* System Benefits */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Tudo Que Você Precisa Para Gerenciar Seu Salão
            </h2>
            <p className="text-xl text-gray-600">
              Ferramentas profissionais que realmente facilitam sua vida
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {systemBenefits.map((benefit, index) => (
              <div
                key={index}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
              >
                <div className={`${benefit.bgColor} p-3 rounded-lg w-fit mb-4`}>
                  <benefit.icon className={`h-7 w-7 ${benefit.color}`} />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">{benefit.title}</h3>
                <p className="text-gray-600 leading-relaxed">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section - PLACEHOLDER */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              O Que Nossos Clientes Dizem
            </h2>
            <p className="text-xl text-gray-600">
              Profissionais que já transformaram seus salões com o {APP_NAME}
            </p>
          </div>

          {/*
            ============================================
            INSTRUÇÕES: DEPOIMENTOS PLACEHOLDER
            ============================================

            Os cards abaixo são placeholders. Para adicionar
            depoimentos reais, edite o array 'testimonials'
            no início deste componente, substituindo:

            - name: Nome real do cliente
            - business: Nome real do salão/negócio
            - text: Depoimento completo do cliente
            - rating: Manter em 5 ou ajustar conforme necessário

            ============================================
          */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <div
                key={index}
                className="bg-white rounded-xl shadow-md border border-gray-200 p-6"
              >
                <div className="flex items-center mb-4">
                  {Array.from({ length: testimonial.rating }).map((_, i) => (
                    <Star key={i} className="h-5 w-5 text-yellow-400 fill-current" />
                  ))}
                </div>

                <blockquote className="text-gray-700 mb-6 italic leading-relaxed">
                  "{testimonial.text}"
                </blockquote>

                <div className="border-t border-gray-200 pt-4">
                  <div className="font-bold text-gray-900">{testimonial.name}</div>
                  <div className="text-sm text-gray-600">{testimonial.business}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-16 px-4 bg-gradient-to-r from-blue-600 to-green-600">
        <div className="max-w-4xl mx-auto text-center text-white">
          <h2 className="text-3xl md:text-4xl font-bold mb-8">
            Transforme Seu Salão Hoje Mesmo
          </h2>
          <p className="text-xl text-blue-100 mb-12 max-w-2xl mx-auto">
            Comece agora com 7 dias de teste grátis e veja como é fácil gerenciar seu negócio com eficiência
          </p>

          <div className="flex flex-wrap justify-center items-center gap-8 text-blue-100 mb-12">
            <div className="flex items-center space-x-2">
              <Shield className="h-6 w-6" />
              <span className="font-medium">Dados 100% Seguros</span>
            </div>
            <div className="flex items-center space-x-2">
              <Clock className="h-6 w-6" />
              <span className="font-medium">Suporte Completo</span>
            </div>
            <div className="flex items-center space-x-2">
              <Smartphone className="h-6 w-6" />
              <span className="font-medium">Acesso Mobile</span>
            </div>
          </div>

          <Button
            onClick={() => navigate('/signup')}
            size="lg"
            className="bg-white text-blue-600 hover:bg-gray-100 font-bold py-6 px-12 rounded-xl shadow-2xl transform transition hover:scale-105 text-xl"
          >
            <div className="flex items-center space-x-3">
              <span>Começar Teste Grátis Agora</span>
              <ArrowRight className="h-6 w-6" />
            </div>
          </Button>

          <p className="mt-6 text-blue-100 text-sm">
            ✓ Sem cartão de crédito • ✓ Teste guiado • ✓ Cancele quando quiser
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-8 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <img
              src="/icons/Kllino_logo_oficial.png"
              alt="Kllino Logo"
              className="h-6 w-6"
            />
            <span className="text-xl font-bold text-white">{APP_NAME}</span>
          </div>

          <p className="text-sm mb-4">
            Sistema completo de gestão para salões de beleza e profissionais da beleza
          </p>

          <div className="flex justify-center space-x-6 text-sm">
            <a href="#" className="hover:text-white transition-colors">
              Termos de Uso
            </a>
            <a href="#" className="hover:text-white transition-colors">
              Política de Privacidade
            </a>
            <a href="#" className="hover:text-white transition-colors">
              Contato
            </a>
          </div>

          <p className="text-xs mt-6">
            © 2025 {APP_NAME}. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  )
}
