import React from 'react';
import { Coffee, Eye, Vote } from 'lucide-react';
import { GameView } from '@/types/game';
import Button from '@/components/ui/Button';
import PhaseHeader from '@/components/ui/PhaseHeader';
import PlayerCard from '@/components/ui/PlayerCard';
export default function DeadScreen({ gameState }: { gameState: GameView }) {
  const { myRole, players, myId, isHost, phase, timer, actions } = gameState;
  return (
    <div className="game-page">
      <PhaseHeader
        step={phase === 'discussion' ? 1 : 2}
        label="THE OBSERVATION DECK"
        title={myRole ? 'Out of the hot seat.' : 'A seat on the sidelines.'}
        description={
          myRole
            ? 'Your game is over. The drama is just getting started.'
            : 'You were offline when this game began. You can play the next one.'
        }
      />
      <div className="spectator-grid">
        <section className="spectator-card">
          <Coffee size={52} strokeWidth={1.4} />
          <h2>Enjoy the show.</h2>
          <p>
            You can watch the game unfold. Keep your clues to yourself and let
            the others figure it out.
          </p>
          <span className="badge">
            <Eye size={14} /> Spectating ·{' '}
            {phase === 'discussion'
              ? 'Discussion'
              : phase === 'voting'
                ? 'Voting'
                : 'Revealing votes'}
            {timer !== null ? ` · ${timer}s` : ''}
          </span>
          {isHost && phase === 'discussion' && (
            <Button onClick={actions.callVote}>
              <Vote size={17} /> Call Vote
            </Button>
          )}
          {isHost && (
            <p className="small muted">
              You’re still the host. You can keep the game moving.
            </p>
          )}
        </section>
        <section className="panel">
          <div className="section-heading">
            <h2>Still in the game</h2>
            <span className="badge">
              {players.filter((p) => p.isAlive).length}
            </span>
          </div>
          <div className="compact-roster">
            {players
              .filter((p) => p.isAlive)
              .map((player) => (
                <PlayerCard
                  player={player}
                  key={player.id}
                  isMe={player.id === myId}
                />
              ))}
          </div>
          <div className="panel-footnote">
            Hang tight. You’ll rejoin when the next game starts.
          </div>
        </section>
      </div>
    </div>
  );
}
