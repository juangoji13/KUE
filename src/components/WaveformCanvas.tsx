import { useEffect, useRef } from 'react';
import { getBeatDurationSec } from '../audio/bpm';

export interface CueMarker {
  slot: number;
  positionSec: number;
  color: string;
}

interface WaveformCanvasProps {
  peaks: number[];
  durationSec: number;
  currentTimeSec: number;
  bpm: number;
  accentColor: string;
  cues?: CueMarker[];
  loopStartSec?: number | null;
  loopEndSec?: number | null;
  zoom?: number;
  onSeek: (sec: number) => void;
}

export function WaveformCanvas({
  peaks,
  durationSec,
  currentTimeSec,
  bpm,
  accentColor,
  cues = [],
  loopStartSec = null,
  loopEndSec = null,
  zoom = 1,
  onSeek,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = '#0B0B0C';
    ctx.fillRect(0, 0, width, height);

    // Center baseline
    ctx.strokeStyle = '#242428';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    const safeDuration = Math.max(1, durationSec);

    // Loop highlight region
    if (loopStartSec !== null && loopEndSec !== null && loopEndSec > loopStartSec) {
      const x1 = (loopStartSec / safeDuration) * width;
      const x2 = (loopEndSec / safeDuration) * width;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fillRect(x1, 0, Math.max(2, x2 - x1), height);
    }

    // Beatgrid vertical lines
    const beatSec = getBeatDurationSec(bpm);
    const totalBeats = Math.floor(safeDuration / beatSec);
    const stepBeat = Math.max(1, Math.floor(totalBeats / (48 * zoom)));
    for (let b = 0; b <= totalBeats; b += stepBeat) {
      const x = ((b * beatSec) / safeDuration) * width;
      ctx.strokeStyle = b % 4 === 0 ? 'rgba(245, 245, 247, 0.16)' : 'rgba(245, 245, 247, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Waveform bars
    const barCount = peaks.length || 1;
    const barWidth = Math.max(1.5, width / barCount - 1);
    const progressRatio = Math.min(1, Math.max(0, currentTimeSec / safeDuration));

    for (let i = 0; i < barCount; i++) {
      const x = (i / barCount) * width;
      const amp = Math.max(0.06, peaks[i] ?? 0.1);
      const barHeight = amp * (height * 0.82);
      const y = (height - barHeight) / 2;
      const played = i / barCount <= progressRatio;
      ctx.fillStyle = played ? accentColor : '#3A3A40';
      ctx.fillRect(x, y, barWidth, barHeight);
    }

    // Hot Cue markers
    for (const cue of cues) {
      const x = (cue.positionSec / safeDuration) * width;
      ctx.strokeStyle = cue.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Playhead
    const playX = progressRatio * width;
    ctx.strokeStyle = '#F5F5F7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playX, 0);
    ctx.lineTo(playX, height);
    ctx.stroke();

    ctx.restore();
  }, [peaks, durationSec, currentTimeSec, bpm, accentColor, cues, loopStartSec, loopEndSec, zoom]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * durationSec);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="w-full h-16 rounded border border-[#242428] cursor-pointer block"
    />
  );
}
