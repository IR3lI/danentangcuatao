import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useState } from 'react';

interface DatePickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DatePicker({ value, onChange, placeholder = 'Chọn ngày', className }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const date = value ? new Date(value) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          'flex items-center justify-start gap-2 w-full h-9 px-3 rounded-md text-left text-sm font-normal',
          'bg-[#0f1117] border border-[#2a2e3d] text-white hover:bg-[#1a1d27] cursor-pointer transition-colors',
          !date && 'text-gray-500',
          className,
        )}
      >
        <CalendarIcon className="h-4 w-4 text-purple-400 flex-shrink-0" />
        {date ? format(date, 'dd/MM/yyyy', { locale: vi }) : <span>{placeholder}</span>}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0 bg-[#1a1d27] border-[#2a2e3d]"
        align="start"
      >
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => {
            if (d) {
              onChange(format(d, 'yyyy-MM-dd'));
              setOpen(false);
            }
          }}
          locale={vi}
          className="rounded-md"
        />
      </PopoverContent>
    </Popover>
  );
}

interface DateTimePickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DateTimePicker({ value, onChange, placeholder = 'Chọn ngày giờ', className }: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const date = value ? new Date(value) : undefined;
  const [time, setTime] = useState(date ? format(date, 'HH:mm') : '19:00');

  const handleDateSelect = (d: Date | undefined) => {
    if (d) {
      const [hours, minutes] = time.split(':').map(Number);
      d.setHours(hours, minutes, 0, 0);
      onChange(format(d, "yyyy-MM-dd'T'HH:mm"));
    }
  };

  const handleTimeChange = (newTime: string) => {
    setTime(newTime);
    if (date) {
      const d = new Date(date);
      const [hours, minutes] = newTime.split(':').map(Number);
      d.setHours(hours, minutes, 0, 0);
      onChange(format(d, "yyyy-MM-dd'T'HH:mm"));
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          'flex items-center justify-start gap-2 w-full h-9 px-3 rounded-md text-left text-sm font-normal',
          'bg-[#0f1117] border border-[#2a2e3d] text-white hover:bg-[#1a1d27] cursor-pointer transition-colors',
          !date && 'text-gray-500',
          className,
        )}
      >
        <CalendarIcon className="h-4 w-4 text-purple-400 flex-shrink-0" />
        {date ? format(date, 'dd/MM/yyyy HH:mm', { locale: vi }) : <span>{placeholder}</span>}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0 bg-[#1a1d27] border-[#2a2e3d]"
        align="start"
      >
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleDateSelect}
          locale={vi}
          className="rounded-md"
        />
        <div className="border-t border-[#2a2e3d] px-4 py-3 flex items-center gap-3">
          <span className="text-sm text-gray-400">Giờ:</span>
          <div className="relative flex-1">
            <input
              type="time"
              value={time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="w-full h-9 px-3 rounded-md bg-[#0f1117] border border-[#2a2e3d] text-white text-sm focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500/30 [&::-webkit-calendar-picker-indicator]:invert"
            />
          </div>
          <Button
            size="sm"
            onClick={() => setOpen(false)}
            className="bg-purple-600 hover:bg-purple-500 text-white text-xs"
          >
            OK
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
