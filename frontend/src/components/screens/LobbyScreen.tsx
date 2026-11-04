import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Lock,
  Plus,
  Sliders,
  Users,
} from 'lucide-react';
import { GameView } from '@/types/game';
import Button from '@/components/ui/Button';
import RoomCode from '@/components/ui/RoomCode';
import PlayerCard from '@/components/ui/PlayerCard';
import ColorPicker from '@/components/ui/ColorPicker';
import Dialog from '@/components/ui/Dialog';
import Stepper from '@/components/ui/Stepper';
import PhaseHeader from '@/components/ui/PhaseHeader';
import CustomWordsEditor from '@/components/ui/CustomWordsEditor';
export default function LobbyScreen({ gameState }: { gameState: GameView }) {
  const {
    players,
    myId,
    isHost,
    settings,
    categories,
    customWords,
    actions,
    roomCode,
  } = gameState;
  const [dialog, setDialog] = useState<'colors' | 'packs' | 'words' | null>(
    null,
  );
  const [packError, setPackError] = useState('');
  const online = players.filter((p) => !p.disconnected);
  const maxImposters = Math.max(1, Math.ceil(online.length / 5));
  const allIds = categories.map((category) => category.id);
  const selected = settings.selectedCategories?.length
    ? settings.selectedCategories
    : allIds;
  const allSelected = allIds.every((id) => selected.includes(id));
  const customOnly = selected.length === 1 && selected[0] === 'custom_only';
  const packSummary = customOnly
    ? 'Custom words only'
    : allSelected
      ? `All ${categories.length} Packs${selected.includes('custom_only') ? ' + custom' : ''}`
      : `${selected.length} word packs`;
  const canStart =
    online.length >= 3 &&
    settings.imposterCount <= maxImposters &&
    !(customOnly && !customWords.length);
  const startReason =
    online.length < 3
      ? `Waiting for ${3 - online.length} more ${3 - online.length === 1 ? 'player' : 'players'}. Share your room code.`
      : settings.imposterCount > maxImposters
        ? `Choose ${maxImposters} or fewer imposters for this group.`
        : customOnly && !customWords.length
          ? 'Add a custom word or choose another word pack.'
          : 'Everyone online will get a secret role. Phones at the ready.';
  const togglePack = (id: string) => {
    const next = selected.includes(id)
      ? selected.filter((item) => item !== id)
      : [...selected, id];
    if (!next.length) {
      setPackError('Keep at least one word pack selected.');
      return;
    }
    setPackError('');
    actions.updateSettings({ selectedCategories: next, wordCategory: next[0] });
  };
  return (
    <div className="game-page">
      <PhaseHeader
        step={0}
        label="THE LOBBY"
        title="The usual suspects."
        description={
          isHost
            ? 'Gather your friends. Set the scene. Let the bluffing begin.'
            : 'You’re in. Get comfortable while your host sets things up.'
        }
      />
      <div className="lobby-grid">
        <div className="stack lobby-main">
          <RoomCode code={roomCode} />
          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">THE GUEST LIST</span>
                <h2>
                  Players{' '}
                  <span className="heading-count">
                    {online.length}
                    <span> / {settings.maxPlayers}</span>
                  </span>
                </h2>
              </div>
              <span className="badge badge--live">
                <span className="status-dot" /> {online.length} online
              </span>
            </div>
            {players.length > online.length && (
              <div className="inline-notice">
                {players.length - online.length} reconnecting. Only online
                players join the next game.
              </div>
            )}
            <div className="player-grid">
              {players.map((player) => (
                <PlayerCard
                  key={player.id}
                  player={player}
                  isMe={player.id === myId}
                  onTap={() => setDialog('colors')}
                />
              ))}
              {players.length < settings.maxPlayers && (
                <div className="empty-seat">
                  <Plus size={18} />
                  <span>Room for one more.</span>
                </div>
              )}
            </div>
            <p className="panel-footnote">
              Tap your card to pick a color. Everyone plays on their own phone.
            </p>
          </section>
          <div className="lobby-tip">
            <span className="tiny-spark">✳</span>
            <p>
              <strong>A little tip for the table</strong>
              <br />
              Save the obvious clues for another game. The fun is in saying just
              enough.
            </p>
          </div>
        </div>
        <aside className="lobby-settings">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">SET THE SCENE</span>
                <h2>Game settings</h2>
              </div>
              {isHost ? <Sliders size={20} /> : <Lock size={18} />}
            </div>
            {!isHost && (
              <p className="small muted">Your host controls these settings.</p>
            )}
            <div className="setting-row">
              <div>
                <strong>Imposters</strong>
                <p>Up to {maxImposters} for this group.</p>
              </div>
              {isHost ? (
                <Stepper
                  label="Imposters"
                  value={settings.imposterCount}
                  min={1}
                  max={maxImposters}
                  onChange={(value) =>
                    actions.updateSettings({
                      imposterCount: Math.min(maxImposters, value),
                    })
                  }
                />
              ) : (
                <span className="setting-value">{settings.imposterCount}</span>
              )}
            </div>
            <div className="setting-row">
              <div>
                <strong>Voting time</strong>
                <p>
                  {settings.votingTimerSeconds
                    ? 'Keep the pressure on.'
                    : 'Ends when everyone online has voted.'}
                </p>
              </div>
              {isHost ? (
                <select
                  aria-label="Voting time"
                  value={settings.votingTimerSeconds}
                  onChange={(e) =>
                    actions.updateSettings({
                      votingTimerSeconds: Number(e.target.value),
                    })
                  }
                >
                  {[5, 10, 15, 20, 25, 30].map((seconds) => (
                    <option key={seconds} value={seconds}>
                      {seconds} seconds
                    </option>
                  ))}
                  {settings.votingTimerSeconds > 0 &&
                    settings.votingTimerSeconds % 5 !== 0 && (
                      <option value={settings.votingTimerSeconds}>
                        {settings.votingTimerSeconds} seconds
                      </option>
                    )}
                  <option value={0}>No timer</option>
                </select>
              ) : (
                <span className="setting-value">
                  {settings.votingTimerSeconds
                    ? `${settings.votingTimerSeconds}s`
                    : 'No timer'}
                </span>
              )}
            </div>
            <button
              type="button"
              className="pack-picker"
              disabled={!isHost}
              onClick={() => setDialog('packs')}
            >
              <span className="pack-icon">
                <BookOpen size={20} />
              </span>
              <span>
                <strong>Word packs</strong>
                <small>{packSummary}</small>
              </span>
              {isHost && <ChevronRight size={18} />}
            </button>
            <details className="advanced-settings">
              <summary>
                Make it your own <ChevronDown size={16} />
              </summary>
              <div className="advanced-content">
                <div className="setting-row">
                  <div>
                    <strong>Room size</strong>
                    <p>Space for your whole group.</p>
                  </div>
                  {isHost ? (
                    <Stepper
                      label="Room size"
                      value={settings.maxPlayers}
                      min={Math.max(3, players.length)}
                      max={20}
                      onChange={(maxPlayers) =>
                        actions.updateSettings({ maxPlayers })
                      }
                    />
                  ) : (
                    <strong>{settings.maxPlayers}</strong>
                  )}
                </div>
                {[
                  {
                    key: 'hintMode' as const,
                    title: 'Help the imposters',
                    text: 'Give them a one-word hint.',
                    icon: Lightbulb,
                  },
                  {
                    key: 'meaningMode' as const,
                    title: 'Explain the word',
                    text: 'Show crewmates its meaning.',
                    icon: BookOpen,
                  },
                ].map((option) => (
                  <label className="toggle-row" key={option.key}>
                    <option.icon size={18} />
                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.text}</small>
                    </span>
                    <input
                      className="toggle"
                      type="checkbox"
                      checked={settings[option.key]}
                      disabled={!isHost}
                      onChange={(e) =>
                        actions.updateSettings({
                          [option.key]: e.target.checked,
                        })
                      }
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="pack-picker"
                  disabled={!isHost}
                  onClick={() => setDialog('words')}
                >
                  <span>
                    <strong>Your custom words</strong>
                    <small>
                      {customWords.length
                        ? `${customWords.length} ${customWords.length === 1 ? 'word' : 'words'} in your pack`
                        : 'Inside jokes welcome.'}
                    </small>
                  </span>
                  {isHost && <Plus size={18} />}
                </button>
              </div>
            </details>
          </section>
          <div className="lobby-start">
            <p className="small muted">
              {isHost
                ? startReason
                : 'Your host will start when the group is ready.'}
            </p>
            {isHost ? (
              <Button
                fullWidth
                disabled={!canStart}
                onClick={actions.startGame}
              >
                {online.length < 3
                  ? 'Need at least 3 players'
                  : 'Start the game'}
                <ArrowRight size={19} />
              </Button>
            ) : (
              <div className="waiting-host">
                <span className="status-dot" /> Waiting for the host
              </div>
            )}
            <span className="small muted">
              <Users size={13} /> Same room. Different alibis.
            </span>
          </div>
        </aside>
      </div>
      {dialog === 'colors' && (
        <ColorPicker
          currentColor={players.find((p) => p.id === myId)?.color ?? 'red'}
          occupiedColors={players.map((p) => p.color)}
          onSelect={actions.changeColor}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'packs' && isHost && (
        <Dialog
          title="Pick your talking points."
          description="Mix a few favorites or keep everyone guessing with every pack."
          onClose={() => setDialog(null)}
          wide
        >
          <div className="button-row pack-quick-actions">
            <Button
              variant="secondary"
              onClick={() =>
                actions.updateSettings({
                  selectedCategories: allIds,
                  wordCategory: allIds[0],
                })
              }
            >
              All built-in packs
            </Button>
            <Button
              variant="secondary"
              disabled={!customWords.length}
              onClick={() =>
                actions.updateSettings({
                  selectedCategories: ['custom_only'],
                  wordCategory: 'custom_only',
                })
              }
            >
              Just custom words
            </Button>
          </div>
          <div className="pack-grid">
            {[
              ...categories,
              {
                id: 'custom_only',
                label: `Custom words (${customWords.length})`,
              },
            ].map((category) => (
              <label
                key={category.id}
                className={`pack-option ${selected.includes(category.id) ? 'is-selected' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(category.id)}
                  onChange={() => togglePack(category.id)}
                />
                <BookOpen size={19} />
                <strong>{category.label}</strong>
                {selected.includes(category.id) && <Check size={17} />}
              </label>
            ))}
          </div>
          {packError && (
            <p className="field-error" role="status">
              {packError}
            </p>
          )}
          <Button fullWidth onClick={() => setDialog(null)}>
            Done <Check size={18} />
          </Button>
        </Dialog>
      )}
      {dialog === 'words' && isHost && (
        <CustomWordsEditor
          gameState={gameState}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
