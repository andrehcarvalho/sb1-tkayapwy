import React, { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { FullscreenProvider } from './contexts/FullscreenContext'
import { AgendaNotificationsProvider } from './contexts/AgendaNotificationsContext'
import { ReminderNotificationsProvider } from './contexts/ReminderNotificationsContext'
import { FinanceNotificationsProvider } from './contexts/FinanceNotificationsContext'
import { BirthdayNotificationsProvider } from './contexts/BirthdayNotificationsContext'
import { Layout } from './components/Layout/Layout'
import { PWAInstallBanner } from './components/Common/PWAInstallBanner'
import { PWAUpdateNotification } from './components/Common/PWAUpdateNotification'
import { DeepLinkHandler } from './components/Common/DeepLinkHandler'
import { shouldShowInstallBanner } from './utils/deviceDetection'
import {
  getSavedTargetUrl,
  shouldRedirectToPWATarget,
  markAsRedirected,
  saveTargetUrl,
  shouldSaveUrl
} from './utils/pwaInstallUrl'
import { Login } from './pages/Auth/Login'
import { SignUp } from './pages/Auth/SignUp'
import { ForgotPassword } from './pages/Auth/ForgotPassword'
import { ResetPassword } from './pages/Auth/ResetPassword'
import { AdminRoute } from './components/Auth/AdminRoute'
import { RootRedirect } from './components/Auth/RootRedirect'
import { Benefits } from './pages/Benefits'
import { Terms } from './pages/Terms'
import { AgendamentoPublico } from './pages/AgendamentoPublico'
import { AgendamentoPublicoCalendario } from './pages/AgendamentoPublicoCalendario'
import { AgendamentoPublicoSucesso } from './pages/AgendamentoPublicoSucesso'
import { CheckoutSuccess } from './pages/Checkout/Success'
// Pages
import { Inicio } from './pages/Inicio'
import { Agenda } from './pages/Agenda'
import { AgendaOverview } from './pages/Agenda/AgendaOverview'
import { AgendaByProfessionalDay } from './pages/Agenda/AgendaByProfessionalDay'
import { AgendamentoOnline } from './pages/Agenda/AgendamentoOnline'
import { Clientes } from './pages/Clientes'
import { Aniversarios } from './pages/Clientes/Aniversarios'
import { Equipe } from './pages/Equipe'
import { Produtos } from './pages/Produtos'
import { Servicos } from './pages/Servicos'
import { Categorias } from './pages/Servicos/Categorias'
import { Caixa as Receitas } from './pages/Receitas'
import { Vendas } from './pages/Vendas'
import { Relatorios } from './pages/Relatorios'
import { Perfil } from './pages/Perfil'
import { CustosFixos } from './pages/CustosFixos'
import { AgendaPendentes } from './pages/Agenda/AgendaPendentes'
import { AgendaPendentesPast } from './pages/Agenda/AgendaPendentesPast'
import { AgendaPendentesToday } from './pages/Agenda/AgendaPendentesToday'
import { AgendaConfig } from './pages/Agenda/AgendaConfig'
import NovaVenda from './pages/Receitas/NovaVenda'
import { ServiceProfitMonthly } from './pages/Relatorios/ServiceProfitMonthly'
import OccupancyRateDetail from './pages/Relatorios/OccupancyRateDetail'
import { ContasAPagar as Despesas } from './pages/Despesas'
import { CheckoutCancel } from './pages/Checkout/Cancel'
import { TrialExpired } from './pages/Auth/TrialExpired'
import { SubscriptionCanceled } from './pages/Auth/SubscriptionCanceled'
import { TrialGate } from './components/Auth/TrialGate'
import ComissoesPage from './pages/Financeiro/Comissoes'
import StaffPortal from './pages/Portal/StaffPortal'
import { TestStripe } from './pages/TestStripe'
import OnboardingTrial from './pages/OnboardingTrial'
import { checkAndClearOldCache } from './utils/cacheManager'

import { MensalistasReport } from './pages/MensalistasReport'
import { VSLPage } from './pages/VSL'
import { StripeBannerPreview } from './pages/StripeBannerPreview'
import { AdminUsuarios } from './pages/Admin/Usuarios'
import MarketingAssets from './pages/Admin/MarketingAssets'
import { Lembretes } from './pages/Lembretes'
import ReactivateSubscription from './pages/ReactivateSubscription'
import AcoesInteligentes from './pages/AcoesInteligentes'
import Quiz1 from './pages/Quiz1'
import QuizAnalytics from './pages/Admin/QuizAnalytics'

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

const PWARedirectHandler: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (shouldRedirectToPWATarget()) {
      const savedUrl = getSavedTargetUrl();

      if (savedUrl) {
        console.log('[PWA Deep Link] Redirecionando para:', savedUrl);

        try {
          const url = new URL(savedUrl);
          const targetPath = url.pathname + url.search + url.hash;

          markAsRedirected();

          setTimeout(() => {
            navigate(targetPath, { replace: true });
          }, 100);
        } catch (e) {
          console.error('[PWA Deep Link] Erro ao processar URL:', e);
          markAsRedirected();
        }
      }
    }
  }, [navigate, location]);

  return null;
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth()
  const location = useLocation()
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    checkAndClearOldCache().then((wasCleared) => {
      if (wasCleared) {
        console.log('[App] Cache was cleared due to version update')
      }
    })
  }, [])

  useEffect(() => {
    const currentPath = location.pathname;
    if (shouldSaveUrl(currentPath)) {
      saveTargetUrl();
    }
  }, [location.pathname])

  useEffect(() => {
    const shouldShow = shouldShowInstallBanner()
    const currentPath = location.pathname

    // Routes where banner should appear
    const isLoginOrSignup = currentPath.startsWith('/login') || currentPath.startsWith('/signup')
    const isAuthenticatedRoute = user && !currentPath.startsWith('/forgot-password') && !currentPath.startsWith('/reset-password') && !currentPath.startsWith('/benefits') && !currentPath.startsWith('/agendamento-publico') && !currentPath.startsWith('/checkout') && !currentPath.startsWith('/trial-expired') && !currentPath.startsWith('/subscription-canceled')
    const isPortalRoute = currentPath.startsWith('/portal/')

    // Show banner on login/signup pages, authenticated routes, and portal routes
    if (shouldShow && (isLoginOrSignup || isAuthenticatedRoute || isPortalRoute)) {
      setShowBanner(true)
    } else {
      setShowBanner(false)
    }
  }, [location.pathname, user])

  const handlePWAUpdate = async () => {
    console.log('[App] Handling PWA update request')

    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration()

      if (registration && registration.waiting) {
        console.log('[App] Posting SKIP_WAITING message to SW')
        registration.waiting.postMessage({ type: 'SKIP_WAITING' })
      } else {
        console.log('[App] No waiting SW found, reloading immediately')
        window.location.reload()
      }
    } else {
      console.log('[App] No service worker support, reloading')
      window.location.reload()
    }
  }

  return (
    <>
      <PWAUpdateNotification onUpdate={handlePWAUpdate} />

      {showBanner && (
        <PWAInstallBanner
          onClose={() => {
            const currentPath = location.pathname
            const isLoginOrSignup = currentPath.startsWith('/login') || currentPath.startsWith('/signup')

            // For login/signup, only hide temporarily (will reappear on page reload)
            // For other routes, hide until next navigation
            setShowBanner(false)
          }}
        />
      )}

      <DeepLinkHandler />

      <Routes>
      {/* Public landing page - redirects authenticated users to dashboard */}
      <Route path="/" element={<RootRedirect />} />

      {/* Terms and Privacy Policy */}
      <Route path="/termos" element={<Terms />} />

      {/* VSL Landing Page for Meta Ads */}
      <Route path="/vsl" element={<VSLPage />} />

      {/* Quiz Landing Page for Meta Ads */}
      <Route path="/quiz1" element={<Quiz1 />} />

      {/* Stripe Banner Preview */}
      <Route path="/stripe-banner" element={<StripeBannerPreview />} />

      {/* Rotas públicas para agendamento */}
      <Route path="/book/:salonId" element={<AgendamentoPublico />} />
      <Route path="/book/:salonId/calendario" element={<AgendamentoPublicoCalendario />} />
      <Route path="/book/:salonId/sucesso" element={<AgendamentoPublicoSucesso />} />
      {/* Legacy routes for backwards compatibility */}
      <Route path="/agendamento-publico/:salonId" element={<AgendamentoPublico />} />
      <Route path="/agendamento-publico/:salonId/calendario" element={<AgendamentoPublicoCalendario />} />
      <Route path="/agendamento-publico/:salonId/sucesso" element={<AgendamentoPublicoSucesso />} />

      {/* Portal público do profissional */}
      <Route path="/portal/:token" element={<StaffPortal />} />

      {/* Checkout routes */}
      <Route path="/checkout/success" element={<CheckoutSuccess />} />
      <Route path="/checkout/cancel" element={<CheckoutCancel />} />

      {/* Rota para página de trial expirado */}
      <Route path="/trial-expired" element={<TrialExpired />} />

      {/* Rota para página de assinatura cancelada */}
      <Route path="/subscription-canceled" element={<SubscriptionCanceled />} />

      {/* Rota para reativação de assinatura expirada */}
      <Route path="/reativar-assinatura" element={
        <ProtectedRoute>
          <ReactivateSubscription />
        </ProtectedRoute>
      } />

      {/* Auth */}
      <Route
        path="/login"
        element={user ? <Navigate to="/app/dashboard" replace /> : <Login />}
      />
      <Route
        path="/signup"
        element={user ? <Navigate to="/app/dashboard" replace /> : <SignUp />}
      />
      <Route
        path="/forgot-password"
        element={user ? <Navigate to="/app/dashboard" replace /> : <ForgotPassword />}
      />
      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      {/* Área autenticada */}
      <Route path="/app" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={
             <TrialGate>
               <Inicio />
             </TrialGate>
           } />
        <Route path="agenda" element={<Agenda />}>
          <Route index element={<Navigate to="dia" replace />} />
          <Route path="dia" element={<AgendaByProfessionalDay />} />
          <Route path="semana" element={<AgendaOverview />} />
          <Route path="pendentes" element={<AgendaPendentes />} />
          <Route path="pendentes-hoje" element={<AgendaPendentesToday />} />
          <Route path="pendentes-passado" element={<AgendaPendentesPast />} />
          <Route path="online" element={<AgendamentoOnline />} />
          <Route path="configurar" element={<AgendaConfig />} />
        </Route>
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/aniversarios" element={<Aniversarios />} />
        <Route path="lembretes" element={<Lembretes />} />
        <Route path="acoes-inteligentes" element={<AcoesInteligentes />} />
        <Route path="equipe" element={<Equipe />} />
        <Route path="produtos" element={<Produtos />} />
        <Route path="servicos" element={<Servicos />}>
          <Route path="categorias" element={<Categorias />} />
        </Route>
        {/* Redirect old routes to new financial routes */}
        <Route path="caixa" element={<Navigate to="/app/financeiro/receitas" replace />} />
        <Route path="caixa/venda" element={<Navigate to="/app/financeiro/receitas/venda" replace />} />
        <Route path="financeiro/receber" element={<Navigate to="/app/financeiro/receitas" replace />} />
        <Route path="financeiro/receber/venda" element={<Navigate to="/app/financeiro/receitas/venda" replace />} />
        <Route path="financeiro/pagar" element={<Navigate to="/app/financeiro/despesas" replace />} />

        {/* Sales routes */}
        <Route path="vendas" element={<Vendas />} />
        <Route path="vendas/nova" element={<NovaVenda />} />

        {/* Redirect old sales routes to new location */}
        <Route path="financeiro/receitas/venda" element={<Navigate to="/app/vendas/nova" replace />} />

        {/* Financial routes */}
        <Route path="financeiro/receitas" element={<Receitas />} />
        <Route path="financeiro/despesas" element={<Despesas />} />
        <Route path="financeiro/custos-fixos" element={<CustosFixos />} />
        <Route path="financeiro/mensalistas" element={<MensalistasReport />} />
        <Route path="financeiro/comissoes" element={<ComissoesPage />} />

        {/* Redirects for old routes */}
        <Route path="custos-fixos" element={<Navigate to="/app/financeiro/custos-fixos" replace />} />
        <Route path="financeiro" element={<Navigate to="/app/financeiro/receitas" replace />} />

        <Route path="relatorios" element={<Relatorios />} />
        <Route path="relatorios/servicos-lucro" element={<ServiceProfitMonthly />} />
        <Route path="relatorios/ocupacao-detalhada" element={<OccupancyRateDetail />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="primeiros-passos" element={<OnboardingTrial />} />
        <Route path="test-stripe" element={<TestStripe />} />

        {/* Admin routes */}
        <Route path="admin/usuarios" element={<AdminRoute><AdminUsuarios /></AdminRoute>} />
        <Route path="admin/marketing-assets" element={<AdminRoute><MarketingAssets /></AdminRoute>} />
        <Route path="admin/quiz-analytics" element={<AdminRoute><QuizAnalytics /></AdminRoute>} />
      </Route>
      </Routes>
    </>
  )
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <FullscreenProvider>
          <AgendaNotificationsProvider>
            <ReminderNotificationsProvider>
              <FinanceNotificationsProvider>
                <BirthdayNotificationsProvider>
                  <BrowserRouter>
                    <AppRoutes />
                  </BrowserRouter>
                </BirthdayNotificationsProvider>
              </FinanceNotificationsProvider>
            </ReminderNotificationsProvider>
          </AgendaNotificationsProvider>
        </FullscreenProvider>
      </ToastProvider>
    </AuthProvider>
  )
}

export default App
