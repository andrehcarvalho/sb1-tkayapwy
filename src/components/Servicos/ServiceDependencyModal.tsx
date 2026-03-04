import React from 'react'
import { useTranslation } from 'react-i18next'
import { X, AlertCircle, Calendar, User } from 'lucide-react'
import { Button } from '../ui/Button'
import { formatLocalDate } from '../../utils/timeUtils'

interface AppointmentDependency {
  id: string
  date: string
  start_time: string
  client_name: string
  professional_name: string
}

interface ServiceDependencyModalProps {
  isOpen: boolean
  onClose: () => void
  serviceName: string
  appointments: AppointmentDependency[]
}

export const ServiceDependencyModal: React.FC<ServiceDependencyModalProps> = ({
  isOpen,
  onClose,
  serviceName,
  appointments
}) => {
  const { t } = useTranslation('common')

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-200">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <AlertCircle className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                {t('services.cannotDeleteService')}
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {t('services.serviceInUse', { serviceName })}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Summary */}
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-orange-800">
              <strong>{t('services.appointmentCount', { count: appointments.length })}</strong>
              {' '}
              {t('services.removeServiceFromAppointments')}
            </p>
          </div>

          {/* Appointments List */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-gray-900">
              {t('services.affectedAppointments')}
            </h3>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {appointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center space-x-2 text-sm">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <span className="font-medium text-gray-900">
                          {formatLocalDate(appointment.date)}
                        </span>
                        <span className="text-gray-500">às {appointment.start_time}</span>
                      </div>

                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <User className="h-4 w-4 text-gray-400" />
                        <span>{appointment.client_name}</span>
                        {appointment.professional_name && (
                          <>
                            <span className="text-gray-400">•</span>
                            <span>{appointment.professional_name}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="text-sm font-medium text-blue-900 mb-2">
              {t('services.whatToDo')}
            </h4>
            <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
              <li>{t('services.goToAgenda')}</li>
              <li>{t('services.editOrRemoveAppointments')}</li>
              <li>{t('services.tryDeleteAgain')}</li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200">
          <Button onClick={onClose}>
            {t('actions.close')}
          </Button>
        </div>
      </div>
    </div>
  )
}
