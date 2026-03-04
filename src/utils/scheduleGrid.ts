/**
 * Shared utilities for schedule grid rendering
 */

// Fallback constant (for backward compatibility)
export const HOURS = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'
]

/**
 * Generate hours array dynamically based on start and end hours
 * @param startHour - Starting hour (default: 8)
 * @param endHour - Ending hour (default: 20)
 * @returns Array of time strings in 30-minute intervals
 */
export const generateHours = (startHour: number = 8, endHour: number = 20): string[] => {
  const hours: string[] = []
  for (let h = startHour; h <= endHour; h++) {
    const hourStr = h.toString().padStart(2, '0')
    hours.push(`${hourStr}:00`)
    if (h < endHour) {
      hours.push(`${hourStr}:30`)
    }
  }
  return hours
}

export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export const getAppointmentsForSlot = (
  appointments: any[], 
  hour: string, 
  dayISO?: string,
  professionalId?: string
) => {
  let filteredAppointments = appointments

  // Filter by day if provided
  if (dayISO) {
    filteredAppointments = filteredAppointments.filter(apt => apt.date === dayISO)
  }

  // Filter by professional if provided
  if (professionalId) {
    filteredAppointments = filteredAppointments.filter(apt => apt.professional_id === professionalId)
  }
  
  const slotStart = timeToMinutes(hour)
  const slotEnd = slotStart + 30

  return filteredAppointments.filter(apt => {
    const aStart = timeToMinutes(apt.start_time)
    const aEnd = timeToMinutes(apt.end_time)
    return aStart < slotEnd && aEnd > slotStart
  })
}

export const getAppointmentPosition = (appointment: any, hour: string) => {
  const slotStart = timeToMinutes(hour)
  const slotEnd = slotStart + 30

  const aStart = timeToMinutes(appointment.start_time)
  const aEndRaw = timeToMinutes(appointment.end_time)
  const aEnd = Math.max(aEndRaw, aStart + 30)

  const startsInsideThisSlot = aStart >= slotStart && aStart < slotEnd
  if (!startsInsideThisSlot) return { isStart: false, height: 0, offsetTop: 0 }

  const durationMin = Math.max(15, aEnd - aStart)
  const height = (durationMin / 30) * 60
  const offsetTop = ((aStart - slotStart) / 30) * 60

  return { isStart: true, height, offsetTop }
}

export type OverlapInfo = { lane: number; lanes: number }

export function computeOverlapLayoutForDay(
  appointments: Array<{ id: string | number; start_time: string; end_time: string }>
): Map<string, OverlapInfo> {
  type Row = { id: string; start: number; end: number }

  const rows: Row[] = appointments
    .map(a => ({
      id: String(a.id),
      start: timeToMinutes(a.start_time),
      end: Math.max(timeToMinutes(a.end_time), timeToMinutes(a.start_time) + 15) // mínimo 15 min
    }))
    .sort((a, b) => (a.start - b.start) || (a.end - b.end))

  const result = new Map<string, OverlapInfo>()
  let i = 0

  while (i < rows.length) {
    // abre um grupo de sobreposição contínua
    const group: Row[] = []
    let groupEnd = -1

    let j = i
    while (j < rows.length) {
      const r = rows[j]
      if (group.length === 0 || r.start < groupEnd) {
        group.push(r)
        groupEnd = Math.max(groupEnd, r.end)
        j++
      } else {
        break
      }
    }

    // atribui lanes dentro do grupo
    const laneById = new Map<string, number>()
    const active: Row[] = []
    let maxLane = 0

    for (const r of group) {
      // remove os que já terminaram antes do início deste r
      for (let k = active.length - 1; k >= 0; k--) {
        if (active[k].end <= r.start) active.splice(k, 1)
      }

      // quais lanes estão ocupadas
      const used = new Set<number>()
      active.forEach(ar => used.add(laneById.get(ar.id)!))

      // primeira lane livre
      let lane = 0
      while (used.has(lane)) lane++

      laneById.set(r.id, lane)
      active.push(r)
      if (lane > maxLane) maxLane = lane
    }

    const lanesTotal = maxLane + 1
    group.forEach(r => {
      result.set(r.id, { lane: laneById.get(r.id) ?? 0, lanes: lanesTotal })
    })

    i = j
  }

  return result
}
