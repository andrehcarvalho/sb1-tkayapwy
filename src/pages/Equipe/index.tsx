import React, { useState, useEffect, useMemo } from 'react'
import { UserCheck, Plus, Edit, UserX, Mail, Phone, Briefcase, Percent, Link2, ExternalLink, Key } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { StaffModal } from '../../components/Equipe/StaffModal'
import { PasswordConfirmModal } from '../../components/Common/PasswordConfirmModal'
import { StaffPortalLinkModal } from '../../components/Equipe/StaffPortalLinkModal'
import { StaffPortalPinModal } from '../../components/Equipe/StaffPortalPinModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { capitalizeWords } from '../../utils/stringUtils'

interface StaffMember {
  id: string
  nome: string
  email: string
  telefone: string
  funcao: string
  comissao_percentual: number | null
  ativo: boolean
  color?: string
  created_at: string
  updated_at: string
}

export const Equipe: React.FC = () => {
  const { user } = useAuth()
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null)
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false)
  const [staffToDeactivate, setStaffToDeactivate] = useState<{ id: string; name: string; currentStatus: boolean } | null>(null)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isPortalLinkModalOpen, setIsPortalLinkModalOpen] = useState(false)
  const [isChangePinModalOpen, setIsChangePinModalOpen] = useState(false)
  const [portalData, setPortalData] = useState<{ staffId: string; staffName: string; token: string; pin: string } | null>(null)

  // Calculate used colors (excluding the currently editing staff member)
  const usedColors = useMemo(() => {
    return staffMembers
      .filter(staff => staff.id !== selectedStaff?.id) // Exclude current staff being edited
      .map(staff => staff.color)
      .filter(Boolean) as string[]
  }, [staffMembers, selectedStaff])

  const fetchStaffMembers = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error

      setStaffMembers(data || [])
    } catch (error: any) {
      console.error('Erro ao buscar equipe:', error)
      setErrorMessage('Erro ao carregar equipe: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStaffMembers()
  }, [user])

  const openModal = (staffMember?: StaffMember) => {
    setSelectedStaff(staffMember || null)
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedStaff(null)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const handleSaveStaff = async (
    staffData: Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>,
    selectedServiceIds: string[]
  ) => {
    if (!user) throw new Error('Usuário não autenticado')

    const payload = {
      ...staffData,
      nome: capitalizeWords((staffData.nome || '').trim()),
      user_id: user.id,
    }

    // Insert staff member
    const { data: newStaff, error: staffError } = await supabase
      .from('staff')
      .insert(payload)
      .select()
      .single()

    if (staffError) throw staffError

    // Insert service authorizations
    if (selectedServiceIds.length > 0) {
      const authorizations = selectedServiceIds.map(serviceId => ({
        user_id: user.id,
        staff_id: newStaff.id,
        service_id: serviceId
      }))

      const { error: servicesError } = await supabase
        .from('staff_services')
        .insert(authorizations)

      if (servicesError) throw servicesError
    }

    await fetchStaffMembers()
    showSuccessMessage('Profissional adicionado com sucesso!')
  }
  
  const handleUpdateStaff = async (
    id: string,
    staffData: Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>,
    selectedServiceIds: string[]
  ) => {
    if (!user) throw new Error('Usuário não autenticado')

    const payload = {
      ...staffData,
      nome: capitalizeWords((staffData.nome || '').trim()),
      updated_at: new Date().toISOString(),
    }

    // Update staff member
    const { error: staffError } = await supabase
      .from('staff')
      .update(payload)
      .eq('id', id)

    if (staffError) throw staffError

    // Delete existing service authorizations
    const { error: deleteError } = await supabase
      .from('staff_services')
      .delete()
      .eq('staff_id', id)

    if (deleteError) throw deleteError

    // Insert new service authorizations
    if (selectedServiceIds.length > 0) {
      const authorizations = selectedServiceIds.map(serviceId => ({
        user_id: user.id,
        staff_id: id,
        service_id: serviceId
      }))

      const { error: servicesError } = await supabase
        .from('staff_services')
        .insert(authorizations)

      if (servicesError) throw servicesError
    }

    await fetchStaffMembers()
    showSuccessMessage('Profissional atualizado com sucesso!')
  }

  const handleDeactivateStaff = (id: string, currentStatus: boolean) => {
    const staff = staffMembers.find(s => s.id === id)
    if (!staff) return

    setStaffToDeactivate({ 
      id, 
      name: staff.nome,
      currentStatus 
    })
    setShowPasswordConfirmModal(true)
  }

  const confirmDeactivateStaff = async () => {
    if (!staffToDeactivate) return

    try {
      const newStatus = !staffToDeactivate.currentStatus
      const { error } = await supabase
        .from('staff')
        .update({ 
          ativo: newStatus,
          updated_at: new Date().toISOString() 
        })
        .eq('id', staffToDeactivate.id)

      if (error) throw error

      await fetchStaffMembers()
      
      if (newStatus) {
        showSuccessMessage('Profissional ativado com sucesso!')
      } else {
        showSuccessMessage('Profissional desativado com sucesso!')
      }
    } catch (error: any) {
      console.error('Erro ao alterar status:', error)
      setErrorMessage('Erro ao alterar status do profissional: ' + error.message)
    } finally {
      setShowPasswordConfirmModal(false)
      setStaffToDeactivate(null)
    }
  }

  const handleGetPortalLink = async (staff: StaffMember) => {
    try {
      // Usar a função RPC para obter ou criar acesso ao portal
      const { data, error } = await supabase.rpc('staff_portal_upsert_access', {
        p_staff_id: staff.id,
        p_pin: null // Não alterar o PIN existente
      })

      if (error) throw error

      // A função retorna um array com um objeto
      if (!data || data.length === 0 || !data[0].token) {
        throw new Error('Erro ao obter dados do portal')
      }

      const result = data[0]
      // Se retornou um PIN, usar ele (novo acesso criado)
      // Se não retornou PIN, significa que já existia e está mascarado
      const pin = result.pin || '******'

      setPortalData({
        staffId: staff.id,
        staffName: staff.nome,
        token: result.token,
        pin
      })
      setIsPortalLinkModalOpen(true)
    } catch (error: any) {
      console.error('Erro ao gerar link do portal:', error)
      setErrorMessage('Erro ao gerar link: ' + error.message)
    }
  }

  const handleChangePIN = async (staff: StaffMember) => {
    try {
      // Usar a função RPC para garantir que existe acesso ao portal
      // Se não existir, ela cria automaticamente
      const { data, error } = await supabase.rpc('staff_portal_upsert_access', {
        p_staff_id: staff.id,
        p_pin: null // Não alterar o PIN ainda, só garantir que existe
      })

      if (error) throw error

      // A função retorna um array com um objeto
      if (!data || data.length === 0 || !data[0].token) {
        throw new Error('Erro ao criar acesso ao portal')
      }

      setPortalData({
        staffId: staff.id,
        staffName: staff.nome,
        token: data[0].token,
        pin: '' // Não precisamos do PIN atual aqui
      })
      setIsChangePinModalOpen(true)
    } catch (error: any) {
      console.error('Erro ao carregar dados do portal:', error)
      setErrorMessage('Erro ao carregar dados: ' + error.message)
    }
  }

  const handleOpenPortal = async (staff: StaffMember) => {
    try {
      // Usar a função RPC para obter o token (ela verifica permissões automaticamente)
      const { data, error } = await supabase.rpc('staff_portal_upsert_access', {
        p_staff_id: staff.id,
        p_pin: null
      })

      if (error) throw error

      // A função retorna um array com um objeto
      if (!data || data.length === 0 || !data[0].token) {
        setErrorMessage('Este profissional não possui um link do portal gerado ainda.')
        return
      }

      const url = window.location.origin + '/portal/' + data[0].token
      window.open(url, '_blank')
    } catch (error: any) {
      console.error('Erro ao abrir portal:', error)
      setErrorMessage('Erro ao abrir portal: ' + error.message)
    }
  }

  const handleSavePIN = async (staffId: string, newPin: string) => {
    try {
      // Usar a função correta para atualizar o PIN
      const { data, error } = await supabase.rpc('staff_portal_update_pin', {
        p_staff_id: staffId,
        p_new_pin: newPin
      })

      if (error) throw error

      // A função retorna um booleano de sucesso
      if (!data || (Array.isArray(data) && data.length === 0)) {
        throw new Error('Erro ao atualizar PIN')
      }

      showSuccessMessage('PIN alterado com sucesso!')
      setIsChangePinModalOpen(false)
      setPortalData(null)
    } catch (error: any) {
      console.error('Erro ao salvar PIN:', error)
      throw new Error('Erro ao salvar PIN: ' + error.message)
    }
  }

  const activeStaff = staffMembers.filter(s => s.ativo)
  const inactiveStaff = staffMembers.filter(s => !s.ativo)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Equipe</h1>
          <p className="mt-2 text-gray-600">
            Gerencie os profissionais da sua equipe
          </p>
        </div>
        <Button onClick={() => openModal()} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" />
          <span>Novo Profissional</span>
        </Button>
      </div>

      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-50 p-3 rounded-lg">
              <UserCheck className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total de Profissionais</p>
              <p className="text-2xl font-bold text-gray-900">{staffMembers.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="bg-green-50 p-3 rounded-lg">
              <UserCheck className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Profissionais Ativos</p>
              <p className="text-2xl font-bold text-gray-900">{activeStaff.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="bg-gray-50 p-3 rounded-lg">
              <UserX className="h-6 w-6 text-gray-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Profissionais Inativos</p>
              <p className="text-2xl font-bold text-gray-900">{inactiveStaff.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Carregando equipe...</span>
          </div>
        ) : staffMembers.length === 0 ? (
          <div className="text-center py-12">
            <UserCheck className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum profissional cadastrado</h3>
            <p className="text-gray-500 mb-4">
              Comece adicionando o primeiro membro da sua equipe.
            </p>
            <Button onClick={() => openModal()}>Adicionar Profissional</Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Profissional
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contato
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Função
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Comissão
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {staffMembers.map((staff) => (
                  <tr key={staff.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div 
                          className="h-10 w-10 rounded-full border-2 border-gray-300"
                          style={{ backgroundColor: staff.color }}
                        />
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">{staff.nome}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        {staff.email && (
                          <div className="flex items-center text-sm text-gray-500">
                            <Mail className="h-3 w-3 mr-1" />
                            {staff.email}
                          </div>
                        )}
                        {staff.telefone && (
                          <div className="flex items-center text-sm text-gray-500">
                            <Phone className="h-3 w-3 mr-1" />
                            {staff.telefone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-sm text-gray-900">
                        <Briefcase className="h-3 w-3 mr-1 text-gray-400" />
                        {staff.funcao}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-sm text-gray-900">
                        <Percent className="h-3 w-3 mr-1 text-gray-400" />
                        {staff.comissao_percentual !== null 
                          ? staff.comissao_percentual.toFixed(2) + '%'
                          : '-'
                        }
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={
                        'px-2 inline-flex text-xs leading-5 font-semibold rounded-full ' +
                        (staff.ativo 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800')
                      }>
                        {staff.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openModal(staff)}
                          className="flex items-center space-x-1"
                        >
                          <Edit className="h-3 w-3" />
                          <span>Editar</span>
                        </Button>

                        {staff.ativo && (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleGetPortalLink(staff)}
                              className="flex items-center space-x-1"
                              title="Gerar link do portal do profissional"
                            >
                              <Link2 className="h-3 w-3" />
                              <span>Portal</span>
                            </Button>

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleChangePIN(staff)}
                              className="flex items-center space-x-1"
                              title="Alterar PIN de acesso"
                            >
                              <Key className="h-3 w-3" />
                              <span>Alterar PIN</span>
                            </Button>

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenPortal(staff)}
                              className="flex items-center space-x-1"
                              title="Abrir o portal em uma nova aba"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Abrir</span>
                            </Button>
                          </>
                        )}
                    
                        <Button
                          variant={staff.ativo ? 'danger' : 'secondary'}
                          size="sm"
                          onClick={() => handleDeactivateStaff(staff.id, staff.ativo)}
                          className="flex items-center space-x-1"
                        >
                          <UserX className="h-3 w-3" />
                          <span>{staff.ativo ? 'Desativar' : 'Ativar'}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Staff Modal - now receives usedColors */}
      <StaffModal
        isOpen={isModalOpen}
        onClose={closeModal}
        staffMember={selectedStaff}
        onSave={handleSaveStaff}
        onUpdate={handleUpdateStaff}
        usedColors={usedColors}
      />

      {/* Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={showPasswordConfirmModal}
        onClose={() => {
          setShowPasswordConfirmModal(false)
          setStaffToDeactivate(null)
        }}
        onConfirm={confirmDeactivateStaff}
        title={staffToDeactivate?.currentStatus ? 'Desativar Profissional' : 'Ativar Profissional'}
        message={
          staffToDeactivate?.currentStatus
            ? 'Tem certeza que deseja desativar ' + (staffToDeactivate?.name || 'este profissional') + '? Ele não poderá mais ser atribuído a novos agendamentos.'
            : 'Tem certeza que deseja ativar ' + (staffToDeactivate?.name || 'este profissional') + '?'
        }
      />

      {/* Portal Link Modal */}
      {portalData && (
        <StaffPortalLinkModal
          isOpen={isPortalLinkModalOpen}
          onClose={() => {
            setIsPortalLinkModalOpen(false)
            setPortalData(null)
          }}
          staffName={portalData.staffName}
          portalLink={window.location.origin + '/portal/' + portalData.token}
          pin={portalData.pin}
        />
      )}

      {/* Change PIN Modal */}
      {portalData && (
        <StaffPortalPinModal
          isOpen={isChangePinModalOpen}
          onClose={() => {
            setIsChangePinModalOpen(false)
            setPortalData(null)
          }}
          staffName={portalData.staffName}
          staffId={portalData.staffId}
          onConfirm={handleSavePIN}
        />
      )}
    </div>
  )
}
