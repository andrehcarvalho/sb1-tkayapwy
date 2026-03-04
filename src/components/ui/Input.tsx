// src/components/ui/Input.tsx
import React from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  /** Controle de transformação visual do texto (não altera o valor salvo). */
  transform?: 'none' | 'capitalize' | 'uppercase' | 'lowercase'
  /** Bloquear alteração por scroll do mouse em inputs numéricos (default: true para type="number") */
  disableWheel?: boolean
  /** Desabilitar autocorretor, autocomplete e verificação ortográfica (útil para nomes técnicos) */
  disableAutocorrect?: boolean
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  className = '',
  type = 'text',
  transform,
  disableWheel,
  disableAutocorrect = false,
  ...props
}) => {
  // Padrão: capitalizar apenas em inputs de texto (como era antes)
  const effectiveTransform =
    transform ?? (type === 'text' ? 'capitalize' : 'none')

  // Determinar se deve bloquear scroll (default true para números)
  const shouldDisableWheel = type === 'number' && disableWheel !== false

  // Handler para bloquear scroll em campos numéricos
  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    e.preventDefault()
    e.stopPropagation()
    
    // Truque para Chrome/Firefox: blur/focus para evitar incremento
    const target = e.currentTarget
    target.blur()
    setTimeout(() => {
      target.focus()
    }, 0)
  }

  // Preparar props do input, normalizando value apenas se foi passado
  const inputProps = { ...props }
  if ('value' in props) {
    inputProps.value = props.value ?? ''
  }

  // Adicionar onWheel apenas para números quando necessário
  if (shouldDisableWheel) {
    inputProps.onWheel = handleWheel
  }

  // Adicionar atributos para desabilitar autocorretor quando necessário
  if (disableAutocorrect) {
    inputProps.autoCorrect = 'off'
    inputProps.autoComplete = 'off'
    inputProps.spellCheck = false
    inputProps.autoCapitalize = 'none'
  }

  const inputClassName = [
    className,
    effectiveTransform === 'capitalize' && 'capitalize',
    effectiveTransform === 'uppercase' && 'uppercase',
    effectiveTransform === 'lowercase' && 'lowercase',
    effectiveTransform === 'none' && 'normal-case'
  ]
    .filter(Boolean)
    .join(' ')

  // Estilos específicos para inputs date/time em mobile real
  const isDateOrTime = type === 'date' || type === 'time'
  const dateTimeClasses = isDateOrTime
    ? 'text-sm px-2 py-2 sm:px-3 sm:py-2'
    : 'px-3 py-2'

  return (
    <div className="space-y-1 min-w-0">
      {label && (
        <label className="block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <input
        className={`
          block w-full border border-gray-300 rounded-lg shadow-sm
          placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500
          focus:border-transparent transition-colors box-border
          ${dateTimeClasses}
          ${error ? 'border-red-500 focus:ring-red-500' : ''}
          ${inputClassName}
        `}
        type={type}
        style={isDateOrTime ? { maxWidth: '100%', minWidth: 0 } : undefined}
        {...inputProps}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
