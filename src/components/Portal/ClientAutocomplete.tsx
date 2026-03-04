import React, { useState, useEffect, useRef } from 'react'
import { Search, User, Check, Info, UserPlus } from 'lucide-react'
import { supabase } from '../../lib/supabase'

interface Client {
  id: string
  name: string
  phone: string
}

interface ClientAutocompleteProps {
  value: string
  clientId: string | null
  onChange: (name: string, clientId: string | null) => void
  placeholder?: string
  disabled?: boolean
  token?: string
  pin?: string
  onOpenCreateModal?: (initialName: string) => void
}

export const ClientAutocomplete: React.FC<ClientAutocompleteProps> = ({
  value,
  clientId,
  onChange,
  placeholder = 'Digite o nome do cliente',
  disabled = false,
  token,
  pin,
  onOpenCreateModal
}) => {
  const [searchTerm, setSearchTerm] = useState(value)
  const [clients, setClients] = useState<Client[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const debounceTimeout = useRef<NodeJS.Timeout>()

  // Sync with external value changes
  useEffect(() => {
    if (value !== searchTerm) {
      setSearchTerm(value)
    }
  }, [value])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Search clients with debounce
  const searchClients = async (term: string) => {
    if (term.length < 2) {
      setClients([])
      return
    }

    // Need token and pin from parent to search
    if (!token || !pin) {
      console.warn('[ClientAutocomplete] Missing token or pin for search')
      console.log('[ClientAutocomplete] token:', token ? 'exists' : 'missing')
      console.log('[ClientAutocomplete] pin:', pin ? 'exists' : 'missing')
      setClients([])
      return
    }

    console.log('[ClientAutocomplete] Searching for:', term)
    console.log('[ClientAutocomplete] Using token:', token)
    console.log('[ClientAutocomplete] Using pin:', pin)

    setIsLoading(true)
    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Search timeout')), 10000)
      )

      const searchPromise = supabase.rpc('staff_portal_clients_search', {
        p_token: token,
        p_pin: pin,
        p_search_term: term
      })

      const { data, error } = await Promise.race([searchPromise, timeoutPromise]) as any

      console.log('[ClientAutocomplete] RPC response:', { data, error })

      if (error) {
        console.error('[ClientAutocomplete] Error searching clients:', error)
        console.error('[ClientAutocomplete] Error details:', JSON.stringify(error, null, 2))
        setClients([])
      } else {
        console.log('[ClientAutocomplete] Found clients:', data)
        const clientList = Array.isArray(data) ? data : []
        setClients(clientList)
      }
    } catch (error: any) {
      console.error('[ClientAutocomplete] Exception searching clients:', error)
      console.error('[ClientAutocomplete] Error message:', error?.message || 'Unknown error')
      setClients([])
    } finally {
      setIsLoading(false)
    }
  }

  // Handle input change with debounce
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const newValue = e.target.value
      setSearchTerm(newValue)
      setIsOpen(true)

      // Clear selected client when typing
      if (selectedClient) {
        setSelectedClient(null)
        onChange(newValue, null)
      } else {
        onChange(newValue, null)
      }

      // Debounce search
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current)
      }
      debounceTimeout.current = setTimeout(() => {
        searchClients(newValue)
      }, 300)
    } catch (error) {
      console.error('[ClientAutocomplete] Error in handleInputChange:', error)
    }
  }

  // Handle client selection from dropdown
  const handleSelectClient = (client: Client) => {
    try {
      console.log('[ClientAutocomplete] Selected client:', client)
      if (!client || !client.id || !client.name) {
        console.error('[ClientAutocomplete] Invalid client object:', client)
        return
      }
      setSearchTerm(client.name)
      setSelectedClient(client)
      onChange(client.name, client.id)
      setIsOpen(false)
      setClients([])
    } catch (error) {
      console.error('[ClientAutocomplete] Error in handleSelectClient:', error)
    }
  }

  // Handle opening create client modal
  const handleOpenCreateModal = () => {
    try {
      console.log('[ClientAutocomplete] Opening create modal with:', searchTerm)
      if (onOpenCreateModal) {
        onOpenCreateModal(searchTerm.trim())
        setIsOpen(false)
      }
    } catch (error) {
      console.error('[ClientAutocomplete] Error in handleOpenCreateModal:', error)
    }
  }

  // Format phone number for display
  const formatPhone = (phone: string) => {
    try {
      if (!phone) return ''
      const digits = phone.replace(/\D/g, '')

      if (digits.length === 11) {
        return '(' + digits.substring(0, 2) + ') ' + digits.substring(2, 7) + '-' + digits.substring(7)
      } else if (digits.length === 10) {
        return '(' + digits.substring(0, 2) + ') ' + digits.substring(2, 6) + '-' + digits.substring(6)
      }
      return phone
    } catch (error) {
      console.error('[ClientAutocomplete] Error formatting phone:', error)
      return phone || ''
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <input
          type="text"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={() => {
            if (searchTerm.length >= 2) {
              setIsOpen(true)
              searchClients(searchTerm)
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full px-3 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
        <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
        
        {searchTerm && (
          <div className="absolute right-3 top-2.5">
            {selectedClient || clientId ? (
              <div className="flex items-center gap-1 text-green-600 text-xs">
                <Check className="h-4 w-4" />
                <span className="font-medium">Cadastrado</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-blue-600 text-xs">
                <Info className="h-4 w-4" />
                <span className="font-medium">Novo</span>
              </div>
            )}
          </div>
        )}
      </div>

      {isOpen && searchTerm.length >= 2 && (
        <div className="absolute z-[9999] w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {isLoading ? (
            <div className="px-4 py-3 text-sm text-gray-500 flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
              Buscando clientes...
            </div>
          ) : clients.length > 0 ? (
            <>
              {clients.map((client) => (
                <button
                  key={client.id}
                  onClick={() => handleSelectClient(client)}
                  className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <User className="h-4 w-4 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900">{client.name}</div>
                      <div className="text-sm text-gray-500">{formatPhone(client.phone)}</div>
                    </div>
                  </div>
                </button>
              ))}
            </>
          ) : (
            <div className="px-4 py-3">
              <div className="text-sm text-gray-500 mb-2">
                Nenhum cliente encontrado
              </div>
              {onOpenCreateModal && (
                <button
                  onClick={handleOpenCreateModal}
                  className="w-full px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors font-medium flex items-center justify-center gap-2"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Cadastrar novo cliente</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {searchTerm.length > 0 && searchTerm.length < 2 && (
        <p className="mt-1 text-xs text-gray-500">
          Digite pelo menos 2 caracteres para buscar
        </p>
      )}
    </div>
  )
}
