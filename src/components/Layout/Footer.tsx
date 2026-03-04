import React from 'react'
import { Link } from 'react-router-dom'

export const Footer: React.FC = () => {
  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div className="flex flex-col items-center md:items-start">
            <div className="flex items-center space-x-3 mb-4">
              <img
                src="/icons/Kllino_logo_oficial.png"
                alt="Kllino Logo"
                className="h-10 w-10"
              />
              <span className="text-2xl font-bold text-white">Kllino</span>
            </div>
            <p className="text-sm text-gray-400 text-center md:text-left">
              Sistema de Gestão Profissional
            </p>
          </div>

          <div className="flex flex-col items-center md:items-start">
            <h3 className="text-white font-semibold mb-4">Links Rápidos</h3>
            <nav className="flex flex-col space-y-2 text-sm">
              <Link to="/login" className="hover:text-white transition-colors">
                Login
              </Link>
              <Link to="/signup" className="hover:text-white transition-colors">
                Cadastro
              </Link>
            </nav>
          </div>

          <div className="flex flex-col items-center md:items-start">
            <h3 className="text-white font-semibold mb-4">Legal</h3>
            <nav className="flex flex-col space-y-2 text-sm">
              <Link to="/termos#termos" className="hover:text-white transition-colors">
                Termos de Uso
              </Link>
              <Link to="/termos#privacidade" className="hover:text-white transition-colors">
                Política de Privacidade
              </Link>
            </nav>
          </div>
        </div>

        <div className="border-t border-gray-800 pt-8 text-center">
          <p className="text-sm text-gray-400 mb-2">
            Desenvolvido por <span className="text-white font-semibold">Kllino Ltda</span>
          </p>
          <p className="text-xs text-gray-500">
            © 2026 Kllino • Sistema de Gestão Profissional
          </p>
        </div>
      </div>
    </footer>
  )
}
