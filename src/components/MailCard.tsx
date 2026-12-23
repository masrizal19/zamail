import {useRef, useState} from 'react';
import {
  CATEGORY_META,
  formatRemaining,
  formatRupiah,
  formatTime,
  ICON_PATHS,
  otpProgressPct,
} from '../data';
import {MailItem} from '../types';
import {PathIcon} from './Icons';

const CALM_MOTION = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion:reduce)').matches;

interface MailCardProps {
  mail: MailItem;
  index: number;
  now: number;
  isFresh?: boolean;
  onOpen: (id: number, el: HTMLElement) => void;
  onToggleStar: (id: number) => void;
  onCopyOtp: (code: string) => boolean;
}

export function MailCard({
  mail,
  index,
  now,
  isFresh,
  onOpen,
  onToggleStar,
  onCopyOtp,
}: MailCardProps) {
  const [copied, setCopied] = useState(false);
  const starRef = useRef<HTMLButtonElement>(null);
  const copyRef = useRef<HTMLButtonElement>(null);

  const catKey = mail.cat !== 'sent' ? mail.cat : 'sent';
  const catLabel = mail.cat !== 'sent' ? CATEGORY_META[mail.cat].name : 'Terkirim';
  const attachmentCount = (mail.files?.length ?? 0) + (mail.links?.length ?? 0);

  const animateBounce = (el: HTMLElement | null, frames: Keyframe[], duration: number) => {
    if (!el || CALM_MOTION() || !el.animate) return;
    el.animate(frames, {duration, easing: 'cubic-bezier(.2,.8,.2,1)'});
  };

  return (
    <article
      className={`card ${catKey} ${mail.unread ? 'unread' : ''} ${isFresh ? 'fresh' : ''}`}
      data-id={mail.id}
      tabIndex={0}
      style={{animationDelay: `${Math.min(index, 8) * 60}ms`}}
      onClick={(e) => onOpen(mail.id, e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(mail.id, e.currentTarget);
        }
      }}
    >
      <div className="top">
        <span className="ci">
          <PathIcon d={ICON_PATHS[catKey][0]} />
        </span>
        {catLabel}
        <button
          ref={starRef}
          type="button"
          className="st"
          data-star={mail.id}
          aria-label="Bintang"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(mail.id);
            animateBounce(
              starRef.current,
              [
                {transform: 'scale(.5) rotate(-90deg)'},
                {transform: 'scale(1.35)'},
                {transform: 'none'},
              ],
              450
            );
          }}
        >
          {mail.star ? '★' : '☆'}
        </button>
      </div>

      <h3>{mail.title}</h3>
      <p>{mail.body}</p>

      {mail.cat === 'otp' && (
        <>
          <div className="code">
            <span>{mail.code ?? '------'}</span>
            <button
              ref={copyRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const ok = onCopyOtp(mail.code ?? '');
                if (ok && !copied) {
                  setCopied(true);
                  animateBounce(
                    copyRef.current,
                    [
                      {transform: 'scale(.7)'},
                      {transform: 'scale(1.12)'},
                      {transform: 'none'},
                    ],
                    400
                  );
                  window.setTimeout(() => setCopied(false), 1400);
                }
              }}
            >
              {copied ? '✓ Tersalin' : 'Salin'}
            </button>
          </div>
          <div className="bar">
            <div className="ticks">
              <u style={{width: `${otpProgressPct(mail.t, now)}%`}} />
            </div>
            <span>{formatRemaining(mail.t, now)}</span>
          </div>
        </>
      )}

      {mail.cat === 'upd' && (
        <div className="bar">
          <div className="ticks">
            <u style={{width: `${mail.p ?? 0}%`}} />
          </div>
          <span>{mail.p ?? 0}%</span>
        </div>
      )}

      {mail.cat === 'fin' && <div className="amt">{formatRupiah(mail.amt ?? 0)}</div>}

      <div className="meta">
        <span>
          {mail.app} · {formatTime(mail.t)}
          {attachmentCount > 0 ? ` · 📎 ${attachmentCount}` : ''}
        </span>
        <span className="face">{(mail.app[0] || 'Z').toUpperCase()}</span>
      </div>
    </article>
  );
}
