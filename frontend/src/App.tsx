import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  HelpCircle,
  LogOut,
  Palette,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import HomeScreen from '@/components/screens/HomeScreen';
import PhaseGate from '@/components/ui/PhaseGate';
import Dialog from '@/components/ui/Dialog';
import Button from '@/components/ui/Button';
import HowToPlay from '@/components/ui/HowToPlay';
import { MaskMark } from '@/components/ui/CardArtwork';
import { toggleMute, getIsMuted } from '@/lib/audioManager';
import { THEMES, getSavedTheme, applyTheme } from '@/lib/themeManager';
export default function App() {
  const game = useGame();
  const [muted, setMuted] = useState(getIsMuted);
  const [theme, setTheme] = useState(getSavedTheme);
  const [dialog, setDialog] = useState<'help' | 'appearance' | 'leave' | null>(
    null,
  );
  const connected = game.connectionStatus === 'connected';
  const view = {
    ...game,
    actions: { ...game.actions, leaveRoom: () => setDialog('leave') },
  };
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    document.title = game.roomCode
      ? `${game.phase === 'lobby' ? 'Lobby' : 'Game on'} · ${game.roomCode} | Imposter`
      : 'Imposter — The word game with trust issues';
    const heading = document.querySelector<HTMLElement>('#main-content h1');
    if (heading && game.roomCode) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [game.phase, game.roomCode]);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to game
      </a>
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">
            <MaskMark />
          </span>
          <span className="brand-name">
            imposter<span className="brand-period">.</span>
            <small>THE WORD PARTY</small>
          </span>
        </div>
        <nav className="header-actions" aria-label="Game tools">
          <button
            type="button"
            className="help-button"
            aria-label="How to play"
            onClick={() => setDialog('help')}
          >
            <HelpCircle size={17} />
            <span>How to play</span>
          </button>
          <span className="nav-divider" />
          <button
            type="button"
            className="icon-button"
            onClick={() => {
              setMuted(toggleMute());
            }}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-pressed={muted}
          >
            <span>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</span>
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => setDialog('appearance')}
            aria-label="Change appearance"
          >
            <Palette size={18} />
          </button>
          {game.roomCode && (
            <button
              type="button"
              className="icon-button leave-icon"
              onClick={() => setDialog('leave')}
              aria-label="Leave room"
            >
              <LogOut size={18} />
            </button>
          )}
        </nav>
      </header>
      <main id="main-content" className="app-main">
        {!connected && (
          <div className="connection-banner" role="status" aria-live="polite">
            <WifiOff size={18} />
            <div>
              <strong>
                {game.roomCode
                  ? 'Finding our way back to the table…'
                  : 'Connecting to the party…'}
              </strong>
              <span>
                {game.roomCode
                  ? 'Keep this tab open. We’ll restore your seat automatically.'
                  : 'You can get your alias ready while we connect.'}
              </span>
            </div>
            <span className="connection-spinner" aria-hidden="true" />
          </div>
        )}
        {game.error && (
          <div role="alert" className="error-banner">
            <AlertCircle size={18} />
            <span>{game.error}</span>
            <button
              type="button"
              className="icon-button"
              aria-label="Dismiss error"
              onClick={game.actions.clearError}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <fieldset
          className="game-stage"
          disabled={Boolean(game.roomCode && !connected)}
          aria-busy={Boolean(game.roomCode && !connected)}
          aria-label="Party game"
        >
          {game.roomCode ? (
            <PhaseGate gameState={view} />
          ) : (
            <HomeScreen gameState={view} />
          )}
        </fieldset>
      </main>
      <footer className="app-footer">
        <span>GOOD COMPANY. QUESTIONABLE ALIBIS.</span>
        <span className="footer-credit">
          A game by{' '}
          <a
            href="https://github.com/NOVA-PRJECT/imposter-party"
            target="_blank"
            rel="noopener noreferrer"
          >
            NOVA PROJECT
          </a>
          <span className="footer-connection">
            <span className={`status-dot ${!connected ? 'is-offline' : ''}`} />
            {connected ? 'All connected' : 'Reconnecting'}
          </span>
        </span>
      </footer>
      {dialog === 'help' && <HowToPlay onClose={() => setDialog(null)} />}
      {dialog === 'appearance' && (
        <Dialog
          title="Set the mood."
          description="Your screen, your style. This only changes how the game looks on your device."
          onClose={() => setDialog(null)}
        >
          <div className="theme-grid">
            {THEMES.map((option) => (
              <button
                type="button"
                className={`theme-option ${theme === option.id ? 'is-selected' : ''}`}
                key={option.id}
                aria-pressed={theme === option.id}
                onClick={() => setTheme(option.id)}
              >
                <span
                  className="theme-preview"
                  style={{ background: option.previewColors.bg }}
                >
                  <span style={{ background: option.previewColors.surface }} />
                  <i style={{ background: option.previewColors.accent }} />
                </span>
                <strong>{option.name}</strong>
                {theme === option.id && <Check size={16} />}
              </button>
            ))}
          </div>
          <Button fullWidth onClick={() => setDialog(null)}>
            Looks good <ArrowRight size={17} />
          </Button>
        </Dialog>
      )}
      {dialog === 'leave' && (
        <Dialog
          title="Calling it a night?"
          description={
            game.phase === 'lobby'
              ? 'You’ll leave this room. You can join again with the room code.'
              : 'Leaving gives up your seat in this game. Stay to watch the reveal or join the next game.'
          }
          onClose={() => setDialog(null)}
        >
          <div className="button-row">
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Stay at the table
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                game.actions.leaveRoom();
                setDialog(null);
              }}
            >
              Leave room <LogOut size={16} />
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
