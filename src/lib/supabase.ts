import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

// Debug logs para verificar se as variáveis de ambiente estão carregando
console.log('🔧 Debug - Supabase URL:', supabaseUrl)
console.log('🔧 Debug - Supabase Anon Key:', supabaseAnonKey ? 'Carregada ✅' : 'Não encontrada ❌')

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ ERRO: Variáveis de ambiente do Supabase não encontradas!')
  console.log('Verifique se o arquivo .env está na raiz do projeto e contém:')
  console.log('VITE_SUPABASE_URL=sua_url')
  console.log('VITE_SUPABASE_ANON_KEY=sua_chave')
}

export interface Database {
  public: {
    Functions: {
      adjust_stock_manual: {
        Args: {
          p_user_id: string
          p_product_id: string
          p_quantity_changed: number
          p_movement_type: 'adjustment' | 'consumption' | 'deduction'
          p_notes: string
        }
        Returns: {
          ok: boolean
          product_id: string
          old_stock: number
          new_stock: number
          change: number
        }
      }
    }
  }
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Explicit auth configuration for PWA reliability
    persistSession: true, // Store session in localStorage (default behavior)
    autoRefreshToken: true, // Automatically refresh expired tokens (default behavior)
    detectSessionInUrl: false, // PWA doesn't use OAuth redirects
    storageKey: 'sb-auth-token', // Default Supabase storage key
    storage: {
      // Custom storage implementation with error handling for PWA
      getItem: (key: string) => {
        try {
          const item = localStorage.getItem(key)
          console.log(`[Auth Storage] Retrieved ${key}:`, item ? 'exists' : 'null')
          return item
        } catch (error) {
          console.error('[Auth Storage] Error reading from localStorage:', error)
          return null
        }
      },
      setItem: (key: string, value: string) => {
        try {
          localStorage.setItem(key, value)
          console.log(`[Auth Storage] Saved ${key}`)
        } catch (error) {
          console.error('[Auth Storage] Error writing to localStorage:', error)
          // On iOS/Android, localStorage can be cleared or become unavailable
          // This ensures we at least log when it happens
        }
      },
      removeItem: (key: string) => {
        try {
          localStorage.removeItem(key)
          console.log(`[Auth Storage] Removed ${key}`)
        } catch (error) {
          console.error('[Auth Storage] Error removing from localStorage:', error)
        }
      },
    },
  },
})