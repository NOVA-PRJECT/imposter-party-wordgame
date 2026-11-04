import React, { useEffect } from 'react';
import { ArrowRight, LogOut, RotateCcw, Shield, Trophy } from 'lucide-react';
import { GameView } from '@/types/game';
import PlayerAvatar from '@/components/ui/PlayerAvatar';
import Button from '@/components/ui/Button';
import { MaskMark } from '@/components/ui/CardArtwork';
import { playVictory } from '@/lib/audioManager';
export default function GameOverScreen({ gameState }: { gameState: GameView }) {
  const { voteResult, isHost, myRole, actions } = gameState;
  const crewWin = voteResult?.winCondition === 'crewmates';
  const won = myRole ? crewWin !== myRole.isImposter : false;
  useEffect(() => {
    playVictory();
  }, []);
  if (!voteResult?.winCondition)
    return (
      <div className="empty-state" role="status">
        Loading the result…
      </div>
    );
  return (
    <div className="game-page game-over-page">
      <div className="game-over-heading">
        <span className="eyebrow">
          <Trophy size={15} /> THAT’S A WRAP
        </span>
        <h1>
          {crewWin ? (
            <>
              Good instincts.
              <br />
              <em>Crewmates win.</em>
            </>
          ) : (
            <>
              A beautiful bluff.
              <br />
              <em>Imposters win.</em>
            </>
          )}
        </h1>
        <p>
          {voteResult.guessedBy
            ? `${voteResult.guessedBy.name} guessed the word and stole the game.`
            : crewWin
              ? 'Every imposter, found. Those suspicious looks paid off.'
              : 'The imposters took over the table. Trust is a tricky thing.'}
        </p>
        {myRole && (
          <span className={`badge ${won ? 'badge--success' : ''}`}>
            {won
              ? 'You’re on the winning side.'
              : 'There’s always the next game.'}
          </span>
        )}
      </div>
      <div className="game-over-grid">
        <section className="answer-card">
          <span className="eyebrow">THE WORD ON THE TABLE</span>
          <h2>{voteResult.word}</h2>
          <div className="answer-divider" />
          <span className="eyebrow">THE MASTER BLUFFERS</span>
          <div className="imposter-reveal-list">
            {voteResult.revealedPlayers
              ?.filter((p) => p.isImposter)
              .map((player) => (
                <div key={player.id}>
                  <PlayerAvatar name={player.name} color={player.color} />
                  <strong>{player.name}</strong>
                  <MaskMark />
                </div>
              ))}
          </div>
          <span className="answer-card-footer">
            NO MORE SECRETS. UNTIL NEXT TIME.
          </span>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">EVERYONE’S CARDS ON THE TABLE</span>
              <h2>The full picture</h2>
            </div>
          </div>
          <div className="identity-list">
            {voteResult.revealedPlayers?.map((player) => (
              <div className="identity-row" key={player.id}>
                <PlayerAvatar name={player.name} color={player.color} />
                <span>
                  <strong>{player.name}</strong>
                  <small>
                    {player.isAlive ? 'Still at the table' : 'Eliminated'}
                  </small>
                </span>
                <span
                  className={`identity-role ${player.isImposter ? 'is-imposter' : ''}`}
                >
                  {player.isImposter ? <MaskMark /> : <Shield size={14} />}
                  {player.isImposter ? 'Imposter' : 'Crewmate'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="game-over-actions">
        {isHost ? (
          <Button onClick={actions.playAgain}>
            <RotateCcw size={18} /> Run it back <ArrowRight size={18} />
          </Button>
        ) : (
          <p className="muted">
            Your host can take everyone back to the lobby.
          </p>
        )}
        <Button variant="ghost" onClick={actions.leaveRoom}>
          <LogOut size={16} /> Leave room
        </Button>
        <p className="small muted">Same friends. Fresh suspicions.</p>
      </div>
    </div>
  );
}
