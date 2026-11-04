import { useEffect, useState } from 'react';
import { Player } from '@/types/game';
export default function usePlayerStatus(player: Player) {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!player.disconnected || !player.disconnectExpiresAt) return;
    const tick = () =>
      setRemaining(
        Math.max(
          0,
          Math.ceil((player.disconnectExpiresAt! - Date.now()) / 1000),
        ),
      );
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [player.disconnected, player.disconnectExpiresAt]);
  return player.disconnected
    ? `Reconnecting${remaining ? ` · ${remaining}s` : '…'}`
    : !player.isAlive
      ? 'Spectating'
      : 'Online';
}
