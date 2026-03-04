import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Calendar as CalendarIcon, Clock, ArrowLeft, ArrowRight, User, Phone, CheckCircle, AlertCircle, Scissors, CreditCard as Edit } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { supabase } from '../../lib/supabase'
import { 
  getAvailableTimeSlots, 
  formatDuration,
  formatDateForDB,
  formatLocalDate,
  formatDateForDisplay,
  addMinutesToTime,
} from '../../utils/timeUtils'
import { getBookingDraft, updateBookingDraft, clearBookingDraft, BookingDraft, calculateTotals } from '../../utils/bookingDraftUtils'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { getPublicSupabase, resolveUsernameToUserId } from '../../lib/supabasePublic'
import { capitalizeWords } from '../../utils/stringUtils'

interface SelectedService {
  id: string
  name: string
  duration_minutes: number
  price: number
  preco_variavel: boolean
  category: string
}

interface ExistingAppointment {
  start_time: string
  end_time: string
}

interface StaffMember {
  id: string
  nome: string
  ativo: boolean
}

export const AgendamentoPublicoCalendario: React.FC = () => {
  const { salonId: identifier } = useParams<{ salonId: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [salonId, setSalonId] = useState<string | null>(null)
  const [resolving, setResolving] = useState(true)

  // States
  const [selectedServices, setSelectedServices] = useState<SelectedService[]>([])
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string>('')
  const [selectedProfessionalName, setSelectedProfessionalName] = useState<string>('')
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [salonInfo, setSalonInfo] = useState<{ business_name: string; country: string } | null>(null)
  const [salonCountry, setSalonCountry] = useState<string>('BR')
  const [selectedDate, setSelectedDate] = useState<string | null>(null) // Store as ISO string
  const [selectedTime, setSelectedTime] = useState<string>('')
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([])
  const [allAvailableDaysData, setAllAvailableDaysData] = useState<Array<{ date: string; availableSlots: string[] }>>([]);
  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [currentMonthView, setCurrentMonthView] = useState(new Date()); // For calendar navigation
  const [loading, setLoading] = useState(false)
  const [loadingTimeSlots, setLoadingTimeSlots] = useState(false)
  const [loadingProfessionalData, setLoadingProfessionalData] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState<'date' | 'time' | 'checkout'>('date')
  const [hasUserSelectedDate, setHasUserSelectedDate] = useState(false) // Track if user actively selected a date

  // Resolve username to user_id
  useEffect(() => {
    if (!identifier) {
      setResolving(false)
      setError('Salão não encontrado')
      return
    }

    ;(async () => {
      try {
        const resolvedId = await resolveUsernameToUserId(identifier)
        if (resolvedId) {
          setSalonId(resolvedId)
        } else {
          setError('Salão não encontrado')
        }
      } catch (err) {
        console.error('Error resolving username:', err)
        setError('Erro ao carregar informações do salão')
      } finally {
        setResolving(false)
      }
    })()
  }, [identifier])

  // === Duração total (soma dos serviços selecionados ou do draft) ===
  const draft = React.useMemo(() => getBookingDraft(), [])
  
  const serviceDurationMinutes = React.useMemo(() => {
    // Se já temos serviços no estado, soma os minutos deles
    if (selectedServices && selectedServices.length > 0) {
      return selectedServices.reduce((acc, s) => acc + safeNumber(s.duration_minutes), 0)
    }
    // Fallback: usar o draft reidratado
    const totals = calculateTotals(draft?.selectedServices ?? [])
    return safeNumber(draft?.totalDuration ?? totals.totalDuration ?? 0)
  }, [selectedServices, draft])

  // Load booking draft from sessionStorage
  useEffect(() => {
    // Wait until salonId is resolved before validating
    if (!salonId) {
      console.log('⏳ Waiting for salon ID to be resolved...')
      return
    }

    const bookingDraft = getBookingDraft()

    if (!bookingDraft || !bookingDraft.selectedServices || bookingDraft.selectedServices.length === 0) {
      console.log('❌ No booking draft found or no services selected, redirecting to service selection')
      navigate(`/book/${identifier}`)
      return
    }

    if (bookingDraft.salonId !== salonId) {
      console.log('❌ Salon ID mismatch in booking draft, redirecting', {
        draftSalonId: bookingDraft.salonId,
        currentSalonId: salonId
      })
      navigate(`/book/${identifier}`)
      return
    }

    if (!bookingDraft.selectedProfessionalId) {
      console.log('❌ No professional selected in booking draft, redirecting to service selection')
      navigate(`/book/${identifier}`)
      return
    }

    console.log('✅ Booking draft validated successfully', {
      salonId,
      draftSalonId: bookingDraft.salonId
    })

    // Re-hydrate state from booking draft
    setSelectedServices(bookingDraft.selectedServices)
    setSelectedProfessionalId(bookingDraft.selectedProfessionalId)

    // Re-hydrate professional name from draft
    if (bookingDraft.selectedProfessionalName) {
      setSelectedProfessionalName(bookingDraft.selectedProfessionalName)
    }

    if (bookingDraft.selectedDate) {
      setSelectedDate(bookingDraft.selectedDate)
      setHasUserSelectedDate(true) // User had previously selected a date
      setStep('time')
      // We will fetch all days, then filter for the selected date
      // fetchAvailableTimeSlots(new Date(bookingDraft.selectedDate), bookingDraft.selectedProfessionalId)
    }

    if (bookingDraft.selectedTime) {
      setSelectedTime(bookingDraft.selectedTime)
      setStep('checkout')
    }

    if (bookingDraft.clientName) {
      setClientName(bookingDraft.clientName)
    }

    if (bookingDraft.clientPhone) {
      setClientPhone(bookingDraft.clientPhone)
    }

    console.log('🔄 Re-hydrated booking state from draft:', {
      services: bookingDraft.selectedServices.length,
      professionalId: bookingDraft.selectedProfessionalId,
      professionalName: bookingDraft.selectedProfessionalName,
      date: bookingDraft.selectedDate,
      time: bookingDraft.selectedTime,
      step: bookingDraft.selectedTime ? 'checkout' : bookingDraft.selectedDate ? 'time' : 'date'
    })

    // Fetch all available slots for a wider range when component mounts
    if (bookingDraft.selectedProfessionalId) {
      fetchAvailableTimeSlots(new Date(), bookingDraft.selectedProfessionalId, -1); // Fetch all days from today
    }
  }, [salonId, navigate, identifier])

  // Fetch salon information
  useEffect(() => {
    const fetchSalonInfo = async () => {
      if (!salonId) return

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('business_name, country, email')
          .eq('id', salonId)
          .maybeSingle()

        if (error) throw error
        if (!data) {
          setError('Salão não encontrado')
          return
        }
        setSalonInfo(data)
        setSalonCountry(data.country || 'BR')
      } catch (error: any) {
        console.error('Erro ao buscar informações do salão:', error)
        setError('Salão não encontrado')
      }
    }

    const fetchStaffMembers = async () => {
      if (!salonId) return

      try {
        const { data, error } = await supabase
          .from('staff')
          .select('id, nome, ativo')
          .eq('user_id', salonId)
          .eq('ativo', true)
          .order('nome', { ascending: true })

        if (error) throw error
        setStaffMembers(data || [])
      } catch (error: any) {
        console.error('Erro ao buscar profissionais:', error)
      }
    }
    if (salonId) {
      fetchSalonInfo()
      fetchStaffMembers()
    }
  }, [salonId])

  // Update professional name when professional ID is set
  useEffect(() => {
    if (!selectedProfessionalId) return

    // sempre que trocar o profissional, reinicia o fluxo de escolha
    setAvailableTimeSlots([]) // limpa slots visuais
    setSelectedTime('') // limpa horário
    setStep('date') // força escolher data novamente
    
    // reforça a limpeza no draft (em caso de reidratação antiga)
    updateBookingDraft({ selectedTime: null })
  }, [selectedProfessionalId])

  // Coerência ao montar/atualizar - Fallback para sincronização do nome
  useEffect(() => {
    if (!selectedProfessionalId || staffMembers.length === 0) return

    // Set loading state if name is missing
    if (!selectedProfessionalName || selectedProfessionalName.trim() === '') {
      setLoadingProfessionalData(true)
    }

    if (selectedProfessionalId !== 'any') {
      const prof = staffMembers.find(s => s.id === selectedProfessionalId)
      if (!prof) {
        setSelectedProfessionalId('')
        setSelectedProfessionalName('')
        setLoadingProfessionalData(false)
        setError('O profissional selecionado não está mais disponível. Por favor, selecione um profissional novamente.')
        console.warn('[CALENDÁRIO] Profissional inválido. Resetando seleção.')

        // Reset data/hora e exige seleção
        setSelectedDate(null)
        setSelectedTime('')
        setStep('date')

        // Clear invalid professional from booking draft
        updateBookingDraft({ selectedProfessionalId: null, selectedProfessionalName: null, selectedDate: null, selectedTime: null })
        return
      }
      if (selectedProfessionalName !== prof.nome) {
        setSelectedProfessionalName(prof.nome)
        updateBookingDraft({ selectedProfessionalName: prof.nome })
        setLoadingProfessionalData(false)
        console.log('✅ Professional validated and name synchronized:', { professionalId: selectedProfessionalId, professionalName: prof.nome })
      } else {
        setLoadingProfessionalData(false)
      }
    } else { // selectedProfessionalId === 'any'
      if (selectedProfessionalName !== 'Qualquer profissional') {
        setSelectedProfessionalName('Qualquer profissional')
        updateBookingDraft({ selectedProfessionalName: 'Qualquer profissional' })
      }
      setLoadingProfessionalData(false)
    }
  }, [selectedProfessionalId, selectedProfessionalName, staffMembers])

  // Validate professional when staff members are loaded
  useEffect(() => {
    if (staffMembers.length > 0 && selectedProfessionalId && selectedProfessionalId !== 'any') {
      const professional = staffMembers.find(s => s.id === selectedProfessionalId && s.ativo)
      if (!professional) {
        console.warn('⚠️ Professional from booking draft is no longer active:', {
          draftProfessionalId: selectedProfessionalId,
          activeStaff: staffMembers.map(s => ({ id: s.id, nome: s.nome }))
        })
        
        // Clear invalid professional selection
        setSelectedProfessionalId('')
        setSelectedProfessionalName('')
        setError('O profissional selecionado não está mais disponível. Por favor, selecione um profissional novamente.')
        
        // Clear from booking draft
          updateBookingDraft({
            selectedProfessionalId: null,
            selectedDate: null,
            selectedTime: null
          })
          
          // Reset to date selection step
          setStep('date')
          setSelectedDate(null)
          setSelectedTime('')
        }
      }
  }, [selectedProfessionalId, staffMembers])

  // Validate professional when staff members are loaded
  useEffect(() => {
    if (staffMembers.length > 0 && selectedProfessionalId && selectedProfessionalId !== 'any') {
      const professional = staffMembers.find(s => s.id === selectedProfessionalId)
      if (!professional) {
        console.warn('⚠️ Professional from booking draft is no longer active:', {
          draftProfessionalId: selectedProfessionalId,
          activeStaff: staffMembers.map(s => ({ id: s.id, nome: s.nome }))
        })
        
        // Clear invalid professional selection
        setSelectedProfessionalId('')
        setSelectedProfessionalName('')
        setError('O profissional selecionado não está mais disponível. Por favor, volte e selecione um profissional novamente.')
        
        // Clear from booking draft
        updateBookingDraft({
          selectedProfessionalId: null,
          selectedDate: null,
          selectedTime: null
        })
        
        // Force user to go back to service selection
        setTimeout(() => {
          navigate(`/book/${identifier}`)
        }, 3000)
      }
    }
  }, [staffMembers, selectedProfessionalId, salonId, navigate])

  // Calculate totals
  const getTotalDuration = () => {
    return selectedServices.reduce((total, service) => total + service.duration_minutes, 0)
  }

  const getTotalPrice = () => {
    const hasVariablePrice = selectedServices.some(s => s.preco_variavel)
    if (hasVariablePrice) {
      return null // Will show "A confirmar"
    }
    return selectedServices.reduce((total, service) => total + service.price, 0)
  }

  // Fetch available time slots for selected date
  const fetchAvailableTimeSlots = async (date: Date, professionalId: string, daysAhead: number = 1) => {
    if (!salonId || !professionalId) return

    setLoadingTimeSlots(true)
    setError('')

    console.log('🧭 Fetching slots for', {
      professionalId,
      professionalName: professionalId === 'any' ? 'Qualquer' : (staffMembers.find(s => s.id === professionalId)?.nome || 'desconhecido'),
      date: formatLocalDate(date),
      serviceDurationMinutes
    })
    try {
      const dateStr = formatLocalDate(date)
      
      console.log('🔧 Debug - Calling get-available-slots Edge Function with:', {
        salonId,
        professionalId: professionalId === 'any' ? null : professionalId, // Send null for 'any'
        professionalName: professionalId === 'any' ? 'Qualquer profissional' : selectedProfessionalName,
        date: dateStr,
        serviceDurationMinutes,
        daysAhead: daysAhead // Pass daysAhead to the function
      })
      
      // Call Edge Function to get available slots using direct fetch
      const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-available-slots`
      
      const body = {
        salonId,
        professionalId: professionalId === 'any' ? null : professionalId,
        date: dateStr,
        serviceDurationMinutes,                  // <— usa o memo
        daysAhead
      }
      
      console.log('[EF call]', fnUrl, body)
      
      const resp = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY!}`,
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY!,
        },
        body: JSON.stringify(body),
      })
      
      if (!resp.ok) {
        const text = await resp.text().catch(() => '')
        throw new Error(`HTTP ${resp.status}: ${text || 'Edge Function HTTP error'}`)
      }
      
      const result = await resp.json()
      
      if (!result || !result.success) {
        console.error('❌ Edge Function returned error:', result)
        throw new Error(result?.error || 'Erro desconhecido ao buscar horários')
      }
      
      // Store all available days data
      const days = result.days ?? [{ date: dateStr, availableSlots: result.availableSlots ?? [] }]
      setAllAvailableDaysData(days);

      // Filter slots for the initially selected date (or the first date in the response)
      const currentDayData = days.find((day: any) => day.date === formatLocalDate(date));
      const slots = (currentDayData?.availableSlots || [])
        .filter((slot: any) => slot.available) // Only show truly available slots
        .map((slot: any) => slot.time);

      setAvailableTimeSlots(slots);

      // If no slots for the current day, show error ONLY if user already selected a date
      if (slots.length === 0 && hasUserSelectedDate) {
        setError('Não há horários disponíveis para esta data. Tente outra data.')
      }

      console.log('✅ Available slots fetched via Edge Function:', slots.length, 'slots')
    } catch (error: any) {
      console.error('Erro ao buscar horários disponíveis:', error)
      setError('Erro ao carregar horários disponíveis')
    } finally {
      setLoadingTimeSlots(false)
    }
  }

  // Recalcula/atualiza slots quando mudar profissional, data ou duração total
  useEffect(() => {
    console.log('Efeito slots rodando', { selectedProfessionalId, selectedDate })
    if (!selectedProfessionalId) return
    if (!selectedDate) return
    fetchAvailableTimeSlots(new Date(selectedDate), selectedProfessionalId, -1)
  }, [selectedProfessionalId, selectedDate, serviceDurationMinutes])

  // Handle date selection
  const handleDateSelect = (date: string) => {
    const selectedDateObj = new Date(date + 'T00:00:00'); // Convert to Date object for consistency

    if (isDateInPast(selectedDateObj)) {
      setError('Não é possível agendar em datas passadas.');
      return;
    }
    if (!selectedProfessionalId) {
      setError('Selecione um profissional primeiro')
      return
    }

    // Mark that user has actively selected a date
    setHasUserSelectedDate(true)

    setSelectedDate(date)
    setSelectedTime('')
    setStep('time') // Move to time selection step
    
    // Update booking draft
    updateBookingDraft({
      selectedDate: date,
      selectedTime: null // Clear time when date changes
    })

    // Update available time slots for the newly selected date
    const currentDayData = allAvailableDaysData.find(day => day.date === date);
    const slots = (currentDayData?.availableSlots || []).filter((slot: any) => slot.available).map((slot: any) => slot.time);
    setAvailableTimeSlots(slots);
    
  }

  // Handle time selection
  const handleTimeSelect = (time: string) => {
    setSelectedTime(time)
    setStep('checkout')
    
    // Update booking draft
    updateBookingDraft({
      selectedTime: time
    })
  }

  // Handle client data changes
  const handleClientDataChange = (field: 'clientName' | 'clientPhone', value: string) => {
    if (field === 'clientName') {
      const formattedName = capitalizeWords(value)
      setClientName(formattedName)
      updateBookingDraft({ clientName: formattedName })
    } else {
      setClientPhone(value)
      updateBookingDraft({ clientPhone: value })
    }
  }

  // Handle internal navigation (within step 2)
  const handleInternalBack = () => {
    if (step === 'checkout') {
      setStep('time')
    } else if (step === 'time') {
      setStep('date')
      setSelectedTime('')
      setError('') // Clear error when going back to date selection
      updateBookingDraft({ selectedTime: null })
    }
  }

  // Handle navigation back to services (step 1)
  const handleBackToServices = () => {
    navigate(`/book/${identifier}`)
  }

  // Handle booking confirmation
  const handleConfirmBooking = async () => { // Renamed from handleConfirmBooking
    if (!selectedDate || !selectedTime || !clientName.trim() || !clientPhone.trim() || !salonInfo || !selectedProfessionalId) {
      setError('Preencha todos os campos obrigatórios')
      return
    }

    // Validate professional name is available
    if (!selectedProfessionalName || selectedProfessionalName.trim() === '') {
      console.error('❌ Professional name is missing:', {
        selectedProfessionalId,
        selectedProfessionalName,
        staffMembers: staffMembers.map(s => ({ id: s.id, nome: s.nome }))
      })
      setError('Erro ao carregar dados do profissional. Por favor, volte e selecione o profissional novamente.')
      return
    }

    setLoading(true)
    setError('')

    try {
      // Calculate total duration and end time
      const totalDuration = serviceDurationMinutes
      // const calculatedEndTime = addMinutesToTime(selectedTime, totalDuration) // Not directly used here, but good for context

      // Final conflict check using Edge Function (more reliable than frontend check)
      const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-available-slots`
      
      const conflictCheckBody = {
        salonId,
        professionalId: selectedProfessionalId === 'any' ? null : selectedProfessionalId,
        date: selectedDate,
        serviceDurationMinutes
      }
      
      const conflictResp = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY!}`,
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY!,
        },
        body: JSON.stringify(conflictCheckBody),
      })
      
      if (!conflictResp.ok) {
        console.error('❌ Error checking final conflict: HTTP', conflictResp.status);
        setError('Erro ao verificar disponibilidade final. Tente novamente.')
        setLoading(false)
        return
      }
      
      const conflictCheck = await conflictResp.json()
      
      if (!conflictCheck || !conflictCheck.success) {
        setError('Erro ao verificar disponibilidade final.')
        setLoading(false)
        return
      }

      // Find the specific day's slots from the response
      const conflictDays = conflictCheck.days ?? [{ date: selectedDate, availableSlots: conflictCheck.availableSlots ?? [] }]
      const currentDayData = conflictDays.find((day: any) => day.date === selectedDate);
      const availableTimes = (currentDayData?.availableSlots || []).filter((s: any) => s.available).map((s: any) => s.time);

      const isTimeStillAvailable = availableTimes.includes(selectedTime)
      
      console.log('🔧 Debug - Final availability check:', {
        selectedTime,
        availableTimes,
        isTimeStillAvailable,
        professionalId: selectedProfessionalId,
        professionalName: selectedProfessionalName
      })

      if (!isTimeStillAvailable) {
        setError('Este horário não está mais disponível. Por favor, escolha outro horário.')
        setLoading(false)
        return
      }

      // Prepare data to send to the Edge Function
      const bookingData = {
        salonId,
        clientName: capitalizeWords(clientName.trim()),
        clientPhone: clientPhone.trim(),
        selectedServices,
        selectedProfessionalId: selectedProfessionalId === 'any' ? null : selectedProfessionalId,
        selectedProfessionalName: selectedProfessionalId === 'any' ? 'Qualquer profissional' : selectedProfessionalName,
        selectedDate: formatLocalDate(selectedDate),
        selectedTime,
        totalDuration,
        totalPrice: getTotalPrice(),
        salonCountry
      }

      console.log('🔧 Debug - Enviando dados para Edge Function:', bookingData)
      console.log('🔍 Validação de campos obrigatórios:', {
        salonId: !!bookingData.salonId,
        clientName: !!bookingData.clientName,
        clientPhone: !!bookingData.clientPhone,
        selectedServices: bookingData.selectedServices.length,
        selectedProfessionalName: !!bookingData.selectedProfessionalName,
        selectedDate: !!bookingData.selectedDate,
        selectedTime: !!bookingData.selectedTime,
        totalDuration: !!bookingData.totalDuration
      })

      // Call the Edge Function using Supabase client
      const createApptUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-public-appointment`
      
      const createResp = await fetch(createApptUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY!}`,
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY!,
        },
        body: JSON.stringify(bookingData),
      })
      
      if (!createResp.ok) {
        const text = await createResp.text().catch(() => '')
        throw new Error(`HTTP ${createResp.status}: ${text || 'Erro na comunicação com o servidor'}`)
      }
      
      const result = await createResp.json()
      
      if (!result || !result.success) {
        console.error('❌ Edge Function retornou erro:', result)
        throw new Error(result?.error || 'Erro desconhecido do servidor')
      }

      console.log('✅ Agendamento público salvo via Edge Function:', result.appointmentId)
      
      // Clear booking draft after successful booking
      clearBookingDraft()

      // Redirect to success page
      navigate(`/book/${identifier}/sucesso`)
    } catch (error: any) {
      console.error('Erro ao confirmar agendamento:', error)
      setError(error.message || 'Erro desconhecido ao confirmar agendamento. Por favor, tente novamente ou entre em contato com o suporte.')
    } finally {
      setLoading(false)
    }
  }

  // Calendar navigation
  const goToPreviousMonth = () => {
    setCurrentMonthView(prev => {
      const newMonth = new Date(prev.getFullYear(), prev.getMonth() - 1, 1);
      return newMonth;
    });
  };

  const goToNextMonth = () => {
    setCurrentMonthView(prev => {
      const newMonth = new Date(prev.getFullYear(), prev.getMonth() + 1, 1);
      return newMonth;
    });
  };

  // Generate calendar days for the current month view
  const generateCalendarDays = () => {
    const year = currentMonthView.getFullYear();
    const month = currentMonthView.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay)
    startDate.setDate(startDate.getDate() - firstDay.getDay()); // Start from Sunday
    
    const days = []
    const currentDate = new Date(startDate)
    
    // Generate days for 5 weeks (35 days) to cover the month
    for (let i = 0; i < 35; i++) { // Changed to 35 days (5 weeks) for a more compact view
      days.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return days;
  };

  const isDateInPast = (date: Date): boolean => {
    const today = new Date();
    return date.setHours(0,0,0,0) < today.setHours(0,0,0,0);
  }

  const calendarDays = generateCalendarDays()
  const today = new Date()
  const currentMonth = today.getMonth()

  if (resolving) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 mx-auto mb-4 border-b-2 border-purple-600"></div>
          <p className="text-gray-600">Carregando agendamento...</p>
        </div>
      </div>
    )
  }

  if (!salonId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Salão não identificado</h1>
          <p className="text-gray-600">Verifique o link de agendamento</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50" style={{ paddingBottom: 'max(1rem, calc(1rem + env(safe-area-inset-bottom)))' }}>
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {(step === 'time' || step === 'checkout') && (
                <button
                  onClick={handleInternalBack}
                  className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
                >
                  <ArrowLeft className="h-5 w-5" />
                  <span>Voltar</span>
                </button>
              )}
              
              <button
                onClick={handleBackToServices}
                className="flex items-center space-x-2 text-purple-600 hover:text-purple-700 transition-colors"
              >
                <Edit className="h-4 w-4" />
                <span>Alterar Serviços</span>
              </button>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center mb-2">
                <div className="bg-purple-100 p-2 rounded-full">
                  <img 
                    src="/icons/kllino_logo_192.png" 
                    alt="Kllino Logo" 
                    className="h-6 w-6"
                  />
                </div>
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                {step === 'date' && 'Escolha a Data'}
                {step === 'time' && 'Escolha o Horário'}
                {step === 'checkout' && 'Confirme seu Agendamento'}
              </h1>
              {salonInfo && (
                <p className="text-lg text-purple-600 font-medium">
                  {capitalizeWords(salonInfo.business_name)}
                </p>
              )}
              {selectedProfessionalName && (
                <p className="text-sm text-gray-600">
                  Profissional: {capitalizeWords(selectedProfessionalName)}
                </p>
              )}
            </div>
            
            <div className="w-20"></div> {/* Spacer for centering */}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Professional Not Selected Warning */}
            {!selectedProfessionalId && (
              <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg mb-6">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="h-5 w-5" />
                  <span>Selecione um profissional na etapa anterior para continuar</span>
                </div>
              </div>
            )}

            {/* Date Selection */}
            {step === 'date' && selectedProfessionalId && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center space-x-2 mb-6">
                  <CalendarIcon className="h-5 w-5 text-purple-600" />
                  <h2 className="text-xl font-semibold text-gray-900">Selecione uma Data</h2>
                </div>

                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-700">
                    <strong>Profissional selecionado:</strong> {selectedProfessionalId === 'any' ? 'Qualquer profissional' : capitalizeWords(selectedProfessionalName)}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    {selectedProfessionalId === 'any'
                      ? 'Os horários mostrados são baseados na disponibilidade geral de todos os profissionais.'
                      : 'Os horários mostrados serão apenas os disponíveis para este profissional.'
                    }
                  </p>
                </div>

                {loadingTimeSlots && (
                  <div className="mb-4 p-3 bg-gray-50 rounded-lg flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-purple-600 mr-2"></div>
                    <p className="text-sm text-gray-600">Carregando horários disponíveis...</p>
                  </div>
                )}

                {!loadingTimeSlots && !hasUserSelectedDate && allAvailableDaysData.length > 0 && (
                  <div className="mb-4 p-3 bg-green-50 rounded-lg">
                    <p className="text-sm text-green-700">
                      Datas com horários disponíveis estão destacadas em verde. Clique em uma data para ver os horários.
                    </p>
                  </div>
                )}

                {/* Calendar Navigation */}
                <div className="flex justify-between items-center mb-4">
                  <Button variant="outline" size="sm" onClick={goToPreviousMonth}>
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <h3 className="text-lg font-semibold text-gray-900">
                    {currentMonthView.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                  </h3>
                  <Button variant="outline" size="sm" onClick={goToNextMonth}>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => (
                    <div key={day} className="p-2 text-center text-sm font-medium text-gray-500">
                      {day}
                    </div>
                  ))}
                  
                  {calendarDays.map((dayDate, index) => {
                    const dayISO = formatLocalDate(dayDate);
                    const hasAvailableSlots = allAvailableDaysData.some(d => d.date === dayISO && d.availableSlots.length > 0);
                    const isCurrentMonthDay = dayDate.getMonth() === currentMonthView.getMonth();
                    const isPast = isDateInPast(dayDate);
                    const isSelected = selectedDate === dayISO;
                    const isDisabled = isPast || !isCurrentMonthDay || !hasAvailableSlots;

                    return (
                      <div key={index} className="flex justify-center items-center">
                        <button
                          onClick={() => handleDateSelect(dayISO)}
                          disabled={isDisabled}
                          className={`
                            w-10 h-10 flex items-center justify-center text-sm rounded-full transition-colors
                            ${isDisabled
                              ? 'text-gray-300 cursor-not-allowed'
                              : 'text-gray-900 hover:bg-purple-100 hover:text-purple-700'
                            }
                            ${isSelected ? 'bg-purple-600 text-white hover:bg-purple-700' : ''}
                            ${!isCurrentMonthDay ? 'text-gray-400' : ''}
                            ${!isDisabled && hasAvailableSlots && !isSelected ? 'bg-green-50 text-green-700 hover:bg-green-100' : ''}
                          `}
                        >
                          {dayDate.getDate()}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Time Selection */}
            {step === 'time' && selectedDate && selectedProfessionalId && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center space-x-2 mb-6">
                  <Clock className="h-5 w-5 text-purple-600" />
                  <h2 className="text-xl font-semibold text-gray-900">Horários Disponíveis</h2>
                </div>

                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-gray-600">
                    Data selecionada: <span className="font-medium">{formatDateForDisplay(selectedDate)}</span>
                  </p>
                  <p className="text-gray-600">
                    Profissional: <span className="font-medium">{selectedProfessionalId === 'any' ? 'Qualquer profissional' : capitalizeWords(selectedProfessionalName)}</span>
                  </p>
                </div>

                {loadingTimeSlots ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                    <span className="ml-3 text-gray-600">Carregando horários...</span>
                  </div>
                ) : availableTimeSlots.length === 0 ? (
                  <div className="text-center py-8">
                    <Clock className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p className="text-gray-500">
                      {selectedProfessionalId === 'any'
                        ? 'Nenhum horário disponível nesta data'
                        : `Nenhum horário disponível para ${capitalizeWords(selectedProfessionalName)} nesta data`
                      }
                    </p>
                    <Button
                      onClick={() => setStep('date')}
                      variant="outline"
                      className="mt-4"
                    >
                      Escolher Outra Data
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                    {availableTimeSlots.map((time) => (
                      <Button
                        key={time}
                        onClick={() => handleTimeSelect(time)}
                        variant="outline"
                        className="py-3 hover:bg-purple-100 hover:border-purple-300 hover:text-purple-700"
                      >
                        {time}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Checkout Form */}
            {step === 'checkout' && selectedDate && selectedTime && selectedProfessionalId && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center space-x-2 mb-6">
                  <User className="h-5 w-5 text-purple-600" />
                  <h2 className="text-xl font-semibold text-gray-900">Seus Dados</h2>
                </div>

                <div className="space-y-4">
                  <Input
                    label="Nome Completo"
                    value={clientName ?? ''}
                    onChange={(e) => handleClientDataChange('clientName', e.target.value)}
                    placeholder="Digite seu nome completo"
                    required
                  />

                  <Input
                    label="Telefone"
                    value={clientPhone ?? ''}
                    onChange={(e) => handleClientDataChange('clientPhone', e.target.value)}
                    placeholder={salonInfo?.country === 'IE' ? '+353 87 123 4567' : '(11) 99999-9999'}
                    required
                  />

                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h3 className="font-medium text-gray-900 mb-2">Resumo do Agendamento</h3>
                    <div className="space-y-2 text-sm text-gray-600">
                      <p><strong>Profissional:</strong> {selectedProfessionalId === 'any' ? 'Qualquer profissional (será definido na aprovação)' : capitalizeWords(selectedProfessionalName)}</p>
                      <p><strong>Data:</strong> {formatDateForDisplay(selectedDate)}</p>
                      <p><strong>Horário:</strong> {selectedTime} - {addMinutesToTime(selectedTime, serviceDurationMinutes)}</p>
                      <p><strong>Duração:</strong> {formatDuration(serviceDurationMinutes)}</p>
                      <p><strong>Valor:</strong> {getTotalPrice() === null ? 'A confirmar' : formatCurrency(getTotalPrice()!)}</p>
                    </div>
                  </div>

                  <Button
                    onClick={handleConfirmBooking}
                    disabled={loading || loadingProfessionalData || !clientName.trim() || !clientPhone.trim() || !selectedProfessionalName}
                    className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg"
                  >
                    {(loading || loadingProfessionalData) ? (
                      <div className="flex items-center justify-center space-x-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        <span>{loadingProfessionalData ? 'Carregando dados...' : 'Confirmando...'}</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center space-x-2">
                        <CheckCircle className="h-5 w-5" />
                        <span>Confirmar Agendamento</span>
                      </div>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar - Service Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-24 z-30">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Serviços Selecionados</h3>
              
              <div className="space-y-3 mb-6">
                {selectedServices.map((service) => (
                  <div key={service.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{capitalizeWords(service.name)}</p>
                      <div className="flex items-center space-x-2 mt-1">
                        <span className="text-xs text-gray-500">
                          {formatDuration(safeNumber(service.duration_minutes))}
                        </span>
                        <span className="text-xs text-gray-300">•</span>
                        <span className="text-xs text-gray-500">
                          {service.preco_variavel ? 'A confirmar' : formatCurrency(safeNumber(service.price), salonCountry)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {selectedProfessionalName && (
                <div className="border-t border-gray-200 pt-4 mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">Profissional:</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {selectedProfessionalId === 'any' ? 'Qualquer profissional' : capitalizeWords(selectedProfessionalName)}
                    </span>
                  </div>
                </div>
              )}

              <div className="border-t border-gray-200 pt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Duração Total:</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatDuration(getTotalDuration())}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Preço Total:</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {getTotalPrice() === null ? 'A confirmar' : formatCurrency(getTotalPrice()!, salonCountry)}
                  </span>
                </div>
              </div>

              {selectedDate && selectedTime && (
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-700">Data:</span>
                      <span className="text-sm text-gray-900">
                        {formatDateForDisplay(selectedDate)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-700">Horário:</span>
                      <span className="text-sm text-gray-900">
                        {selectedTime} - {addMinutesToTime(selectedTime, serviceDurationMinutes)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}