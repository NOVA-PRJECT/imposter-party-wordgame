import React from 'react';
export function MaskMark({
  className = '',
  ...props
}: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6 13C6 9 10 7 14 9L25 14C29 16 35 16 39 14L50 9C54 7 58 9 58 13V26C58 36 49 42 41 38L36 35C33 33 31 33 28 35L23 38C15 42 6 36 6 26V13Z"
        fill="currentColor"
      />
      <path
        d="M16 23L26 26M48 23L38 26"
        stroke="var(--mask-eyes, #f5f2e9)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export default function CardArtwork() {
  return (
    <div className="card-artwork" aria-hidden="true">
      <span className="artwork-orbit orbit-one" />
      <span className="artwork-orbit orbit-two" />
      <span className="artwork-scribble">
        a perfectly
        <br />
        unreliable friend.
      </span>
      <div className="playing-card card-back">
        <span className="card-index">02 / CREWMATE</span>
        <span className="card-lemon">✳</span>
        <strong>LEMON</strong>
        <span className="card-bottom">SAME WORD. STRAIGHT FACE.</span>
      </div>
      <div className="playing-card card-front">
        <span className="card-index">01 / TOP SECRET</span>
        <MaskMark />
        <strong>WHO, ME?</strong>
        <span className="card-bottom">TRUST IS OVERRATED.</span>
      </div>
      <span className="artwork-stamp">
        ONE OF YOU
        <br />
        <b>IS BLUFFING.</b>
      </span>
    </div>
  );
}
