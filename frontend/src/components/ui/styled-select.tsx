import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface StyledSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  className?: string;
}

export function StyledSelect({ value, onValueChange, options, placeholder = 'Chọn...', className }: StyledSelectProps) {
  const selectedLabel = options.find(o => o.value === value)?.label;

  return (
    <Select value={value || undefined} onValueChange={(v) => { if (v !== null) onValueChange(v); }}>
      <SelectTrigger
        className={cn(
          'h-9 w-full bg-[#0f1117] border-[#2a2e3d] text-white',
          'focus:border-purple-500 focus:ring-purple-500/20',
          '[&>svg]:text-purple-400',
          className,
        )}
      >
        {selectedLabel ? (
          <span className="flex flex-1 text-left truncate">{selectedLabel}</span>
        ) : (
          <SelectValue placeholder={placeholder} />
        )}
      </SelectTrigger>
      <SelectContent className="bg-[#1a1d27] border-[#2a2e3d] text-white">
        {options.map((opt) => (
          <SelectItem
            key={opt.value}
            value={opt.value}
            className="focus:bg-purple-600/20 focus:text-purple-200 cursor-pointer"
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface StyledFilterSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  allLabel?: string;
  className?: string;
}

export function StyledFilterSelect({ value, onValueChange, options, placeholder = 'Lọc...', allLabel = 'Tất cả', className }: StyledFilterSelectProps) {
  const allOptions = [
    { value: '__all__', label: allLabel },
    ...options,
  ];
  
  const currentValue = value || '__all__';
  const selectedLabel = allOptions.find(o => o.value === currentValue)?.label || allLabel;

  return (
    <Select
      value={currentValue}
      onValueChange={(v: string | null) => onValueChange(v === '__all__' ? '' : (v || ''))}
    >
      <SelectTrigger
        className={cn(
          'h-9 w-auto min-w-[160px] bg-[#0f1117] border-[#2a2e3d] text-white',
          'focus:border-purple-500 focus:ring-purple-500/20',
          '[&>svg]:text-purple-400',
          className,
        )}
      >
        <span className="flex flex-1 text-left truncate">{selectedLabel}</span>
      </SelectTrigger>
      <SelectContent className="bg-[#1a1d27] border-[#2a2e3d] text-white">
        {allOptions.map((opt) => (
          <SelectItem
            key={opt.value}
            value={opt.value}
            className="focus:bg-purple-600/20 focus:text-purple-200 cursor-pointer"
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
