import React from 'react';
import { X, Volume2, VolumeX, Eye, Compass, Crown, RotateCcw } from 'lucide-react';
import { sounds } from '../utils/audio';

export interface GameSettings {
  soundEnabled: boolean;
  showLegalMoves: boolean;
  showCoordinates: boolean;
  autoQueen: boolean;
  flippedBoard: boolean;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 modal-overlay">
      <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] flex flex-col promotion-card p-4 sm:p-6 border border-[#cfa858]/40 shadow-2xl relative overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-stone-800 pb-3 mb-3 sm:mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold tracking-wider gold-text uppercase">
              Game Settings
            </h2>
          </div>
          <button
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-lg tactile-btn flex items-center justify-center text-stone-400 hover:text-white cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toggles */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 sm:space-y-3 pr-0.5">
          {/* Sound */}
          <div className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-[#140b06]/80 border border-stone-800">
            <div className="flex items-center gap-3 min-w-0">
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5 text-[#cfa858] shrink-0" />
              ) : (
                <VolumeX className="w-5 h-5 text-stone-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-stone-200 truncate">Sound Effects</div>
                <div className="text-[11px] text-stone-400 truncate">Wooden move and capture sounds</div>
              </div>
            </div>
            <button
              onClick={() => {
                const next = !settings.soundEnabled;
                sounds.enabled = next;
                if (next) sounds.playMove();
                onUpdateSettings({ soundEnabled: next });
              }}
              className={`w-12 h-6 rounded-full transition-colors relative p-0.5 shrink-0 cursor-pointer ${
                settings.soundEnabled ? 'bg-[#cfa858]' : 'bg-stone-800'
              }`}
              aria-label="Toggle Sound Effects"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Legal Moves */}
          <div className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-[#140b06]/80 border border-stone-800">
            <div className="flex items-center gap-3 min-w-0">
              <Eye className="w-5 h-5 text-[#cfa858] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-stone-200 truncate">Legal Move Hints</div>
                <div className="text-[11px] text-stone-400 truncate">Show dots and capture indicators</div>
              </div>
            </div>
            <button
              onClick={() => {
                sounds.playClick();
                onUpdateSettings({ showLegalMoves: !settings.showLegalMoves });
              }}
              className={`w-12 h-6 rounded-full transition-colors relative p-0.5 shrink-0 cursor-pointer ${
                settings.showLegalMoves ? 'bg-[#cfa858]' : 'bg-stone-800'
              }`}
              aria-label="Toggle Legal Move Hints"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                  settings.showLegalMoves ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Board Coordinates */}
          <div className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-[#140b06]/80 border border-stone-800">
            <div className="flex items-center gap-3 min-w-0">
              <Compass className="w-5 h-5 text-[#cfa858] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-stone-200 truncate">Board Coordinates</div>
                <div className="text-[11px] text-stone-400 truncate">Show rank (1-8) and file (a-h) markings</div>
              </div>
            </div>
            <button
              onClick={() => {
                sounds.playClick();
                onUpdateSettings({ showCoordinates: !settings.showCoordinates });
              }}
              className={`w-12 h-6 rounded-full transition-colors relative p-0.5 shrink-0 cursor-pointer ${
                settings.showCoordinates ? 'bg-[#cfa858]' : 'bg-stone-800'
              }`}
              aria-label="Toggle Board Coordinates"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                  settings.showCoordinates ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Auto Queen */}
          <div className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-[#140b06]/80 border border-stone-800">
            <div className="flex items-center gap-3 min-w-0">
              <Crown className="w-5 h-5 text-[#cfa858] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-stone-200 truncate">Auto-Promote to Queen</div>
                <div className="text-[11px] text-stone-400 truncate">Promote pawn to queen without dialog</div>
              </div>
            </div>
            <button
              onClick={() => {
                sounds.playClick();
                onUpdateSettings({ autoQueen: !settings.autoQueen });
              }}
              className={`w-12 h-6 rounded-full transition-colors relative p-0.5 shrink-0 cursor-pointer ${
                settings.autoQueen ? 'bg-[#cfa858]' : 'bg-stone-800'
              }`}
              aria-label="Toggle Auto-Promote to Queen"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                  settings.autoQueen ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Flip Board */}
          <div className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-[#140b06]/80 border border-stone-800">
            <div className="flex items-center gap-3 min-w-0">
              <RotateCcw className="w-5 h-5 text-[#cfa858] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-stone-200 truncate">Flip Board Perspective</div>
                <div className="text-[11px] text-stone-400 truncate">Play from Black&apos;s perspective</div>
              </div>
            </div>
            <button
              onClick={() => {
                sounds.playClick();
                onUpdateSettings({ flippedBoard: !settings.flippedBoard });
              }}
              className={`w-12 h-6 rounded-full transition-colors relative p-0.5 shrink-0 cursor-pointer ${
                settings.flippedBoard ? 'bg-[#cfa858]' : 'bg-stone-800'
              }`}
              aria-label="Toggle Flip Board Perspective"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                  settings.flippedBoard ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Done Button */}
        <button
          onClick={() => {
            sounds.playClick();
            onClose();
          }}
          className="shrink-0 w-full mt-4 py-2.5 rounded-xl tactile-btn font-bold text-sm text-[#f5eedc] border border-[#cfa858]/40 uppercase tracking-wider cursor-pointer"
        >
          Save &amp; Close
        </button>
      </div>
    </div>
  );
};
