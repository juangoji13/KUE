import { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number; // -1..1
  onChange: (value: number) => void;
  accentColor?: string;
  size?: number;
  disabled?: boolean;
  defaultValue?: number;
}

export function RotaryKnob({
  label,
  value,
  onChange,
  accentColor = '#F5F5F7',
  size = 44,
  disabled = false,
  defaultValue = 0,
}: RotaryKnobProps) {
  const dragStartY = useRef<number | null>(null);
  const dragStartVal = useRef<number>(value);
  const [active, setActive] = useState(false);

  const clamped = Math.max(-1, Math.min(1, value));
  const angleDeg = clamped * 135; // -135deg to +135deg

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartY.current = e.clientY;
    dragStartVal.current = clamped;
    setActive(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null || disabled) return;
    const sensitivity = e.shiftKey ? 260 : 120;
    const delta = (dragStartY.current - e.clientY) / sensitivity;
    const next = Math.max(-1, Math.min(1, dragStartVal.current + delta));
    onChange(Number(next.toFixed(3)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragStartY.current = null;
    setActive(false);
  };

  const handleDoubleClick = () => {
    if (!disabled) onChange(defaultValue);
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        role="slider"
        aria-label={label}
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={clamped}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(1, Number((clamped + 0.05).toFixed(2))));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(-1, Number((clamped - 0.05).toFixed(2))));
          }
        }}
        style={{ width: size, height: size }}
        className={`relative rounded-full border bg-[#1B1B1F] flex items-center justify-center cursor-ns-resize transition-colors focus:outline-none ${
          active ? 'border-[#F5F5F7]' : 'border-[#242428] hover:border-[#3A3A40]'
        } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
        title={`${label}: doble clic para centrar`}
      >
        {/* Center detent dot at 12 o'clock */}
        <span className="absolute -top-1.5 w-1 h-1 rounded-full bg-[#8E8E93]" />
        {/* Rotating cap + indicator line */}
        <div
          className="w-full h-full rounded-full flex items-start justify-center p-1.5"
          style={{ transform: `rotate(${angleDeg}deg)` }}
        >
          <span
            className="w-0.5 h-3 rounded-full"
            style={{ backgroundColor: Math.abs(clamped) < 0.03 ? '#8E8E93' : accentColor }}
          />
        </div>
      </div>
      <span className="text-[10px] font-medium tracking-wider uppercase text-[#8E8E93]">
        {label}
      </span>
    </div>
  );
}
