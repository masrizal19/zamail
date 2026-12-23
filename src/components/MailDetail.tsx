import {useEffect, useRef} from 'react';
import {
  CATEGORY_META,
  DETAIL_ICONS,
  formatRemaining,
  formatRupiah,
  formatTime,
  ICON_PATHS,
} from '../data';
import {MailItem, ViewKey} from '../types';
import {PathIcon} from './Icons';

interface MailDetailProps {
  mail: MailItem;
  ids: number[];
  now: number;
  isFresh: boolean;
  onBack: () => void;
  onNavigate: (id: number) => void;
  onArchive: (id: number) => void;
  onSpam: (id: number) => void;
  onDelete: (id: number) => void;
  onMarkUnread: (id: number) => void;
  onMove: (id: number) => void;
  onToggleStar: (id: number) => void;
  onToggleLike: (id: number) => void;
  onReply: (mail: MailItem) => void;
  onForward: (mail: MailItem) => void;
  onCopyOtp: (code: string) => void;
  onGoToView: (view: ViewKey) => void;
}

export function MailDetail({
  mail,
  ids,
  now,
  isFresh,
  onBack,
  onNavigate,
  onArchive,
  onSpam,
  onDelete,
  onMarkUnread,
  onMove,
  onToggleStar,
  onToggleLike,
  onReply,
  onForward,
  onCopyOtp,
  onGoToView,
}: MailDetailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isFresh && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [isFresh, mail.id]);

  const index = ids.indexOf(mail.id);
  const isSent = mail.cat === 'sent';
  const catLabel = mail.cat !== 'sent' ? CATEGORY_META[mail.cat].name : 'Terkirim';
  const icon = mail.cat !== 'sent' ? ICON_PATHS[mail.cat] : ICON_PATHS.sent;
  const senderAddr = `${mail.app.toLowerCase().replace(/\s+/g, '')}@zamail`;

  const headingMap = {
    otp: 'Kode OTP Anda',
    upd: 'Pembaruan aplikasi',
    fin: 'Catatan transaksi',
    sent: 'Pesan terkirim',
  };

  return (
    <section className={`zm-detail ${isFresh ? 'in' : ''}`}>
      <div className="zm-dbar">
        <button type="button" title="Kembali" aria-label="Kembali" onClick={onBack}>
          <PathIcon d={DETAIL_ICONS.back} />
        </button>
        <button
          type="button"
          title={mail.arc ? 'Keluarkan dari arsip' : 'Arsipkan'}
          aria-label={mail.arc ? 'Keluarkan dari arsip' : 'Arsipkan'}
          onClick={() => onArchive(mail.id)}
        >
          <PathIcon d={DETAIL_ICONS.arc} />
        </button>
        <button
          type="button"
          title="Laporkan spam"
          aria-label="Laporkan spam"
          onClick={() => onSpam(mail.id)}
        >
          <PathIcon d={DETAIL_ICONS.spam} />
        </button>
        <button
          type="button"
          title={mail.del ? 'Pulihkan' : 'Hapus'}
          aria-label={mail.del ? 'Pulihkan' : 'Hapus'}
          onClick={() => onDelete(mail.id)}
        >
          <PathIcon d={DETAIL_ICONS.del} />
        </button>
        <button
          type="button"
          title="Tandai belum dibaca"
          aria-label="Tandai belum dibaca"
          onClick={() => onMarkUnread(mail.id)}
        >
          <PathIcon d={DETAIL_ICONS.mail} />
        </button>
        {!isSent && (
          <button
            type="button"
            title="Pindahkan"
            aria-label="Pindahkan"
            onClick={() => onMove(mail.id)}
          >
            <PathIcon d={DETAIL_ICONS.move} />
          </button>
        )}

        <span className="zm-count">
          {index + 1} dari {ids.length}
        </span>
        <button
          type="button"
          title="Sebelumnya"
          aria-label="Sebelumnya"
          disabled={index <= 0}
          onClick={() => onNavigate(ids[index - 1])}
        >
          <PathIcon d={DETAIL_ICONS.prev} />
        </button>
        <button
          type="button"
          title="Berikutnya"
          aria-label="Berikutnya"
          disabled={index >= ids.length - 1}
          onClick={() => onNavigate(ids[index + 1])}
        >
          <PathIcon d={DETAIL_ICONS.next} />
        </button>
      </div>

      <div className="zm-scroll" ref={scrollRef}>
        <div className="zm-subj">
          <h2>{mail.title}</h2>
          <button
            type="button"
            className="zm-ic"
            title="Cetak"
            aria-label="Cetak"
            onClick={() => window.print()}
          >
            <PathIcon d={DETAIL_ICONS.print} />
          </button>
        </div>

        <span className="zm-lab">{mail.spam ? 'Spam' : catLabel}</span>

        <div className="zm-from">
          <div className="zm-av">{mail.app[0]?.toUpperCase() || 'Z'}</div>
          <div>
            <b>{isSent ? 'Saya' : mail.app}</b>{' '}
            <small>&lt;{isSent ? 'saya@zamail' : senderAddr}&gt;</small>
            <br />
            <small>kepada {isSent ? mail.app : 'saya'}</small>
          </div>
          <small>{formatTime(mail.t)}</small>
          <button
            type="button"
            className="zm-ic"
            aria-label="Bintang"
            onClick={() => onToggleStar(mail.id)}
          >
            {mail.star ? '★' : '☆'}
          </button>
          <button
            type="button"
            className="zm-ic"
            title="Balas"
            aria-label="Balas"
            onClick={() => onReply(mail)}
          >
            <PathIcon d={DETAIL_ICONS.reply} />
          </button>
        </div>

        <div className="zm-sheet">
          <div className="zm-brand">{mail.app}</div>
          <div className="zm-mark" style={{background: `${icon[1]}1f`, color: icon[1]}}>
            <PathIcon d={icon[0]} />
          </div>
          <h3>{headingMap[mail.cat]}</h3>
          <small>saya@zamail</small>
          <hr />
          <div className="zm-txt">{mail.body}</div>

          {mail.cat === 'otp' && (
            <>
              <div className="zm-big">{mail.code ?? '------'}</div>
              <small>
                Sisa waktu: <b style={{fontVariantNumeric: 'tabular-nums'}}>{formatRemaining(mail.t, now)}</b>
              </small>
              <button
                type="button"
                className="zm-add"
                onClick={() => onCopyOtp(mail.code ?? '')}
              >
                Salin kode
              </button>
            </>
          )}

          {mail.cat === 'fin' && (
            <>
              <div className="zm-big" style={{letterSpacing: 0}}>
                {formatRupiah(mail.amt ?? 0)}
              </div>
              <button type="button" className="zm-add" onClick={() => onGoToView('fin')}>
                Lihat keuangan
              </button>
            </>
          )}

          {mail.cat === 'upd' && (
            <>
              <div className="zm-lbl">Progres {mail.p ?? 0}%</div>
              <div className="zm-ticks">
                <u style={{width: `${mail.p ?? 0}%`}} />
              </div>
              <button type="button" className="zm-add" onClick={() => onGoToView('upd')}>
                Lihat semua pembaruan
              </button>
            </>
          )}
        </div>
      </div>

      <div className="zm-foot">
        <button type="button" onClick={() => onReply(mail)}>
          <PathIcon d={DETAIL_ICONS.reply} />
          Balas
        </button>
        <button type="button" onClick={() => onForward(mail)}>
          <PathIcon d={DETAIL_ICONS.fwd} />
          Teruskan
        </button>
        <button
          type="button"
          className="zm-ic"
          aria-label="Reaksi"
          onClick={() => onToggleLike(mail.id)}
        >
          {mail.like ? '👍' : <PathIcon d={DETAIL_ICONS.smile} />}
        </button>
      </div>
    </section>
  );
}
