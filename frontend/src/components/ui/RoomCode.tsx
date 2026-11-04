import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import Button from './Button';
export default function RoomCode({ code }: { code: string }) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const feedback = (text: string) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), 3500);
  };
  const inviteUrl = () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('room', code);
    return url.toString();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      feedback('Room code copied.');
    } catch {
      feedback('Copy unavailable. Share the code shown here.');
    }
  };
  const share = async () => {
    try {
      if (navigator.share)
        await navigator.share({
          title: 'You’re invited to Imposter',
          text: `Join my room: ${code}`,
          url: inviteUrl(),
        });
      else {
        await navigator.clipboard.writeText(inviteUrl());
        feedback('Invite link copied.');
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError')
        feedback('Share the room code with your friends.');
    }
  };
  return (
    <section className="room-invite">
      <div>
        <span className="eyebrow">YOUR ROOM CODE</span>
        <button
          type="button"
          className="room-code"
          onClick={copy}
          aria-label={`Copy room code ${code}`}
        >
          {code}
          <Copy size={18} />
        </button>
      </div>
      <Button variant="secondary" onClick={share}>
        <Share2 size={16} /> Invite friends
      </Button>
      <span className="invite-feedback" role="status">
        {message && (
          <>
            <Check size={12} /> {message}
          </>
        )}
      </span>
    </section>
  );
}
