import React from 'react';
import { getColor } from '@/lib/colors';
import { ColorId } from '@/types/game';
export default function PlayerAvatar({
  color,
  name = '',
  size = 'md',
}: {
  color: ColorId;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const hex = getColor(color).hex;
  return (
    <span
      className={`player-avatar avatar--${size}`}
      style={{ '--player-color': hex } as React.CSSProperties}
      aria-hidden="true"
    >
      <span>{name ? name.slice(0, 1).toUpperCase() : '•'}</span>
    </span>
  );
}
