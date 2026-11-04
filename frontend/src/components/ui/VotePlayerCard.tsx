import React from 'react';
import { Check, CheckCircle2, Crown } from 'lucide-react';
import { ColorId, Player } from '@/types/game';
import PlayerAvatar from './PlayerAvatar';
import usePlayerStatus from '@/hooks/usePlayerStatus';
interface Props {
  player: Player;
  isMe: boolean;
  hasVoted: boolean;
  isVotedByMe: boolean;
  isSelected: boolean;
  isProceeding?: boolean;
  voters?: { id: string; name: string; color: ColorId }[];
  onSelect: (id: string) => void;
}
export default function VotePlayerCard({
  player,
  isMe,
  hasVoted,
  isVotedByMe,
  isSelected,
  isProceeding,
  voters = [],
  onSelect,
}: Props) {
  const status = usePlayerStatus(player);
  const canSelect =
    !isMe &&
    !hasVoted &&
    player.isAlive &&
    !player.disconnected &&
    !isProceeding;
  return (
    <div
      className={`vote-card ${isSelected || isVotedByMe ? 'is-selected' : ''} ${!player.isAlive ? 'is-eliminated' : ''}`}
    >
      <button
        type="button"
        className="vote-card-button"
        onClick={() => onSelect(player.id)}
        disabled={!canSelect}
        aria-pressed={isSelected || isVotedByMe}
        aria-label={`${player.name}${isMe ? ', you' : ''}${player.disconnected ? ', reconnecting' : !player.isAlive ? ', spectating' : ', select as suspect'}`}
      >
        <div className="vote-card-top">
          <span className="eyebrow">
            {isMe
              ? 'YOUR ALIBI'
              : !player.isAlive
                ? 'SPECTATING'
                : 'THE SUSPECT'}
            {player.isHost && <Crown size={12} />}
          </span>
          <span className="vote-radio">
            {(isSelected || isVotedByMe) && <Check size={14} />}
          </span>
        </div>
        <PlayerAvatar color={player.color} name={player.name} size="lg" />
        <strong className="vote-name">{player.name}</strong>
        <span className={player.disconnected ? 'status-offline' : 'muted'}>
          {isMe
            ? 'You can’t vote for yourself'
            : status === 'Online'
              ? 'A very convincing friend.'
              : status}
        </span>
        <span className="vote-card-status">
          {isVotedByMe ? (
            <>
              <CheckCircle2 size={14} /> Your vote
            </>
          ) : player.hasVoted ? (
            <>
              <Check size={14} /> Vote is in
            </>
          ) : isSelected ? (
            'Ready to confirm'
          ) : isProceeding ? (
            `${voters.length} vote${voters.length === 1 ? '' : 's'}`
          ) : (
            ' '
          )}
        </span>
      </button>
      {isProceeding && (
        <div className="voter-chips">
          <span className="small muted">Voted by</span>
          {voters.length ? (
            voters.map((voter) => (
              <span className="voter-chip" key={voter.id}>
                <PlayerAvatar color={voter.color} name={voter.name} size="sm" />
                {voter.name}
              </span>
            ))
          ) : (
            <span className="small muted">Nobody</span>
          )}
        </div>
      )}
    </div>
  );
}
