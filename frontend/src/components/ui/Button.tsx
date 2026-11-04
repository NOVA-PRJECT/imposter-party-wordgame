import React from 'react';
import { playButtonClick } from '@/lib/audioManager';
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'accent' | 'primary' | 'secondary' | 'danger' | 'ghost';
  fullWidth?: boolean;
}
export default function Button({
  children,
  variant = 'accent',
  fullWidth,
  className = '',
  onClick,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`button button--${variant} ${fullWidth ? 'button--full' : ''} ${className}`}
      onClick={(event) => {
        playButtonClick();
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </button>
  );
}
