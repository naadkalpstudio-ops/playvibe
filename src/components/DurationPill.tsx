import React from 'react';
import { formatTimeSec } from '../utils/db';

interface DurationPillProps {
  durationSec?: number;
  label?: string;
  isLive?: boolean;
  className?: string;
}

export const DurationPill: React.FC<DurationPillProps> = ({
  durationSec = 0,
  label,
  isLive = false,
  className = '',
}) => {
  const display = isLive
    ? 'LIVE'
    : label && label.trim()
    ? label.trim()
    : formatTimeSec(durationSec);

  return (
    <span
      className={`inline-flex items-center gap-1.5 bg-black/80 backdrop-blur-md border ${
        isLive ? 'border-rose-400/60' : 'border-cyan-400/30'
      } rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white font-mono-tabular shadow-md ${className}`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          isLive
            ? 'bg-rose-500 animate-pulse shadow-[0_0_6px_rgba(244,63,94,0.95)]'
            : 'bg-gradient-to-r from-[#00D2FF] to-[#8B5CF6] shadow-[0_0_6px_rgba(0,210,255,0.9)]'
        }`}
      />
      <span>{display}</span>
    </span>
  );
};
