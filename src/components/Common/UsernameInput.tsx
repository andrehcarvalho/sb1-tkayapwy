import { useState, useEffect } from 'react';
import { Check, X, Loader2, RefreshCw, Link as LinkIcon } from 'lucide-react';
import { useUsernameValidation } from '../../hooks/useUsernameValidation';
import { normalizeBusinessName } from '../../utils/usernameUtils';

interface UsernameInputProps {
  value: string;
  onChange: (value: string) => void;
  businessName?: string;
  label?: string;
  required?: boolean;
  disabled?: boolean;
}

export function UsernameInput({
  value,
  onChange,
  businessName,
  label = 'Username',
  required = false,
  disabled = false,
}: UsernameInputProps) {
  const [localValue, setLocalValue] = useState(value);
  const { isValid, isAvailable, isChecking, error, checkUsername } = useUsernameValidation();

  useEffect(() => {
    setLocalValue(value);
    if (value) {
      checkUsername(value);
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value.toLowerCase().trim();
    setLocalValue(newValue);
    checkUsername(newValue);
    onChange(newValue);
  };

  const handleAutoGenerate = () => {
    if (!businessName) return;
    const generated = normalizeBusinessName(businessName);
    if (generated) {
      setLocalValue(generated);
      checkUsername(generated);
      onChange(generated);
    }
  };

  const getStatusIcon = () => {
    if (isChecking) {
      return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
    }
    if (error) {
      return <X className="w-5 h-5 text-red-500" />;
    }
    if (isValid && isAvailable) {
      return <Check className="w-5 h-5 text-green-500" />;
    }
    return null;
  };

  const getInputBorderColor = () => {
    if (!localValue) return 'border-gray-300';
    if (isChecking) return 'border-blue-400';
    if (error) return 'border-red-400';
    if (isValid && isAvailable) return 'border-green-400';
    return 'border-gray-300';
  };

  const bookingUrl = `${window.location.origin}/book/${localValue || 'seu-username'}`;

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>

      <div className="flex gap-2">
        <div className="flex-1 relative">
          <input
            type="text"
            value={localValue}
            onChange={handleChange}
            disabled={disabled}
            placeholder="meu-salao"
            className={`w-full px-4 py-2 pr-10 border ${getInputBorderColor()} rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed`}
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {getStatusIcon()}
          </div>
        </div>

        {businessName && (
          <button
            type="button"
            onClick={handleAutoGenerate}
            disabled={disabled}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Gerar automaticamente do nome do negócio"
          >
            <RefreshCw className="w-4 h-4" />
            <span className="hidden sm:inline">Gerar</span>
          </button>
        )}
      </div>

      {error && (
        <p className="text-sm text-red-600 flex items-center gap-1">
          <X className="w-4 h-4" />
          {error}
        </p>
      )}

      {isValid && isAvailable && (
        <p className="text-sm text-green-600 flex items-center gap-1">
          <Check className="w-4 h-4" />
          Username disponível!
        </p>
      )}

      {localValue && (
        <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-xs text-gray-600 mb-1 flex items-center gap-1">
            <LinkIcon className="w-3 h-3" />
            Link de agendamento público:
          </p>
          <p className="text-sm text-blue-600 font-mono break-all">
            {bookingUrl}
          </p>
        </div>
      )}

      <p className="text-xs text-gray-500">
        Use letras minúsculas, números, hífens e underscores. Mín. 3 caracteres, máx. 30.
      </p>
    </div>
  );
}
