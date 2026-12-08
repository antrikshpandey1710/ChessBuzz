import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Chess,
  ChessInstance,
  Square,
  Difficulty,
  botSettings,
  chooseBotMove,
  getHintMove,
  getCapturedPieces,
  HintResult,
} from '../chessEngine';
import { ChessPiece3D } from './ChessPiece3D';
import { PromotionModal } from './PromotionModal';
import { GameOverModal } from './GameOverModal';
import { SettingsModal, GameSettings } from './SettingsModal';
import { sounds } from '../utils/audio';
import {
  Home,
  RotateCcw,
  Sparkles,
  Settings,
  HelpCircle,
  RefreshCw,
  Eye,
  X,
} from 'lucide-react';

interface GameScreenProps {
  difficulty: Difficulty;
  gameMode: 'ai' | 'pass_play';
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onBackToMenu: () => void;
  onRecordGameResult: (result: 'win' | 'loss' | 'draw', difficulty: Difficulty) => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  difficulty,
  gameMode,
  settings,
  onUpdateSettings,
  onBackToMenu,
  onRecordGameResult,
}) => {
  // Game instance
  const [game, setGame] = useState<ChessInstance>(() => new Chess());
  const [boardState, setBoardState] = useState<ReturnType<ChessInstance['board']>>(() => game.board());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [hint, setHint] = useState<HintResult | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [isGameOverModalOpen, setIsGameOverModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [recordedGameOver, setRecordedGameOver] = useState(false);

  // Viewport-fit layout measurements
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const boardSlotRef = useRef<HTMLDivElement | null>(null);
  const [useSideControls, setUseSideControls] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 560 && window.innerWidth >= window.innerHeight * 0.92 : true
  );
  const [boardFrameSize, setBoardFrameSize] = useState<number>(0);

  const botTimeoutRef = useRef<number | null>(null);

  const clearBotTimer = () => {
    if (botTimeoutRef.current !== null) {
      window.clearTimeout(botTimeoutRef.current);
      botTimeoutRef.current = null;
    }
  };

  // Observe arena dimensions to switch between side controls (landscape/desktop) and bottom controls (portrait/mobile)
  useEffect(() => {
    const arenaEl = arenaRef.current;
    if (!arenaEl) return;

    const updateOrientation = () => {
      const rect = arenaEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setUseSideControls(rect.width >= 560 && rect.width >= rect.height * 0.92);
      }
    };

    updateOrientation();
    const observer = new ResizeObserver(updateOrientation);
    observer.observe(arenaEl);
    return () => observer.disconnect();
  }, []);

  // Observe the exact available space for the chessboard so it never overflows horizontally or vertically
  useEffect(() => {
    const slotEl = boardSlotRef.current;
    if (!slotEl) return;

    const updateBoardSize = () => {
      const rect = slotEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const fitted = Math.max(160, Math.floor(Math.min(rect.width, rect.height, 640)));
        setBoardFrameSize(fitted);
      }
    };

    updateBoardSize();
    const observer = new ResizeObserver(updateBoardSize);
    observer.observe(slotEl);
    return () => observer.disconnect();
  }, [useSideControls]);

  // Compute legal destination squares for the currently selected piece
  const legalMoves = useMemo(() => {
    if (!selectedSquare || !settings.showLegalMoves) return [];
    const moves = game.moves({ square: selectedSquare, verbose: true });
    return moves.map((m) => ({
      to: m.to as Square,
      captured: !!m.captured,
    }));
  }, [game, selectedSquare, settings.showLegalMoves]);

  // Find King square under check
  const checkSquare = useMemo<Square | null>(() => {
    if (!game.in_check()) return null;
    const turn = game.turn();
    const board = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return (String.fromCharCode(97 + c) + (8 - r)) as Square;
        }
      }
    }
    return null;
  }, [game, boardState]);

  // Captured pieces & material delta
  const capturedInfo = useMemo(() => {
    return getCapturedPieces(game);
  }, [game, boardState]);

  // Check Game Over and trigger modal / stats record
  useEffect(() => {
    if (game.game_over() && !recordedGameOver) {
      setRecordedGameOver(true);
      const isMate = game.in_checkmate();
      const isDraw = game.in_draw();

      if (isMate) {
        const winner = game.turn() === 'w' ? 'b' : 'w';
        if (winner === 'w') {
          sounds.playVictory();
          onRecordGameResult('win', difficulty);
        } else {
          sounds.playDefeat();
          onRecordGameResult('loss', difficulty);
        }
      } else if (isDraw) {
        sounds.playClick();
        onRecordGameResult('draw', difficulty);
      }

      const timer = window.setTimeout(() => {
        setIsGameOverModalOpen(true);
      }, 700);

      return () => window.clearTimeout(timer);
    }
  }, [game, boardState, recordedGameOver, difficulty, onRecordGameResult]);

  // Execute Bot move
  const executeBotMove = useCallback((currentGame: ChessInstance) => {
    if (currentGame.game_over() || currentGame.turn() !== 'b') {
      setIsBotThinking(false);
      return;
    }

    const move = chooseBotMove(currentGame, difficulty);
    if (move) {
      const result = currentGame.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion || 'q',
      });

      if (result) {
        setLastMove({ from: move.from as Square, to: move.to as Square });
        if (result.captured) {
          sounds.playCapture();
        } else {
          sounds.playMove();
        }

        if (currentGame.in_check()) {
          sounds.playCheck();
        }
      }
    }

    setBoardState([...currentGame.board()]);
    setIsBotThinking(false);
  }, [difficulty]);

  // Handle Square Selection and Move Execution
  const handleSquareClick = (square: Square) => {
    if (isBotThinking || game.game_over()) return;

    // Clear active hint on any user click
    if (hint) setHint(null);

    const piece = game.get(square);
    const playerTurn = game.turn();

    // In AI mode, player plays White
    if (gameMode === 'ai' && playerTurn !== 'w') return;

    if (!selectedSquare) {
      if (!piece || piece.color !== playerTurn) return;
      sounds.playClick();
      setSelectedSquare(square);
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }

    // Check if move is pawn promotion
    const movingPiece = game.get(selectedSquare);
    const isPawnPromotion =
      movingPiece?.type === 'p' &&
      ((movingPiece.color === 'w' && square[1] === '8') ||
        (movingPiece.color === 'b' && square[1] === '1'));

    if (isPawnPromotion) {
      // Validate if legal move
      const legal = game
        .moves({ square: selectedSquare, verbose: true })
        .some((m) => m.to === square);

      if (legal) {
        if (settings.autoQueen) {
          finalizeMove(selectedSquare, square, 'q');
        } else {
          setPendingPromotion({ from: selectedSquare, to: square });
        }
        return;
      }
    }

    // Standard Move Attempt
    const success = finalizeMove(selectedSquare, square);
    if (!success) {
      if (piece && piece.color === playerTurn) {
        sounds.playClick();
        setSelectedSquare(square);
      } else {
        setSelectedSquare(null);
      }
    }
  };

  const finalizeMove = (from: Square, to: Square, promotionPiece: 'q' | 'r' | 'b' | 'n' = 'q'): boolean => {
    const move = game.move({
      from,
      to,
      promotion: promotionPiece,
    });

    if (move === null) {
      return false;
    }

    setSelectedSquare(null);
    setLastMove({ from, to });
    setBoardState([...game.board()]);

    if (move.captured) {
      sounds.playCapture();
    } else {
      sounds.playMove();
    }

    if (game.in_check()) {
      sounds.playCheck();
    }

    if (!game.game_over() && gameMode === 'ai' && game.turn() === 'b') {
      setIsBotThinking(true);
      const delay = botSettings[difficulty].timeDelay;
      botTimeoutRef.current = window.setTimeout(() => {
        executeBotMove(game);
      }, delay);
    }

    return true;
  };

  // Undo Move
  const handleUndo = () => {
    if (isBotThinking || game.history().length === 0) return;
    clearBotTimer();

    sounds.playClick();
    if (gameMode === 'ai') {
      // Undo bot move then player move to return to White's turn
      game.undo();
      if (game.history().length > 0) {
        game.undo();
      }
    } else {
      game.undo();
    }

    const history = game.history({ verbose: true });
    if (history.length > 0) {
      const last = history[history.length - 1];
      setLastMove({ from: last.from as Square, to: last.to as Square });
    } else {
      setLastMove(null);
    }

    setSelectedSquare(null);
    setHint(null);
    setRecordedGameOver(false);
    setIsGameOverModalOpen(false);
    setBoardState([...game.board()]);
  };

  // Hint Generator
  const handleHint = () => {
    if (isBotThinking || game.game_over()) return;
    sounds.playClick();
    const result = getHintMove(game);
    if (result) {
      setHint(result);
      setSelectedSquare(result.from);
    }
  };

  // Restart / Rematch
  const handleRestart = () => {
    clearBotTimer();
    sounds.playClick();
    const newGame = new Chess();
    setGame(newGame);
    setBoardState([...newGame.board()]);
    setSelectedSquare(null);
    setLastMove(null);
    setHint(null);
    setIsBotThinking(false);
    setRecordedGameOver(false);
    setIsGameOverModalOpen(false);
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => clearBotTimer();
  }, []);

  // Board indexing based on orientation
  const files = useMemo(() => (settings.flippedBoard ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), [settings.flippedBoard]);
  const ranks = useMemo(() => (settings.flippedBoard ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]), [settings.flippedBoard]);

  // Turn description
  const turnColor = game.turn();
  const currentMoveNum = Math.floor(game.history().length / 2) + 1;

  let turnText = turnColor === 'w' ? "White's move" : "Black's move";
  if (isBotThinking) {
    turnText = 'Thinking...';
  } else if (game.in_checkmate()) {
    turnText = 'Checkmate';
  } else if (game.in_draw()) {
    turnText = 'Draw';
  } else if (game.in_check()) {
    turnText = `Check · ${turnColor === 'w' ? 'White' : 'Black'}`;
  }

  const controlBtnClass = useSideControls
    ? 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl tactile-btn text-[#cfa858] cursor-pointer group shrink-0'
    : 'w-10 h-10 rounded-xl tactile-btn text-[#cfa858] cursor-pointer group shrink-0';

  const leftControls = (
    <>
      <button
        onClick={() => {
          sounds.playClick();
          onBackToMenu();
        }}
        className={controlBtnClass}
        title="Main Menu"
        aria-label="Main Menu"
      >
        <Home className="w-5 h-5 transition-transform group-hover:scale-110" />
      </button>

      <button
        onClick={handleRestart}
        className={controlBtnClass}
        title="Restart Game"
        aria-label="Restart Game"
      >
        <RefreshCw className="w-5 h-5 transition-transform group-hover:rotate-180 duration-300" />
      </button>

      <button
        onClick={() => {
          sounds.playClick();
          onUpdateSettings({ flippedBoard: !settings.flippedBoard });
        }}
        className={controlBtnClass}
        title="Flip Board"
        aria-label="Flip Board"
      >
        <Eye className="w-5 h-5 transition-transform group-hover:scale-110" />
      </button>
    </>
  );

  const rightControls = (
    <>
      <button
        onClick={handleUndo}
        disabled={isBotThinking || game.history().length === 0}
        className={`${controlBtnClass} ${
          game.history().length === 0 ? 'opacity-40 cursor-not-allowed' : ''
        }`}
        title="Undo Move"
        aria-label="Undo Move"
      >
        <RotateCcw className="w-5 h-5 transition-transform group-hover:-rotate-90 duration-200" />
      </button>

      <button
        onClick={handleHint}
        disabled={isBotThinking || game.game_over()}
        className={controlBtnClass}
        title="Strategic Hint"
        aria-label="Strategic Hint"
      >
        <HelpCircle className="w-5 h-5 transition-transform group-hover:scale-110" />
      </button>

      <button
        onClick={() => {
          sounds.playClick();
          setIsSettingsOpen(true);
        }}
        className={controlBtnClass}
        title="Game Settings"
        aria-label="Game Settings"
      >
        <Settings className="w-5 h-5 transition-transform group-hover:rotate-90 duration-300" />
      </button>
    </>
  );

  return (
    <div className="relative w-full h-full max-h-full wood-tabletop flex flex-col justify-between gap-2 overflow-hidden select-none safe-viewport">
      {/* Compact Single-Line Top Status Bar */}
      <div className="shrink-0 w-full flex items-center justify-between gap-2 px-1 max-w-5xl mx-auto z-10 min-w-0">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="font-bold text-[#cfa858] truncate">
            {gameMode === 'ai' ? botSettings[difficulty].name : 'Pass & Play'}
          </span>
          <span aria-hidden="true" className="text-stone-600 shrink-0">·</span>
          <span className="font-semibold text-stone-400 tabular-nums whitespace-nowrap shrink-0">
            Move {currentMoveNum}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              turnColor === 'w' ? 'bg-[#fdfaf3] ring-1 ring-stone-400' : 'bg-[#15171b] ring-1 ring-[#cfa858]'
            }`}
          />
          <span
            className={`text-xs font-bold tracking-wide whitespace-nowrap ${
              isBotThinking
                ? 'text-amber-300'
                : game.in_check()
                ? 'text-rose-400'
                : 'text-stone-200'
            }`}
          >
            {turnText}
          </span>
        </div>
      </div>

      {/* Main Game Arena (Auto-fits inside remaining screen space) */}
      <div
        ref={arenaRef}
        className={`relative flex-1 min-h-0 min-w-0 w-full max-w-5xl mx-auto flex ${
          useSideControls ? 'flex-row gap-3 sm:gap-5' : 'flex-col gap-2'
        } items-center justify-center z-10`}
      >
        {/* Non-Layout-Shifting Floating Hint Toast */}
        {hint && (
          <div className="absolute top-1 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-1rem)] px-3 py-1 rounded-lg bg-[#121e29]/95 border border-sky-400/50 text-xs font-medium text-sky-100 flex items-center gap-2 shadow-xl">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">Hint: {hint.explanation}</span>
            <button
              onClick={() => setHint(null)}
              className="text-sky-300/80 hover:text-white shrink-0 cursor-pointer"
              aria-label="Dismiss hint"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Left Side Tactile Controls (Landscape / Desktop) */}
        {useSideControls && (
          <div className="shrink-0 flex flex-col gap-2.5 sm:gap-3 z-20">
            {leftControls}
          </div>
        )}

        {/* Dynamically Measured Chessboard Slot */}
        <div
          ref={boardSlotRef}
          className="flex-1 min-w-0 min-h-0 w-full h-full flex items-center justify-center overflow-hidden"
        >
          <div
            className="chess-board-frame shrink-0"
            style={
              boardFrameSize > 0
                ? { width: `${boardFrameSize}px`, height: `${boardFrameSize}px` }
                : { width: 'min(62dvh, 88vw, 520px)', height: 'min(62dvh, 88vw, 520px)' }
            }
          >
            {/* The 8x8 Board Grid */}
            <div className="chess-board-inner w-full h-full grid grid-cols-8 grid-rows-8">
              {ranks.map((rank, rankIdx) =>
                files.map((file, fileIdx) => {
                  const squareName = `${file}${rank}` as Square;
                  const piece = game.get(squareName);
                  const isLight = (fileIdx + rankIdx) % 2 === 0;

                  const isSelected = selectedSquare === squareName;
                  const isLastMoveSquare =
                    lastMove && (lastMove.from === squareName || lastMove.to === squareName);
                  const isCheckSquare = checkSquare === squareName;
                  const isHintSquare = hint && (hint.from === squareName || hint.to === squareName);

                  const isLegalDest = legalMoves.find((m) => m.to === squareName);

                  return (
                    <div
                      key={squareName}
                      onClick={() => handleSquareClick(squareName)}
                      className={`relative w-full h-full flex items-center justify-center cursor-pointer transition-colors duration-75 ${
                        isLight ? 'square-light' : 'square-dark'
                      } ${isSelected ? 'square-selected' : ''} ${
                        isLastMoveSquare ? 'square-last-move' : ''
                      } ${isCheckSquare ? 'square-check' : ''} ${
                        isHintSquare ? 'square-hint' : ''
                      }`}
                    >
                      {/* Rank / File Coordinate Labels */}
                      {settings.showCoordinates && (
                        <>
                          {fileIdx === 0 && (
                            <span
                              className={`absolute top-0.5 left-0.5 sm:left-1 text-[8px] sm:text-[10px] leading-none font-black pointer-events-none select-none opacity-80 ${
                                isLight ? 'text-[#3b6845]' : 'text-[#eae5cb]'
                              }`}
                            >
                              {rank}
                            </span>
                          )}
                          {rankIdx === 7 && (
                            <span
                              className={`absolute bottom-0.5 right-0.5 sm:right-1 text-[8px] sm:text-[10px] leading-none font-black pointer-events-none select-none opacity-80 ${
                                isLight ? 'text-[#3b6845]' : 'text-[#eae5cb]'
                              }`}
                            >
                              {file}
                            </span>
                          )}
                        </>
                      )}

                      {/* 3D Realistic Chess Piece */}
                      {piece && (
                        <div className="w-full h-full flex items-center justify-center piece-container z-10">
                          <ChessPiece3D type={piece.type} color={piece.color} />
                        </div>
                      )}

                      {/* Legal Move Dot Marker */}
                      {isLegalDest && !isLegalDest.captured && (
                        <div className="legal-move-dot" />
                      )}

                      {/* Legal Move Capture Ring */}
                      {isLegalDest && isLegalDest.captured && (
                        <div className="legal-capture-ring" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Side Tactile Controls (Landscape / Desktop) */}
        {useSideControls && (
          <div className="shrink-0 flex flex-col gap-2.5 sm:gap-3 z-20">
            {rightControls}
          </div>
        )}

        {/* Horizontal Tactile Control Row (Portrait / Narrow Mobile) */}
        {!useSideControls && (
          <div className="shrink-0 w-full flex items-center justify-center gap-2 z-20">
            {leftControls}
            {rightControls}
          </div>
        )}
      </div>

      {/* Bottom Compact Information Plate (Captured Pieces & Material Advantage) */}
      <div className="shrink-0 w-full max-w-2xl mx-auto info-plate px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2 z-10 min-w-0">
        {/* White (Player) Captured Shelf */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <div className="w-5 h-5 rounded-md bg-[#f5eedc]/90 border border-stone-400 flex items-center justify-center p-0.5 shadow-sm shrink-0">
            <ChessPiece3D type="k" color="w" />
          </div>
          <div className="flex items-center overflow-hidden min-w-0">
            {capturedInfo.blackCaptured.slice(0, 7).map((type, i) => (
              <div key={i} className="w-4 h-4 -ml-1.5 first:ml-0 opacity-90 shrink-0" title={type.toUpperCase()}>
                <ChessPiece3D type={type} color="b" />
              </div>
            ))}
            {capturedInfo.whiteDiff > 0 && (
              <span className="text-[10px] font-black text-emerald-400 ml-1 tabular-nums shrink-0">
                +{capturedInfo.whiteDiff}
              </span>
            )}
          </div>
        </div>

        {/* Center Match Status */}
        <div className="text-center shrink-0">
          <span className="text-[10px] font-bold tracking-wider text-[#cfa858]/80 whitespace-nowrap">
            {gameMode === 'ai' ? 'Vs Computer' : '2-Player'}
          </span>
        </div>

        {/* Black (AI/Opponent) Captured Shelf */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 min-w-0 flex-1">
          <div className="flex items-center justify-end overflow-hidden min-w-0">
            {capturedInfo.blackDiff > 0 && (
              <span className="text-[10px] font-black text-rose-400 mr-1 tabular-nums shrink-0">
                +{capturedInfo.blackDiff}
              </span>
            )}
            {capturedInfo.whiteCaptured.slice(0, 7).map((type, i) => (
              <div key={i} className="w-4 h-4 -mr-1.5 last:mr-0 opacity-90 shrink-0" title={type.toUpperCase()}>
                <ChessPiece3D type={type} color="w" />
              </div>
            ))}
          </div>
          <div className="w-5 h-5 rounded-md bg-[#181a1f] border border-[#cfa858]/40 flex items-center justify-center p-0.5 shadow-sm shrink-0">
            <ChessPiece3D type="k" color="b" />
          </div>
        </div>
      </div>

      {/* Promotion Dialog Modal */}
      <PromotionModal
        isOpen={pendingPromotion !== null}
        color={game.turn()}
        onSelect={(pieceType) => {
          if (pendingPromotion) {
            finalizeMove(pendingPromotion.from, pendingPromotion.to, pieceType);
            setPendingPromotion(null);
          }
        }}
      />

      {/* Game Over Modal */}
      <GameOverModal
        isOpen={isGameOverModalOpen}
        isCheckmate={game.in_checkmate()}
        isDraw={game.in_draw()}
        winner={game.in_checkmate() ? (game.turn() === 'w' ? 'b' : 'w') : null}
        mode={gameMode}
        onRematch={handleRestart}
        onHome={onBackToMenu}
        onClose={() => setIsGameOverModalOpen(false)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
      />
    </div>
  );
};
