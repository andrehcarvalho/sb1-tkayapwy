import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Scissors,
  Calendar,
  Users,
  BarChart3,
  Clock,
  Smartphone,
  Shield,
  CheckCircle,
  ArrowRight,
  Zap,
  TrendingUp,
  UserCheck,
  Package,
  DollarSign,
  Target,
  Eye,
  Lightbulb,
  Settings,
  ShieldCheck,
  Heart,
  Sprout,
  LayoutDashboard
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { APP_NAME } from '../../config/app'
import { WhatsAppButton } from '../../components/WhatsAppButton'
import { WHATSAPP_NUMBER, WHATSAPP_MESSAGE } from '../../config/app'
import { PricingCard } from '../../components/Pricing/PricingCard'
import { DynamicBusinessWord } from '../../components/Hero/DynamicBusinessWord'
import { Carousel } from '../../components/ui/Carousel'
import { PrincipleCard } from '../../components/Common/PrincipleCard'
import { Footer } from '../../components/Layout/Footer'
import { useMarketingAssets } from '../../hooks/useMarketingAssets'
import { useAuth } from '../../contexts/AuthContext'

export const Benefits: React.FC = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { assets, getAssetByKey } = useMarketingAssets()

  const getImageUrl = (assetKey: string, fallbackUrl: string): string => {
    const asset = getAssetByKey(assetKey)
    return asset?.image_url || fallbackUrl
  }

  const features = [
    {
      icon: Calendar,
      title: 'Agenda Inteligente',
      description: 'Gerencie agendamentos com facilidade. Visualização por dia, semana e profissional.',
      color: 'bg-blue-500',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600',
      assetKey: 'feature_agenda',
      fallbackImage: '/agenda_inteligente.png'
    },
    {
      icon: Users,
      title: 'Gestão de Clientes',
      description: 'Base completa de clientes com histórico de atendimentos e valores pendentes.',
      color: 'bg-green-500',
      bgColor: 'bg-green-50',
      textColor: 'text-green-600',
      assetKey: 'feature_clientes',
      fallbackImage: '/gestao_de_clientes.png'
    },
    {
      icon: BarChart3,
      title: 'Relatórios Financeiros',
      description: 'Acompanhe receitas, despesas e lucros com relatórios detalhados.',
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-600',
      assetKey: 'feature_financeiro',
      fallbackImage: '/relatorio_financeiro.png'
    },
    {
      icon: UserCheck,
      title: 'Controle de Equipe',
      description: 'Gerencie profissionais, comissões e agenda individual de cada um.',
      color: 'bg-orange-500',
      bgColor: 'bg-orange-50',
      textColor: 'text-orange-600',
      assetKey: 'feature_equipe',
      fallbackImage: '/controle_de_equipe.png'
    },
    {
      icon: Package,
      title: 'Estoque Inteligente',
      description: 'Controle produtos, compras e baixa automática no estoque.',
      color: 'bg-pink-500',
      bgColor: 'bg-pink-50',
      textColor: 'text-pink-600',
      assetKey: 'feature_estoque',
      fallbackImage: '/estoque_inteligente.png'
    },
    {
      icon: Smartphone,
      title: 'Agendamento Online',
      description: 'Seus clientes podem agendar 24/7 através do link público.',
      color: 'bg-indigo-500',
      bgColor: 'bg-indigo-50',
      textColor: 'text-indigo-600',
      assetKey: 'feature_agendamento',
      fallbackImage: '/agendamento_online.png'
    }
  ]

  const benefits = [
    {
      icon: Zap,
      title: 'Aumente sua Produtividade',
      description: 'Automatize tarefas repetitivas e foque no que realmente importa: seus clientes.'
    },
    {
      icon: TrendingUp,
      title: 'Maximize seus Lucros',
      description: 'Controle financeiro completo para identificar oportunidades de crescimento.'
    },
    {
      icon: Clock,
      title: 'Economize Tempo',
      description: 'Reduza o tempo gasto em tarefas administrativas em até 70%.'
    },
    {
      icon: Shield,
      title: 'Dados Seguros',
      description: 'Seus dados ficam protegidos na nuvem com backup automático.'
    }
  ]

  const trialSteps = [
    {
      step: '1',
      icon: UserCheck,
      title: 'Crie sua Conta',
      description: 'Cadastro rápido em menos de 2 minutos. Configure seu salão com informações básicas.',
      color: 'bg-blue-500'
    },
    {
      step: '2',
      icon: Users,
      title: 'Configure sua Equipe',
      description: 'Adicione seus profissionais e defina horários de atendimento. Passo guiado pelo sistema.',
      color: 'bg-green-500'
    },
    {
      step: '3',
      icon: Scissors,
      title: 'Cadastre seus Serviços',
      description: 'Liste os serviços oferecidos com preços e duração. Organize por categorias.',
      color: 'bg-purple-500'
    },
    {
      step: '4',
      icon: Calendar,
      title: 'Comece a Agendar',
      description: 'Faça seus primeiros agendamentos. Interface simples e intuitiva para uso imediato.',
      color: 'bg-orange-500'
    },
    {
      step: '5',
      icon: DollarSign,
      title: 'Registre Vendas',
      description: 'Lance receitas e despesas. Sistema guia você pelo processo completo.',
      color: 'bg-pink-500'
    },
    {
      step: '6',
      icon: BarChart3,
      title: 'Acompanhe Resultados',
      description: 'Veja relatórios financeiros e insights do seu negócio em tempo real.',
      color: 'bg-indigo-500'
    },
    {
      step: '7',
      icon: Smartphone,
      title: 'Ative Agendamento Online',
      description: 'Compartilhe seu link e permita que clientes agendem sozinhos 24/7.',
      color: 'bg-teal-500'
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

  return (
    <div className="min-h-screen bg-white">
      {/* Logged In User Banner */}
      {user && (
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-center space-x-2">
            <CheckCircle className="h-5 w-5" />
            <span className="font-medium">Você já está logado! Explore as novidades abaixo ou acesse seu painel de controle.</span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <img
                src="/icons/Kllino_logo_oficial.png"
                alt="Kllino Logo"
                className="h-8 w-8"
              />
              <span className="text-2xl font-bold text-gray-900">{APP_NAME}</span>
            </div>
            <div className="flex items-center space-x-4">
              {user ? (
                <Button
                  onClick={() => navigate('/app/dashboard')}
                  className="!bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium shadow-md"
                >
                  <LayoutDashboard className="h-4 w-4 mr-2" />
                  Ir para Dashboard
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => navigate('/login')}
                  >
                    Entrar
                  </Button>
                  <Button
                    onClick={() => navigate('/signup')}
                    className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  >
                    Começar Grátis
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative bg-white py-20 overflow-hidden">
        {/* Background Image - Mobile Only */}
        <div
          className="lg:hidden absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${getImageUrl('hero_mobile', '/pv_image_-_editado.jpg')})` }}
        />
        {/* Dark Overlay for Text Legibility - Mobile Only */}
        <div className="lg:hidden absolute inset-0 bg-gradient-to-br from-black/70 via-black/60 to-black/50" />

        {/* Background Image - Desktop Only */}
        <div
          className="hidden lg:block absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${getImageUrl('hero_desktop', '/pv_image.jpg')})` }}
        />
        {/* Dark Overlay for Text Legibility - Desktop Only */}
        <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-black/60 via-black/50 to-black/40" />

        {/* Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex justify-center mb-6">
              <div className="bg-white/90 p-4 rounded-full shadow-lg">
                <img
                  src="/icons/Kllino_logo_oficial.png"
                  alt="Kllino Logo"
                  className="h-12 w-12"
                />
              </div>
            </div>

            <h1 className="text-4xl md:text-6xl font-bold text-white mb-6">
              <div className="leading-tight mb-2">O sistema que faz</div>
              <div className="leading-relaxed flex flex-col sm:flex-row items-center justify-center gap-2 min-h-[3em] sm:min-h-[1.5em] my-3">
                <DynamicBusinessWord />
                <span>crescer,</span>
              </div>
              <div className="leading-tight mt-2">enquanto você foca no que ama.</div>
            </h1>

            <p className="text-xl text-gray-100 mb-8 max-w-3xl mx-auto leading-relaxed">
              Gerencie agendamentos, clientes, estoque e finanças em um só lugar — com a simplicidade e o suporte que o seu dia a dia precisa.
            </p>
            
            <div className="flex flex-col items-center gap-4 mb-12">
              {user ? (
                <Button
                  onClick={() => navigate('/app/dashboard')}
                  size="lg"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-4 px-8 rounded-lg shadow-lg transform transition hover:scale-105"
                >
                  <div className="flex items-center space-x-2">
                    <LayoutDashboard className="h-5 w-5" />
                    <span>Acessar meu Dashboard</span>
                  </div>
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() => navigate('/signup')}
                    size="lg"
                    className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-4 px-8 rounded-lg shadow-lg transform transition hover:scale-105"
                  >
                    <div className="flex items-center space-x-2">
                      <span>Comece seu teste grátis de 7 dias</span>
                      <ArrowRight className="h-5 w-5" />
                    </div>
                  </Button>

                  <div className="flex items-center space-x-2 text-sm text-gray-200">
                    <CheckCircle className="h-4 w-4 text-green-400" />
                    <span>Sem cartão de crédito • Cancele quando quiser</span>
                  </div>
                </>
              )}
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap justify-center items-center gap-8 text-sm text-gray-200">
              <div className="flex items-center space-x-2">
                <Shield className="h-4 w-4 text-green-400" />
                <span>100% Seguro</span>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-blue-400" />
                <span>Suporte 24/7</span>
              </div>
              <div className="flex items-center space-x-2">
                <Smartphone className="h-4 w-4 text-purple-400" />
                <span>Acesso Mobile</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Tudo que você precisa em um só lugar
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Ferramentas profissionais para gerenciar cada aspecto do seu negócio de beleza
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                <div className="w-full aspect-square">
                  <img
                    src={getImageUrl(feature.assetKey, feature.fallbackImage)}
                    alt={getAssetByKey(feature.assetKey)?.alt_text || `Profissional usando ${feature.title}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="p-6">
                  <div className={`${feature.bgColor} p-3 rounded-lg w-fit mb-4`}>
                    <feature.icon className={`h-6 w-6 ${feature.textColor}`} />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">{feature.title}</h3>
                  <p className="text-gray-600 leading-relaxed">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Por que escolher o {APP_NAME}?
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              A solução completa para transformar a gestão do seu salão
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {benefits.map((benefit, index) => (
              <div key={index} className="flex flex-col items-start">
                <div className="bg-blue-100 p-3 rounded-lg flex-shrink-0 mb-4">
                  <benefit.icon className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{benefit.title}</h3>
                  <p className="text-gray-600 leading-relaxed text-sm">{benefit.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Oferta Especial de Lançamento
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Garanta o Plano Premium por apenas R$ 49,90 por mês. Economize mais de 50% do valor regular!
            </p>
          </div>

          <div className="max-w-xl mx-auto">
            <PricingCard
              originalPrice="97,00"
              promotionalPrice="49,90"
              period="mês"
              features={pricingFeatures}
              badgeText="Oferta de Lançamento"
              ctaText={user ? "Acessar Dashboard" : "Começar Teste Grátis de 7 Dias"}
              onCtaClick={() => navigate(user ? '/app/dashboard' : '/signup')}
            />
          </div>

          <div className="text-center mt-8 text-sm text-gray-500">
            <p>Preço promocional válido por 1 ano para os 100 primeiros. Sem fidelidade - cancele quando quiser.</p>
          </div>
        </div>
      </section>

      {/* How Trial Works Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Como funciona o teste grátis?
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Criamos um passo a passo guiado para facilitar seus 7 dias de teste. 
              Sem complicação, sem burocracia. É só seguir o roteiro!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
            {trialSteps.map((step, index) => (
              <div key={index} className="relative">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-all">
                  <div className={`${step.color} text-white w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold mb-4`}>
                    {step.step}
                  </div>
                  
                  <div className="bg-gray-50 p-3 rounded-lg w-fit mb-4">
                    <step.icon className="h-6 w-6 text-gray-700" />
                  </div>
                  
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">{step.title}</h3>
                  <p className="text-gray-600 leading-relaxed">{step.description}</p>
                </div>
                
                {index < trialSteps.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 transform -translate-y-1/2 z-10">
                    <ArrowRight className="h-6 w-6 text-gray-300" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-2xl p-8 text-center">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">
              Pronto para começar sua jornada?
            </h3>
            <p className="text-lg text-gray-600 mb-6 max-w-2xl mx-auto">
              O sistema te guia em cada passo. Você não fica perdido. 
              Comece agora e veja como é fácil gerenciar seu salão com o Kllino!
            </p>
            
            <div className="flex flex-col items-center gap-4">
              {user ? (
                <Button
                  onClick={() => navigate('/app/dashboard')}
                  size="lg"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-4 px-8 rounded-lg shadow-lg transform transition hover:scale-105"
                >
                  <div className="flex items-center space-x-2">
                    <LayoutDashboard className="h-5 w-5" />
                    <span>Acessar meu Dashboard</span>
                  </div>
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() => navigate('/signup')}
                    size="lg"
                    className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-4 px-8 rounded-lg shadow-lg transform transition hover:scale-105"
                  >
                    <div className="flex items-center space-x-2">
                      <span>Iniciar Teste Grátis de 7 Dias</span>
                      <ArrowRight className="h-5 w-5" />
                    </div>
                  </Button>

                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span>Não precisa de cartão de crédito</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 bg-gradient-to-r from-purple-600 to-blue-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Comece a transformar seu salão hoje mesmo
          </h2>
          <p className="text-xl text-purple-100 mb-8">
            Junte-se aos profissionais que já estão gerenciando seus negócios com eficiência
          </p>

          <div className="flex flex-col items-center gap-4">
            {user ? (
              <Button
                onClick={() => navigate('/app/dashboard')}
                size="lg"
                className="bg-white text-purple-600 hover:bg-gray-100 font-semibold py-4 px-8 rounded-lg shadow-lg transform transition hover:scale-105"
              >
                <LayoutDashboard className="h-5 w-5 mr-2 inline" />
                Acessar meu Dashboard
              </Button>
            ) : (
              <>
                <Button
                  onClick={() => navigate('/signup')}
                  size="lg"
                  className="bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white font-semibold py-4 px-8 rounded-lg shadow-lg transform transition hover:scale-105"
                >
                  Começar Teste Grátis de 7 Dias
                </Button>

                <p className="text-purple-100">
                  ✓ Sem cartão de crédito • ✓ Cancele quando quiser
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Mission, Vision, and Values Section */}
      <section className="py-20 bg-gradient-to-br from-gray-50 via-blue-50 to-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Nossos Princípios
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Conheça os valores que guiam nossa empresa
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
            <Carousel
              items={[
                <PrincipleCard
                  key="mission"
                  icon={Target}
                  title="Missão"
                  description="Facilitar a gestão de salões de beleza, oferecendo soluções simples e eficientes para controle de agenda, estoque e finanças, permitindo que profissionais foquem no que fazem de melhor: cuidar da beleza e bem-estar dos clientes."
                  iconBgColor="bg-blue-100"
                  iconColor="text-blue-600"
                  gradient="bg-gradient-to-br from-blue-50 to-white"
                />,
                <PrincipleCard
                  key="vision"
                  icon={Eye}
                  title="Visão"
                  description="Ser a plataforma líder em gestão para salões de beleza, reconhecida pela inovação, praticidade e impacto positivo na vida dos profissionais do setor."
                  iconBgColor="bg-green-100"
                  iconColor="text-green-600"
                  gradient="bg-gradient-to-br from-green-50 to-white"
                />,
                <PrincipleCard
                  key="innovation"
                  icon={Lightbulb}
                  title="Inovação"
                  description="Buscar constantemente soluções criativas e tecnológicas para simplificar processos."
                  iconBgColor="bg-blue-100"
                  iconColor="text-blue-600"
                  gradient="bg-gradient-to-br from-blue-50 to-white"
                />,
                <PrincipleCard
                  key="practicality"
                  icon={Settings}
                  title="Praticidade"
                  description="Tornar a gestão fácil e acessível para todos os profissionais."
                  iconBgColor="bg-green-100"
                  iconColor="text-green-600"
                  gradient="bg-gradient-to-br from-green-50 to-white"
                />,
                <PrincipleCard
                  key="trust"
                  icon={ShieldCheck}
                  title="Confiança"
                  description="Garantir segurança e transparência nos dados e operações."
                  iconBgColor="bg-orange-100"
                  iconColor="text-orange-600"
                  gradient="bg-gradient-to-br from-orange-50 to-white"
                />,
                <PrincipleCard
                  key="client"
                  icon={Heart}
                  title="Valorização do Cliente"
                  description="Colocar as necessidades dos salões e profissionais no centro de tudo."
                  iconBgColor="bg-pink-100"
                  iconColor="text-pink-600"
                  gradient="bg-gradient-to-br from-pink-50 to-white"
                />,
                <PrincipleCard
                  key="growth"
                  icon={Sprout}
                  title="Crescimento Sustentável"
                  description="Evoluir junto com nossos clientes, promovendo desenvolvimento responsável."
                  iconBgColor="bg-teal-100"
                  iconColor="text-teal-600"
                  gradient="bg-gradient-to-br from-teal-50 to-white"
                />
              ]}
              autoPlayInterval={5000}
              showArrows={true}
              showDots={true}
              pauseOnHover={true}
            />
          </div>
        </div>
      </section>

      {/* WhatsApp Button */}
      <WhatsAppButton
        phoneNumber={WHATSAPP_NUMBER}
        message={WHATSAPP_MESSAGE}
        showNotification={true}
        notificationDelay={5000}
      />

      {/* Footer */}
      <Footer />
    </div>
  )
}
