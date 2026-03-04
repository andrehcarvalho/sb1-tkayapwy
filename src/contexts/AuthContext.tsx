import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import i18n from '../i18n'
import { getRandomProfessionalColor } from '../utils/colorPalette'

interface Profile {
  id: string
  business_name: string | null
  email: string
  username: string | null
  country: string | null
  language: string | null
  phone: string | null
  phone_country: string | null
  is_admin: boolean
  agenda_view_start_hour: number
  agenda_view_end_hour: number
  birthday_lookback_days: number
  created_at: string
  updated_at: string
}

interface AuthContextType {
  user: User | null
  profile: Profile | null
  session: Session | null
  accessToken: string | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, businessName: string, country?: string, phone?: string, phoneCountry?: string) => Promise<void>
  signOut: () => Promise<void>
  updateProfileName: (businessName: string) => Promise<void>
  updateProfileUsername: (username: string) => Promise<void>
  updateUserPassword: (password: string) => Promise<void>
  updateProfileCountry: (country: string) => Promise<void>
  updateProfileLanguage: (language: string) => Promise<void>
  updateProfilePhone: (phone: string, phoneCountry: string) => Promise<void>
  updateAgendaViewHours: (startHour: number, endHour: number) => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [session, setSession] = useState<any | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const isInitialLoad = useRef(true)

  const fetchProfile = async (userId: string) => {
    console.log('🔧 Debug - Buscando perfil para usuário:', userId)
    console.time('fetchProfile')
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, business_name, email, username, country, language, phone, phone_country, is_admin, agenda_view_start_hour, agenda_view_end_hour, birthday_lookback_days, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle()

      if (error) {
        console.error('❌ Erro ao buscar perfil:', error)
        console.log('🔧 Debug - Retornando null devido ao erro')
        console.timeEnd('fetchProfile')
        return null
      }

      if (!data) {
        console.log('🔧 Debug - Perfil não encontrado, retornando null')
        console.timeEnd('fetchProfile')
        return null
      }

      console.log('✅ Perfil encontrado:', data)
      
      // Set language from profile
      if (data.language) {
        console.log('🌐 Setting language from profile:', data.language)
        i18n.changeLanguage(data.language)
      }
      
      console.timeEnd('fetchProfile')
      return data
    } catch (error) {
      console.error('❌ Erro inesperado ao buscar perfil:', error)
      console.log('🔧 Debug - Retornando null devido ao erro inesperado')
      console.timeEnd('fetchProfile')
      return null
    }
  }

  const setupAuth = async () => {
    console.time('AuthContext getSession')
    try {
      console.log('🔧 Debug - Obtendo sessão inicial...')
      const { data: { session }, error } = await supabase.auth.getSession()
      
      if (error) {
        console.error('❌ Erro ao obter sessão:', error)
        // Clear any stale session data if refresh token is invalid
        if (error.message?.includes('Invalid Refresh Token') ||
            error.message?.includes('refresh_token_not_found')) {
          console.log('🔧 Debug - Limpando sessão inválida...')
          await supabase.auth.signOut()
          // Limpar token do portal staff quando a sessão é inválida
          localStorage.removeItem('staff_portal_token')
        }
        console.timeEnd('AuthContext getSession')
        setLoading(false)
        return
      }
      
      console.log('🔧 Debug - Sessão obtida:', session ? 'Usuário logado ✅' : 'Nenhum usuário logado ❌')
      console.timeEnd('AuthContext getSession')
      
      setUser(session?.user ?? null)

      setSession(session ?? null)
      setAccessToken(session?.access_token ?? null)
      
      // Definir loading como false imediatamente após obter a sessão
      // Isso permite que a UI seja renderizada rapidamente
      setLoading(false)
      
      if (session?.user) {
        console.log('🔧 Debug - Usuário encontrado, buscando perfil em paralelo...')
        // Buscar perfil de forma assíncrona, sem bloquear a UI
        fetchProfile(session.user.id).then(profileData => {
          console.log('🔧 Debug - Resultado da busca do perfil:', profileData)
          setProfile(profileData)
        }).catch(error => {
          console.error('❌ Erro na busca assíncrona do perfil:', error)
          setProfile(null)
        })
      } else {
        console.log('🔧 Debug - Nenhum usuário logado, limpando perfil')
        setProfile(null)
      }
    } catch (error) {
      console.error('❌ Erro inesperado durante inicialização:', error)
      console.timeEnd('AuthContext getSession')
      setLoading(false)
    }
  }

  useEffect(() => {
    console.time('AuthContext Full Initialization')
    console.log('🔧 Debug - Iniciando useEffect de autenticação')

    // Executar setup inicial apenas uma vez
    if (isInitialLoad.current) {
      isInitialLoad.current = false
      setupAuth().then(() => {
        console.timeEnd('AuthContext Full Initialization')
        console.log('✅ Inicialização completa')
      })
    }

    console.log('🔧 Debug - Configurando listener de mudanças de autenticação')
    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        try {
          console.log('🔧 Debug - Mudança de estado de autenticação:', _event, session ? 'Usuário logado' : 'Usuário deslogado')

          // Evitar processamento redundante do INITIAL_SESSION se já foi processado
          if (_event === 'INITIAL_SESSION' && !isInitialLoad.current) {
            console.log('🔧 Debug - INITIAL_SESSION ignorado (já processado)')
            return
          }

          setUser(session?.user ?? null)

          setSession(session ?? null)
          setAccessToken(session?.access_token ?? null)

          if (session?.user) {
            console.log('🔧 Debug - Usuário logado, buscando perfil em paralelo...')
            // Buscar perfil de forma assíncrona
            fetchProfile(session.user.id).then(profileData => {
              console.log('🔧 Debug - Resultado da busca do perfil no listener:', profileData)
              setProfile(profileData)
            }).catch(error => {
              console.error('❌ Erro na busca assíncrona do perfil (listener):', error)
              setProfile(null)
            })
          } else {
            console.log('🔧 Debug - Usuário deslogado, limpando perfil')
            setProfile(null)
          }
        } catch (error) {
          console.error('❌ Erro no listener de mudança de autenticação:', error)
        }
      }
    )

    // Session recovery when app returns to foreground
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        console.log('[Auth] App returned to foreground, checking session...')

        try {
          const { data: { session: currentSession }, error } = await supabase.auth.getSession()

          if (error) {
            console.error('[Auth] Error checking session on foreground:', error)

            // If refresh token is invalid, sign out
            if (error.message?.includes('Invalid Refresh Token') ||
                error.message?.includes('refresh_token_not_found')) {
              console.log('[Auth] Invalid refresh token, signing out...')
              await supabase.auth.signOut()
              localStorage.removeItem('staff_portal_token')
            }
            return
          }

          if (currentSession) {
            console.log('[Auth] Session valid, updating state')
            setUser(currentSession.user)
            setSession(currentSession)
            setAccessToken(currentSession.access_token)

            // Refresh profile if user changed
            if (currentSession.user && currentSession.user.id !== user?.id) {
              const profileData = await fetchProfile(currentSession.user.id)
              setProfile(profileData)
            }
          } else if (user) {
            // Session expired but we have a user - clear state
            console.log('[Auth] Session expired, clearing state')
            setUser(null)
            setSession(null)
            setAccessToken(null)
            setProfile(null)
          }
        } catch (error) {
          console.error('[Auth] Unexpected error during foreground check:', error)
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      subscription.unsubscribe()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    console.log('🔧 Debug - Tentando fazer login com:', email)
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) {
      console.error('❌ Erro no login:', error)
      throw error
    }
    console.log('✅ Login realizado com sucesso')
  }

  const signUp = async (email: string, password: string, businessName: string, country?: string, phone?: string, phoneCountry?: string, language?: string) => {
    console.log('🔧 Debug - Tentando criar conta com:', email, 'Nome do negócio:', businessName, 'País:', country, 'Telefone:', phone, 'Idioma:', language)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    })
    if (error) {
      console.error('❌ Erro no cadastro:', error)
      throw error
    }

    console.log('✅ Usuário criado no auth, criando perfil...')

    // Criar perfil na tabela profiles
    if (data.user) {
      const { data: newProfile, error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: data.user.id,
          email: data.user.email!,
          business_name: businessName,
          country: country || 'BR',
          phone: phone || null,
          phone_country: phoneCountry || country || 'BR',
          language: language || 'pt'
        }, { onConflict: 'id' })
        .select()
        .single()
      
      if (profileError) {
        console.error('❌ Erro ao criar perfil:', profileError)
        throw new Error('Erro ao criar perfil do usuário: ' + profileError.message)
      }
      
      console.log('✅ Perfil criado com sucesso')
      
      // Update local profile state immediately
      if (newProfile) {
        setProfile(newProfile)
        
        // Set language immediately after signup
        if (newProfile.language) {
          console.log('🌐 Setting language after signup:', newProfile.language)
          i18n.changeLanguage(newProfile.language)
        }
      }
      
      // Criar automaticamente um membro da equipe para o proprietário
      console.log('🔧 Debug - Criando membro da equipe para o proprietário...')
      const { error: staffError } = await supabase
        .from('staff')
        .insert({
          user_id: data.user.id,
          nome: businessName,
          email: data.user.email!,
          telefone: '',
          funcao: 'Proprietária(o)',
          comissao_percentual: null,
          ativo: true,
          color: getRandomProfessionalColor()
        })
      
      if (staffError) {
        console.error('❌ Erro ao criar membro da equipe:', staffError)
        throw new Error('Erro ao criar membro da equipe: ' + staffError.message)
      }

      console.log('✅ Membro da equipe criado com sucesso')

      // Enviar notificações de novo usuário (não bloqueia o cadastro se falhar)
      console.log('🔧 Debug - Enviando notificações de novo cadastro...')
      try {
        const notifyResponse = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/notify-new-user`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify({
              userId: data.user.id,
              email: data.user.email,
              businessName: businessName
            })
          }
        )

        if (notifyResponse.ok) {
          const result = await notifyResponse.json()
          console.log('✅ Notificações enviadas:', result)
        } else {
          const errorText = await notifyResponse.text()
          console.error('⚠️ Falha ao enviar notificações (não crítico):', errorText)
        }
      } catch (notifyError) {
        console.error('⚠️ Erro ao enviar notificações (não crítico):', notifyError)
      }
    }

    console.log('✅ Cadastro completo realizado com sucesso')
  }

  const signOut = async () => {
    console.log('🔧 Debug - Fazendo logout...')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        // Se a sessão já não existe no servidor, não é um erro crítico
        if (error.message === 'Auth session missing!' ||
            error.message.includes('Session from session_id claim in JWT does not exist')) {
          console.warn('⚠️ Sessão já estava expirada no servidor, limpando estado local')
        } else {
          console.error('❌ Erro no logout:', error)
          throw error
        }
      }
      console.log('✅ Logout realizado com sucesso')
    } catch (error: any) {
      // Tratar outros erros relacionados à sessão
      if (error.message === 'Auth session missing!' ||
          error.message.includes('Session from session_id claim in JWT does not exist')) {
        console.warn('⚠️ Sessão já estava expirada no servidor, limpando estado local')
      } else {
        console.error('❌ Erro inesperado no logout:', error)
        throw error
      }
    } finally {
      // Sempre limpar o estado local, independente do resultado da API
      setUser(null)
      setProfile(null)
      // Limpar token do portal staff ao fazer logout
      localStorage.removeItem('staff_portal_token')
      console.log('✅ Estado local de autenticação limpo')
    }
  }

  const updateProfileName = async (businessName: string) => {
    console.log('🔧 Debug - Atualizando nome do perfil:', businessName)
    if (!user) throw new Error('User not authenticated')

    const { error } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        email: user.email!,
        business_name: businessName,
        updated_at: new Date().toISOString()
      })

    if (error) {
      console.error('❌ Erro ao atualizar perfil:', error)
      throw error
    }

    console.log('✅ Perfil atualizado, buscando dados atualizados...')
    // Update local profile state
    const updatedProfile = await fetchProfile(user.id)
    setProfile(updatedProfile)
  }

  const updateUserPassword = async (password: string) => {
    console.log('🔧 Debug - Atualizando senha do usuário...')
    const { error } = await supabase.auth.updateUser({
      password: password
    })
    if (error) {
      console.error('❌ Erro ao atualizar senha:', error)
      throw error
    }
    console.log('✅ Senha atualizada com sucesso')
  }

  const updateProfileUsername = async (username: string) => {
    console.log('🔧 Debug - Atualizando username do perfil:', username)
    if (!user) throw new Error('User not authenticated')

    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .update({
        username: username,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id)
      .select()
      .single()

    if (error) {
      console.error('[updateProfileUsername] Erro ao atualizar username:', error)
      throw new Error('Erro ao atualizar username: ' + error.message)
    }

    console.log('✅ Username atualizado com sucesso:', updatedProfile)
    // Update local profile state immediately
    setProfile(updatedProfile)
  }

  const updateProfileCountry = async (country: string) => {
    console.log('🔧 Debug - Atualizando país do perfil:', country)
    if (!user) throw new Error('User not authenticated')

    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .update({
        country: country,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id)
      .select()
      .single()

    if (error) {
      console.error('[updateProfileCountry] Erro ao atualizar país:', error)
      
      // Handle case where profile doesn't exist yet
      if (error.code === 'PGRST116' || error.message?.includes('Results contain 0 rows')) {
        console.log('🔧 Debug - Perfil não existe, criando via upsert...')
        
        const { data: upsertedProfile, error: upsertError } = await supabase
          .from('profiles')
          .upsert({
            id: user.id,
            email: user.email!,
            business_name: profile?.business_name || null,
            country: country,
            language: profile?.language || 'pt'
          }, { onConflict: 'id' })
          .select()
          .single()
        
        if (upsertError) {
          console.error('[updateProfileCountry] Erro no upsert:', upsertError)
          throw new Error('Erro ao atualizar país: ' + upsertError.message)
        }
        
        console.log('✅ Perfil criado/atualizado via upsert')
        setProfile(upsertedProfile)
        return
      }
      
      throw new Error('Erro ao atualizar país: ' + error.message)
    }

    console.log('✅ País atualizado com sucesso:', updatedProfile)
    // Update local profile state immediately
    setProfile(updatedProfile)
  }

  const updateProfileLanguage = async (language: string) => {
    console.log('🔧 Debug - Atualizando idioma do perfil:', language)
    if (!user) throw new Error('User not authenticated')

    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .update({
        language: language,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id)
      .select()
      .single()

    if (error) {
      console.error('[updateProfileLanguage] Erro ao atualizar idioma:', error)

      // Handle case where profile doesn't exist yet
      if (error.code === 'PGRST116' || error.message?.includes('Results contain 0 rows')) {
        console.log('🔧 Debug - Perfil não existe, criando via upsert...')

        const { data: upsertedProfile, error: upsertError } = await supabase
          .from('profiles')
          .upsert({
            id: user.id,
            email: user.email!,
            business_name: profile?.business_name || null,
            country: profile?.country || null,
            language: language
          }, { onConflict: 'id' })
          .select()
          .single()

        if (upsertError) {
          console.error('[updateProfileLanguage] Erro no upsert:', upsertError)
          throw new Error('Erro ao atualizar idioma: ' + upsertError.message)
        }

        console.log('✅ Perfil criado/atualizado via upsert')
        setProfile(upsertedProfile)
        i18n.changeLanguage(language)
        return
      }

      throw new Error('Erro ao atualizar idioma: ' + error.message)
    }

    console.log('✅ Idioma atualizado com sucesso:', updatedProfile)
    // Update local profile state and change language immediately
    setProfile(updatedProfile)
    i18n.changeLanguage(language)
  }

  const updateProfilePhone = async (phone: string, phoneCountry: string) => {
    console.log('🔧 Debug - Atualizando telefone do perfil:', phone, phoneCountry)
    if (!user) throw new Error('User not authenticated')

    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .update({
        phone: phone,
        phone_country: phoneCountry,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id)
      .select()
      .single()

    if (error) {
      console.error('[updateProfilePhone] Erro ao atualizar telefone:', error)
      throw new Error('Erro ao atualizar telefone: ' + error.message)
    }

    console.log('✅ Telefone atualizado com sucesso:', updatedProfile)
    setProfile(updatedProfile)
  }

  const updateAgendaViewHours = async (startHour: number, endHour: number) => {
    console.log('🔧 Debug - Atualizando horários de visualização da agenda:', startHour, endHour)
    if (!user) throw new Error('User not authenticated')

    // Validação
    if (endHour <= startHour) {
      throw new Error('O horário final deve ser maior que o horário inicial')
    }

    if (startHour < 0 || startHour > 23 || endHour < 0 || endHour > 23) {
      throw new Error('Os horários devem estar entre 0 e 23')
    }

    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .update({
        agenda_view_start_hour: startHour,
        agenda_view_end_hour: endHour,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id)
      .select()
      .single()

    if (error) {
      console.error('[updateAgendaViewHours] Erro ao atualizar horários:', error)
      throw new Error('Erro ao atualizar horários: ' + error.message)
    }

    console.log('✅ Horários de visualização atualizados com sucesso:', updatedProfile)
    // Update local profile state immediately
    setProfile(updatedProfile)
  }

  const refreshProfile = async () => {
    console.log('🔧 Debug - Recarregando perfil...')
    if (!user) throw new Error('User not authenticated')

    const updatedProfile = await fetchProfile(user.id)
    setProfile(updatedProfile)
    console.log('✅ Perfil recarregado com sucesso:', updatedProfile)
  }

  const value = {
    user,
    profile,
    session,
    accessToken,
    loading,
    signIn,
    signUp,
    signOut,
    updateProfileName,
    updateProfileUsername,
    updateUserPassword,
    updateProfileCountry,
    updateProfileLanguage,
    updateProfilePhone,
    updateAgendaViewHours,
    refreshProfile,
  }
  
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}