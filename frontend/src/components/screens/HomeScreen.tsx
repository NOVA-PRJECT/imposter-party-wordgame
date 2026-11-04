import React, { useState, useEffect } from 'react';
import { ArrowRight, ArrowUpRight, Check, Clock, Users } from 'lucide-react';
import { GameView } from '@/types/game';
import Button from '@/components/ui/Button';
import Stepper from '@/components/ui/Stepper';
import CardArtwork from '@/components/ui/CardArtwork';
export default function HomeScreen({ gameState }: { gameState: GameView }) {
  const invitedCode =
    new URLSearchParams(window.location.search)
      .get('room')
      ?.replace(/[^a-z0-9]/gi, '')
      .toUpperCase()
      .slice(0, 6) || '';
  const [tab, setTab] = useState<'create' | 'join'>(
    invitedCode ? 'join' : 'create',
  );
  const [name, setName] = useState('');
  const [code, setCode] = useState(invitedCode);
  const [capacity, setCapacity] = useState(10);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setBusy(false);
  }, [gameState.error, gameState.connectionStatus]);
  useEffect(() => {
    if (!busy) return;
    const timeout = setTimeout(() => setBusy(false), 8000);
    return () => clearTimeout(timeout);
  }, [busy]);
  const connected = gameState.connectionStatus === 'connected';
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !connected || !name.trim()) return;
    gameState.actions.clearError();
    setBusy(true);
    if (tab === 'create') gameState.actions.createRoom(name.trim(), capacity);
    else gameState.actions.joinRoom(code, name.trim());
  };
  return (
    <div className="home-page">
      <div className="home-layout">
        <section className="home-hero">
          <span className="eyebrow hero-kicker">
            <span className="tiny-spark">✳</span> THE WORD GAME WITH TRUST
            ISSUES
          </span>
          <h1>
            Someone’s
            <br />
            <span>bluffing.</span>
          </h1>
          <p className="hero-description">
            Same room. One secret word.
            <br /> A suspiciously good time.
          </p>
          <div className="hero-meta">
            <span>
              <Users size={16} /> 3–20 friends
            </span>
            <span>
              <Clock size={16} /> Play at your pace
            </span>
          </div>
          <CardArtwork />
        </section>
        <section className="home-form-panel" aria-labelledby="setup-title">
          <div className="panel-tab">
            <span>LET THE MIND GAMES BEGIN</span>
            <ArrowUpRight size={18} />
          </div>
          <div className="home-form-inner">
            <span className="eyebrow">YOUR NEXT GAME NIGHT, SORTED.</span>
            <h2 id="setup-title">Make it a party.</h2>
            <p className="muted">All you need is a room full of friends.</p>
            <div
              className="segmented"
              role="tablist"
              aria-label="Room setup"
              onKeyDown={(event) => {
                if (
                  busy ||
                  !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
                    event.key,
                  )
                )
                  return;
                event.preventDefault();
                const next =
                  event.key === 'Home'
                    ? 'create'
                    : event.key === 'End'
                      ? 'join'
                      : tab === 'create'
                        ? 'join'
                        : 'create';
                setTab(next);
                gameState.actions.clearError();
                document
                  .getElementById(next === 'create' ? 'host-tab' : 'join-tab')
                  ?.focus();
              }}
            >
              <button
                type="button"
                role="tab"
                id="host-tab"
                disabled={busy}
                tabIndex={tab === 'create' ? 0 : -1}
                aria-selected={tab === 'create'}
                aria-controls="setup-form"
                onClick={() => {
                  setTab('create');
                  setBusy(false);
                  gameState.actions.clearError();
                }}
              >
                Host a room
              </button>
              <button
                type="button"
                role="tab"
                id="join-tab"
                disabled={busy}
                tabIndex={tab === 'join' ? 0 : -1}
                aria-selected={tab === 'join'}
                aria-controls="setup-form"
                onClick={() => {
                  setTab('join');
                  setBusy(false);
                  gameState.actions.clearError();
                }}
              >
                Join a room
              </button>
            </div>
            <form
              id="setup-form"
              role="tabpanel"
              aria-labelledby={tab === 'create' ? 'host-tab' : 'join-tab'}
              className="stack"
              onSubmit={submit}
            >
              {tab === 'join' && (
                <label className="field">
                  <span>Room code</span>
                  <input
                    className="code-input"
                    value={code}
                    onChange={(event) =>
                      setCode(
                        event.target.value
                          .replace(/[^a-z0-9]/gi, '')
                          .toUpperCase()
                          .slice(0, 6),
                      )
                    }
                    placeholder="ABC123"
                    minLength={6}
                    maxLength={6}
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                  <small>The 6-character code from your host.</small>
                </label>
              )}
              <label className="field">
                <span>What should we call you?</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={16}
                  placeholder="Your best alias"
                  autoComplete="nickname"
                  required
                />
                <small>Pick a name your friends will recognize.</small>
              </label>
              {tab === 'create' && (
                <div className="setting-row">
                  <div>
                    <strong>Room size</strong>
                    <p>Leave a seat for everyone.</p>
                  </div>
                  <Stepper
                    label="Room size"
                    value={capacity}
                    min={3}
                    max={20}
                    onChange={setCapacity}
                  />
                </div>
              )}
              <Button
                type="submit"
                fullWidth
                disabled={
                  busy ||
                  !connected ||
                  !name.trim() ||
                  (tab === 'join' && code.length !== 6)
                }
              >
                {busy
                  ? 'Getting your room ready…'
                  : !connected
                    ? 'Connecting…'
                    : tab === 'create'
                      ? 'Create room'
                      : 'Join the party'}
                <ArrowRight size={19} />
              </Button>
            </form>
            <div className="form-reassurance">
              <Check size={14} />
              <span>No sign-up. No downloads. Just good company.</span>
            </div>
          </div>
          <div className="form-panel-footer">
            <span className="mini-players">
              <i>A</i>
              <i>B</i>
              <i>?</i>
            </span>
            <span>
              Better together.
              <br />
              <strong>Even when you’re lying.</strong>
            </span>
          </div>
        </section>
      </div>
      <section className="home-rules" aria-label="The game in three steps">
        {[
          {
            n: '01',
            title: 'Get your secret.',
            text: 'Everyone knows the word. Except the imposter.',
          },
          {
            n: '02',
            title: 'Talk a good game.',
            text: 'Give clues. Ask questions. Spot the bluff.',
          },
          {
            n: '03',
            title: 'Trust your gut.',
            text: 'Vote together. Find out who fooled you.',
          },
        ].map((item) => (
          <div key={item.n}>
            <span className="rule-number">{item.n}</span>
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
