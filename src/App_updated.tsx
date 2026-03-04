import React, { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { Layout } from './components/Layout/Layout'
import { PWAInstallBanner } from './components/Common/PWAInstallBanner'
import { shouldShowInstallBanner } from './utils/deviceDetection'
import { Login } from './pages/Auth/Login'
import { SignUp } from './pages/Auth/SignUp'
import { ForgotPassword } from './pages/Auth/ForgotPassword'
import { ResetPassword } from './pages/Auth/ResetPassword'
import { Benefits } from './pages/Benefits'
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
import { Relatorios } from './pages/Relatorios'
import { Configuracoes } from './pages/Configuracoes'
import { Perfil } from './pages/Perfil'
import { CustosFixos } from './pages/CustosFixos'
import { AgendaPendentes } from './pages/Agenda/AgendaPendentes'
import { AgendaPendentesPast } from './pages/Agenda/AgendaPendentesPast'
import { AgendaConfig } from './pages/Agenda/AgendaConfig'
import NovaVenda from './pages/Receitas/NovaVenda'
import { IncomeVsExpenses } from './pages/Relatorios/IncomeVsExpenses'
import { ServiceProfitMonthly } from './pages/Relatorios/ServiceProfitMonthly'
import { ContasAPagar as Despesas } from './pages/Despesas'
import { CheckoutCancel } from './pages/Checkout/Cancel'
import { TrialExpired } from './pages/Auth/TrialExpired'
import { TrialGate } from './components/Auth/TrialGate'
import ComissoesPage from './pages/Financeiro/Comissoes'
import StaffPortal from './pages/Portal/StaffPortal'
import { TestStripe } from './pages/TestStripe'
import OnboardingTrial from './pages/OnboardingTrial'
import { checkAndClearOldCache } from './utils/cacheManager'

import { MensalistasReport } from './pages/MensalistasReport'
import { VSLPage } from './pages/VSL'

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

// Component to redirect to portal if token exists in localStorage
const PortalRedirect: React.FC = () => {
  React.useEffect(() => {
    const savedToken = localStorage.getItem('staff_portal_token')
    if (savedToken && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedToken)) {
      window.location.href = `/portal/${savedToken}`
    }
  }, [])
  return null
}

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
    const shouldShow = shouldShowInstallBanner()
    const currentPath = location.pathname

    // Routes where banner should appear
    const isLoginOrSignup = currentPath.startsWith('/login') || currentPath.startsWith('/signup')
    const isAuthenticatedRoute = user && !currentPath.startsWith('/forgot-password') && !currentPath.startsWith('/reset-password') && !currentPath.startsWith('/benefits') && !currentPath.startsWith('/agendamento-publico') && !currentPath.startsWith('/checkout') && !currentPath.startsWith('/trial-expired')
    const isPortalRoute = currentPath.startsWith('/portal/')

    // Show banner on login/signup pages, authenticated routes, and portal routes
    if (shouldShow && (isLoginOrSignup || isAuthenticatedRoute || isPortalRoute)) {
      setShowBanner(true)
    } else {
      setShowBanner(false)
    }
  }, [location.pathname, user])

  return (
    <>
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
      <Routes>
      {/* Public landing page */}
      <Route path="/" element={user ? <Navigate to="/app/dashboard" replace /> : <Benefits />} />

      {/* VSL Landing Page for Meta Ads */}
      <Route path="/vsl" element={<VSLPage />} />

      {/* Rotas públicas para agendamento */}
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

      {/* Auth */}
      <Route
        path="/login"
        element={
          <>
            <PortalRedirect />
            {user ? <Navigate to="/app/dashboard" replace /> : <Login />}
          </>
        }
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
          <Route path="pendentes-passado" element={<AgendaPendentesPast />} />
          <Route path="online" element={<AgendamentoOnline />} />
          <Route path="configurar" element={<AgendaConfig />} />
        </Route>
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/aniversarios" element={<Aniversarios />} />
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

        {/* Financial routes */}
        <Route path="financeiro/receitas" element={<Receitas />} />
        <Route path="financeiro/receitas/venda" element={<NovaVenda />} />
        <Route path="financeiro/despesas" element={<Despesas />} />
        <Route path="financeiro/custos-fixos" element={<CustosFixos />} />
        <Route path="financeiro/mensalistas" element={<MensalistasReport />} />
        <Route path="financeiro/comissoes" element={<ComissoesPage />} />

        {/* Redirects for old routes */}
        <Route path="custos-fixos" element={<Navigate to="/app/financeiro/custos-fixos" replace />} />
        <Route path="financeiro" element={<Navigate to="/app/financeiro/receitas" replace />} />

        <Route path="relatorios" element={<Relatorios />} />
        <Route path="relatorios/entrada-saida" element={<IncomeVsExpenses />} />
        <Route path="relatorios/servicos-lucro" element={<ServiceProfitMonthly />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="configuracoes" element={<Configuracoes />} />
        <Route path="primeiros-passos" element={<OnboardingTrial />} />
        <Route path="test-stripe" element={<TestStripe />} />
      </Route>
      </Routes>
    </>
  )
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}

export default App
