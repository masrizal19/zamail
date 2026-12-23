import {DETAIL_ICONS, formatRemaining, formatRupiah, formatTime, otpProgressPct} from '../data';
import {MailItem} from '../types';
import {PathIcon} from './Icons';

interface MailCardProps {
  mail: MailItem;
  index: number;
  now: number;
  onOpen: (id: number) => void;
  onToggleStar: (id: number) => void;
  onCopyOtp: (code: string) => void;
}

export function MailCard({
  mail,
  index,
  now,
  onOpen,
  onToggleStar,
  onCopyOtp,
}: MailCardProps) {
  const colorIdx =
    mail.cat === 'otp'
      ? index % 3
      : mail.cat === 'upd'
      ? 3 + (index % 2)
      : mail.cat === 'fin'
      ? 5 + (index % 2)
      : mail.id % 7;

  const tag =
    mail.cat === 'otp'
      ? 'Penting'
      : mail.cat === 'upd'
      ? 'Info'
      : mail.cat === 'fin'
      ? (mail.amt ?? 0) < 0
        ? 'Keluar'
        : 'Masuk'
      : 'Terkirim';

  const tagClass = tag === 'Penting' ? 'r' : tag === 'Masuk' ? 'g' : '';

  return (
    <article
      className={`zm-card c${colorIdx} ${mail.unread ? 'unread' : ''}`}
      data-card="true"
      tabIndex={0}
      style={{animationDelay: `${Math.min(index, 8) * 60}ms`}}
      onClick={() => window.setTimeout(() => onOpen(mail.id), 140)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(mail.id);
        }
      }}
    >
      <div className="zm-top">
        <span className={`zm-tag ${tagClass}`}>{tag}</span>
        <button
          type="button"
          className="zm-dots"
          aria-label="Bintang"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(mail.id);
          }}
        >
          {mail.star ? '★' : '☆'}
        </button>
      </div>

      <h3 className={(mail.amt ?? 0) < 0 ? 'paid' : ''}>{mail.title}</h3>
      <p>{mail.body}</p>

      <div className="zm-chips">
        <span>
          <PathIcon d={DETAIL_ICONS.clock} />
          {formatTime(mail.t)}
        </span>
        <span>{mail.app}</span>
      </div>

      {mail.cat === 'otp' && (
        <>
          <div className="zm-code">
            <span>{mail.code ?? '------'}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopyOtp(mail.code ?? '');
              }}
            >
              Salin
            </button>
          </div>
          <div className="zm-lbl">Masa berlaku</div>
          <div className="zm-bar">
            <div className="zm-ticks">
              <u style={{width: `${otpProgressPct(mail.t, now)}%`}} />
            </div>
            <span>{formatRemaining(mail.t, now)}</span>
          </div>
        </>
      )}

      {mail.cat === 'upd' && (
        <>
          <div className="zm-lbl">Progres</div>
          <div className="zm-bar">
            <div className="zm-ticks">
              <u style={{width: `${mail.p ?? 0}%`}} />
            </div>
            <span>{mail.p ?? 0}%</span>
          </div>
        </>
      )}

      {mail.cat === 'fin' && <div className="zm-ok">Tercatat {formatRupiah(mail.amt ?? 0)}</div>}
    </article>
  );
}
