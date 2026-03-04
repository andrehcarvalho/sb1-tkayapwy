import React, { Component, ErrorInfo, ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
  fallbackTitle?: string
  showDetails?: boolean
  onReset?: () => void
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    }
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Caught error:', error)
    console.error('[ErrorBoundary] Error info:', errorInfo)

    this.setState({
      error,
      errorInfo
    })

    const timestamp = new Date().toISOString()
    const errorLog = {
      timestamp,
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack
    }

    console.error('[ErrorBoundary] Full error log:', JSON.stringify(errorLog, null, 2))

    try {
      localStorage.setItem('last_error', JSON.stringify(errorLog))
    } catch (e) {
      console.error('[ErrorBoundary] Failed to save error to localStorage:', e)
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    })

    if (this.props.onReset) {
      this.props.onReset()
    }
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      const { fallbackTitle = 'Algo deu errado', showDetails = false } = this.props

      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full border-2 border-red-200">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>

              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {fallbackTitle}
              </h2>

              <p className="text-gray-600 mb-6">
                Ocorreu um erro inesperado. Por favor, tente novamente ou recarregue a página.
              </p>

              {showDetails && this.state.error && (
                <div className="w-full mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-left">
                  <p className="text-xs font-semibold text-red-900 mb-2">Detalhes do erro:</p>
                  <p className="text-xs text-red-700 font-mono break-all">
                    {this.state.error.message}
                  </p>
                </div>
              )}

              <div className="flex gap-3 w-full">
                <button
                  onClick={this.handleReset}
                  className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Tentar Novamente
                </button>

                <button
                  onClick={this.handleReload}
                  className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Recarregar Página
                </button>
              </div>

              <p className="text-xs text-gray-500 mt-4">
                Se o problema persistir, tente limpar o cache do navegador ou entre em contato com o suporte.
              </p>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
