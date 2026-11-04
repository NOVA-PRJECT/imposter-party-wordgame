import React from 'react';
import { Crown, Palette } from 'lucide-react';
import { Player } from '@/types/game';
import PlayerAvatar from './PlayerAvatar';
import usePlayerStatus from '@/hooks/usePlayerStatus';
export default function PlayerCard({
  player,
  isMe,
  onTap,
}: {
  player: Player;
  isMe: boolean;
  onTap?: () => void;
}) {
  const status = usePlayerStatus(player);
  const content = (
    <>
      <PlayerAvatar name={player.name} color={player.color} />
      <span className="player-info">
        <strong>
          {player.name}
          {isMe && <span className="you-label">you</span>}
        </strong>
        <span className={player.disconnected ? 'status-offline' : 'muted'}>
          {player.isHost && <Crown size={12} />}
          {player.isHost ? 'Host · ' : ''}
          {status}
        </span>
      </span>
      {isMe && <Palette size={16} className="muted" />}
    </>
  );
  return isMe && onTap ? (
    <button
      type="button"
      className={`player-row ${player.disconnected ? 'is-offline' : ''}`}
      onClick={onTap}
      aria-label={`Change your player color, ${player.name}`}
    >
      {content}
    </button>
  ) : (
    <div className={`player-row ${player.disconnected ? 'is-offline' : ''}`}>
      {content}
    </div>
  );
}
