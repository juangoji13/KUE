import { motion } from 'motion/react';

interface KueLogoProps {
  spinning?: boolean;
  className?: string;
}

export function KueLogo({ spinning = false, className = '' }: KueLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none text-[#F5F5F7] ${className}`}>
      <motion.svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="KUE Platter"
        animate={{ rotate: spinning ? 360 : 0 }}
        transition={
          spinning
            ? { repeat: Infinity, duration: 2.2, ease: 'linear' }
            : { type: 'spring', stiffness: 320, damping: 24 }
        }
      >
        <circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="14" cy="14" r="7.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
        <circle cx="14" cy="14" r="2.2" fill="currentColor" />
        <motion.line
          x1="14"
          y1="14"
          x2="23.5"
          y2="7.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
        />
      </motion.svg>
      <span className="text-sm font-semibold tracking-[0.2em] uppercase">KUE</span>
    </div>
  );
}
