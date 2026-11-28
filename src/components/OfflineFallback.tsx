import { RefreshCw, WifiOff } from 'lucide-react';
import { KueLogo } from './KueLogo';

interface OfflineFallbackProps {
  onRetry: () => void;
}

export function OfflineFallback({ onRetry }: OfflineFallbackProps) {
  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#F5F5F7] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#141416] border border-[#242428] rounded-lg p-8 flex flex-col items-center text-center gap-5">
        <KueLogo />
        <div className="w-12 h-12 rounded-full bg-[#1B1B1F] border border-[#242428] flex items-center justify-center text-[#8E8E93]">
          <WifiOff className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-semibold">Sin conexión a la interfaz de KUE</h1>
          <p className="text-xs text-[#8E8E93] leading-relaxed">
            El cascarón nativo de Windows requiere conexión para cargar la última versión desde Vercel y acceder a YouTube o Spotify.
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#F5F5F7] text-[#0B0B0C] text-xs font-semibold hover:bg-[#E2E2E7] transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Reintentar conexión
        </button>
      </div>
    </div>
  );
}
