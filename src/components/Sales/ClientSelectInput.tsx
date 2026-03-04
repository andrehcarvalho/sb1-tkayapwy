import React, { useState, useEffect, useRef } from 'react'
import { Search, X, User, Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'

interface Client {
  id: string
  name: string
  phone: string
  email: string
}

interface ClientSelectInputProps {
  selectedClient: Client | null
  onSelectClient: (client: Client | null) => void
  onCreateNew?: () => void
  disabled?: boolean
}

export const ClientSelectInput: React.FC<ClientSelectInputProps> = ({
  selectedClient,
  onSelectClient,
  onCreateNew,
  disabled = false
}) => {
  const { user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [clients, setClients] = useState<Client[]>([])
  const [filteredClients, setFilteredClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (user) {
      fetchClients()
    }
  }, [user])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase()
      const filtered = clients.filter(client =>
        client.name.toLowerCase().includes(term) ||
        client.phone.includes(term) ||
        (client.email && client.email.toLowerCase().includes(term))
      )
      setFilteredClients(filtered)
    } else {
      setFilteredClients(clients)
    }
  }, [searchTerm, clients])

  const fetchClients = async () => {
    if (!user) return
    
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('id, name, phone, email')
        .eq('user_id', user.id)
        .order('name')

      if (error) throw error
      setClients(data || [])
      setFilteredClients(data || [])
    } catch (err) {
      console.error('Error fetching clients:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectClient = (client: Client) => {
    onSelectClient(client)
    setSearchTerm('')
    setIsOpen(false)
  }

  const handleClear = () => {
    onSelectClient(null)
    setSearchTerm('')
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Cliente (Opcional)
      </label>

      {selectedClient ? (
        <div className="flex items-center justify-between p-3 border border-gray-300 rounded-lg bg-white">
          <div className="flex items-center space-x-2">
            <User className="h-4 w-4 text-gray-400" />
            <div>
              <div className="text-sm font-medium text-gray-900">{selectedClient.name}</div>
              <div className="text-xs text-gray-500">{selectedClient.phone}</div>
            </div>
          </div>
          {!disabled && (
            <button
              onClick={handleClear}
              className="text-gray-400 hover:text-gray-600"
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setIsOpen(true)
              }}
              onFocus={() => setIsOpen(true)}
              placeholder="Buscar cliente por nome ou telefone..."
              disabled={disabled}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
          </div>

          {isOpen && !disabled && (
            <div className="absolute z-[85] w-full mt-2 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
              {loading ? (
                <div className="p-4 text-center text-gray-500">Carregando...</div>
              ) : filteredClients.length === 0 ? (
                <div className="p-4">
                  <p className="text-center text-gray-500 mb-3">
                    {searchTerm ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
                  </p>
                  {onCreateNew && (
                    <button
                      onClick={() => {
                        onCreateNew()
                        setIsOpen(false)
                      }}
                      className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      type="button"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Cadastrar Novo Cliente</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="max-h-56 overflow-y-auto">
                    {filteredClients.map((client) => (
                      <button
                        key={client.id}
                        onClick={() => handleSelectClient(client)}
                        className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                        type="button"
                      >
                        <div className="font-medium text-gray-900">{client.name}</div>
                        <div className="text-sm text-gray-500">{client.phone}</div>
                        {client.email && (
                          <div className="text-xs text-gray-400">{client.email}</div>
                        )}
                      </button>
                    ))}
                  </div>
                  {onCreateNew && (
                    <div className="p-2 border-t border-gray-200">
                      <button
                        onClick={() => {
                          onCreateNew()
                          setIsOpen(false)
                        }}
                        className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100"
                        type="button"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Cadastrar Novo Cliente</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}

      {selectedClient && (
        <p className="mt-1 text-xs text-gray-500">
          Vendas mensalistas serão registradas no histórico do cliente
        </p>
      )}
    </div>
  )
}
