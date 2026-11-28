import { useEffect, useState } from 'react';
import { ArrowLeft, HardDrive, Keyboard, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { CacheStats } from '../bridge/schemas';
import { disconnectSpotify, getStoredSpotifyToken, startSpotifyPkceLogin } from '../bridge/spotify';
import {
  formatKeyEventCombo,
  KEY_ACTION_DEFINITIONS,
} from '../keymapper/defaultBindings';
import type { KeyBindingRecord } from '../storage/persistence';

interface KeyMapperFlipPanelProps {
  bindings: KeyBindingRecord[];
  didacticHints: boolean;
  cacheStats: CacheStats;
  onUpdateBinding: (actionId: string, keyCombo: string) => void;
  onResetBindings: () => void;
  onToggleDidactic: () => void;
  onClearCache: () => void;
  onClose: () => void;
}

export function KeyMapperFlipPanel({
  bindings,
  didacticHints,
  cacheStats,
  onUpdateBinding,
  onResetBindings,
  onToggleDidactic,
  onClearCache,
  onClose,
}: KeyMapperFlipPanelProps) {
  const [learningActionId, setLearningActionId] = useState<string | null>(null);
  const [spotifyToken, setSpotifyToken] = useState<string | null>(() => getStoredSpotifyToken());
  const [spotifyError, setSpotifyError] = useState<string | null>(null);

  useEffect(() => {
    if (!learningActionId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setLearningActionId(null);
        return;
      }
      const combo = formatKeyEventCombo(e);
      onUpdateBinding(learningActionId, combo);
      setLearningActionId(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [learningActionId, onUpdateBinding]);

  const handleSpotifyConnect = async () => {
    setSpotifyError(null);
    try {
      await startSpotifyPkceLogin();
    } catch (err) {
      setSpotifyError(err instanceof Error ? err.message : 'Error al conectar Spotify');
    }
  };

  const usedMb = (cacheStats.totalBytes / (1024 * 1024)).toFixed(1);
  const maxMb = Math.round(cacheStats.maxBytes / (1024 * 1024));

  return (
    <div className="bg-[#141416] border border-[#242428] rounded-md p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between border-b border-[#242428] pb-3">
        <div className="flex items-center gap-2.5">
          <Keyboard className="w-4 h-4 text-[#F59E0B]" />
          <h2 className="text-sm font-semibold text-[#F5F5F7]">
            Configuración y Key-Mapper (Cara B)
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-3 rounded border border-[#242428] bg-[#1B1B1F] hover:border-[#F5F5F7] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver a Decks
        </button>
      </div>

      {/* Key-Mapper Matrix */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-xs text-[#8E8E93]">
            Haz clic en cualquier botón de tecla para activar el modo aprendizaje y presiona la combinación deseada.
          </p>
          <button
            type="button"
            onClick={onResetBindings}
            className="h-7 px-2.5 rounded border border-[#242428] bg-[#0B0B0C] hover:border-[#3A3A40] text-[11px] text-[#8E8E93] hover:text-[#F5F5F7] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Restaurar fábrica
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {KEY_ACTION_DEFINITIONS.map((def) => {
            const binding = bindings.find((b) => b.actionId === def.actionId);
            const isLearning = learningActionId === def.actionId;
            return (
              <div
                key={def.actionId}
                className="flex items-center justify-between bg-[#0B0B0C] border border-[#242428] rounded px-3 py-2"
              >
                <span className="text-xs text-[#F5F5F7]">{def.label}</span>
                <button
                  type="button"
                  onClick={() => setLearningActionId(isLearning ? null : def.actionId)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular cursor-pointer ${
                    isLearning
                      ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                      : 'border-[#242428] bg-[#141416] text-[#F5F5F7] hover:border-[#3A3A40]'
                  }`}
                >
                  {isLearning ? 'Presiona tecla…' : binding?.keyCombo ?? def.defaultKey}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Preferences & Cache Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#242428]">
        {/* Didactic Mode */}
        <div className="bg-[#0B0B0C] border border-[#242428] rounded p-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#10B981]" />
            <div>
              <div className="text-xs font-medium">Modo Didáctico (Camelot)</div>
              <div className="text-[11px] text-[#8E8E93]">Indicador armónico entre decks</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDidactic}
            className={`px-3 py-1 rounded border text-xs font-medium cursor-pointer ${
              didacticHints
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                : 'border-[#242428] bg-[#141416] text-[#8E8E93]'
            }`}
          >
            {didacticHints ? 'Activo' : 'Inactivo'}
          </button>
        </div>

        {/* Ephemeral Temp Cache */}
        <div className="bg-[#0B0B0C] border border-[#242428] rounded p-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#8E8E93]" />
            <div>
              <div className="text-xs font-medium">Caché Efímera (/temp-audio)</div>
              <div className="text-[11px] text-[#8E8E93] font-mono-tabular">
                {usedMb} / {maxMb} MB · {cacheStats.fileCount} archivos
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearCache}
            className="h-7 px-2.5 rounded border border-[#242428] bg-[#141416] hover:border-[#EF4444] text-[11px] text-[#8E8E93] hover:text-[#EF4444] flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Limpiar
          </button>
        </div>

        {/* Spotify PKCE Bridge */}
        <div className="bg-[#0B0B0C] border border-[#242428] rounded p-3 flex flex-col justify-center gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">Spotify Premium (PKCE)</span>
            {spotifyToken ? (
              <button
                type="button"
                onClick={() => {
                  disconnectSpotify();
                  setSpotifyToken(null);
                }}
                className="text-[11px] text-[#EF4444] hover:underline cursor-pointer"
              >
                Desconectar
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSpotifyConnect}
                className="px-2.5 py-1 rounded border border-[#10B981] bg-[#10B981]/15 text-[#10B981] text-[11px] font-medium cursor-pointer"
              >
                Conectar
              </button>
            )}
          </div>
          {spotifyError && <p className="text-[10px] text-[#EF4444]">{spotifyError}</p>}
        </div>
      </div>
    </div>
  );
}
