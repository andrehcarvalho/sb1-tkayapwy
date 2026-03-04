import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, startOfWeek, endOfWeek, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface DateRange {
  startDate: Date;
  endDate: Date;
  label: string;
}

interface PeriodSelectorProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}

const presetRanges: DateRange[] = [
  {
    label: 'Hoje',
    startDate: new Date(),
    endDate: new Date(),
  },
  {
    label: 'Últimos 7 dias',
    startDate: subDays(new Date(), 6),
    endDate: new Date(),
  },
  {
    label: 'Últimos 30 dias',
    startDate: subDays(new Date(), 29),
    endDate: new Date(),
  },
  {
    label: 'Este mês',
    startDate: startOfMonth(new Date()),
    endDate: endOfMonth(new Date()),
  },
  {
    label: 'Mês passado',
    startDate: startOfMonth(subMonths(new Date(), 1)),
    endDate: endOfMonth(subMonths(new Date(), 1)),
  },
];

export function PeriodSelector({ value, onChange, className = '' }: PeriodSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (range: DateRange) => {
    onChange(range);
    setIsOpen(false);
  };

  const displayText = value.label || `${format(value.startDate, 'dd/MM/yyyy')} - ${format(value.endDate, 'dd/MM/yyyy')}`;

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <Calendar className="h-4 w-4 text-gray-500" />
        <span className="text-sm font-medium text-gray-700">{displayText}</span>
        <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-[85]">
          {presetRanges.map((range, index) => (
            <button
              key={index}
              onClick={() => handleSelect(range)}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 transition-colors ${
                value.label === range.label ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-700'
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
