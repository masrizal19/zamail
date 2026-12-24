import {useEffect, useRef, useState} from 'react';
import {
  CATEGORY_META,
  DETAIL_ICONS,
  formatRemaining,
  formatRupiah,
  formatTime,
  ICON_PATHS,
} from '../data';
import {fetchAttachmentBlobUrl} from '../lib/api';
import {fileKind, formatBytes, linkHost, urlOf} from '../lib/attachments';
import {AttachmentFileMeta, MailItem, ViewKey} from '../types';
import {PathIcon} from './Icons';

const EDIT_ICON = 'M4 20h4l10.5-10.5-4-4L4 16v4zM13.5 6.5l4 4';
const SHARE_ICON = 'M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13';

interface HydratedAttachmentProps {
  file: AttachmentFileMeta;
  token: string;
}

function HydratedAttachment({file, token}: HydratedAttachmentProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setMissing(false);

    const resolveAttachment = async () => {
      // Prefer authenticated server attachment endpoint for cross-device access
      if (file.id !== undefined && token) {
        try {
          const srvUrl = await fetchAttachmentBlobUrl(token, file.id);
          if (active) setUrl(srvUrl);
          return;
        } catch {
          // Fallback to direct server URL or IndexedDB cache
        }
      }

      if (file.url && /^https?:\/\//i.test(file.url)) {
        if (active) setUrl(file.url);
        return;
      }

      if (file.k) {
        const localUrl = await urlOf(file.k);
        if (active) {
          if (localUrl) setUrl(localUrl);
          else setMissing(true);
        }
        return;
      }

      if (active) setMissing(true);
    };

    void resolveAttachment();
    return () => {
      active = false;
    };
  }, [file.id, file.k, file.url, token]);

  const [emoji, label] = fileKind(file);
  const mediaType = file.type.split('/')[0];
  const isImage =
    mediaType === 'image' || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.name);
  const isAudio =
    mediaType === 'audio' || /\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name);
  const isVideo =
    mediaType === 'video' || /\.(mp4|webm|mov|mkv)$/i.test(file.name);

  return (
    <div className="att">
      <span className="ai">{emoji}</span>
      <span>
        {file.name}
        <small>
          {missing ? 'File tidak tersedia di perangkat ini' : `${label} · ${formatBytes(file.size)}`}
        </small>
      </span>
      {url && (
        <a
          href={url}
          download={file.name}
          target={/^https?:\/\//i.test(url) ? '_blank' : undefined}
          rel={/^https?:\/\//i.test(url) ? 'noopener noreferrer' : undefined}
        >
          {isImage ? 'Lihat' : 'Unduh'}
        </a>
      )}
      {url && isImage && <img src={url} alt={file.name} />}
      {url && isAudio && <audio src={url} controls preload="metadata" />}
      {url && isVideo && <video src={url} controls preload="metadata" />}
    </div>
  );
}

interface MailDetailProps {
  mail: MailItem;
  token: string;
  ids: number[];
  now: number;
  isFresh: boolean;
  openOriginRect: DOMRect | null;
  onBack: () => void;
  onNavigate: (id: number) => void;
  onArchive: (id: number) => void;
  onSpam: (id: number) => void;
  onDelete: (id: number) => void;
  onPermanentDelete: (id: number) => void;
  onMarkUnread: (id: number) => void;
  onMove: (id: number) => void;
  onEdit: (mail: MailItem) => void;
  onShare: (id: number) => void;
  onToggleStar: (id: number) => void;
  onToggleLike: (id: number) => void;
  onReply: (mail: MailItem) => void;
  onForward: (mail: MailItem) => void;
  onCopyOtp: (code: string) => boolean;
  onGoToView: (view: ViewKey) => void;
}

const EASE = 'cubic-bezier(.2,.8,.2,1)';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion:reduce)').matches
  );
}

function animateEl(
  el: Element | null | undefined,
  frames: Keyframe[],
  duration = 300,
  extra: KeyframeAnimationOptions = {}
): Promise<void> {
  if (!el || prefersReducedMotion() || !(el as HTMLElement).animate) {
    return Promise.resolve();
  }
  return (el as HTMLElement)
    .animate(frames, {duration, easing: EASE, ...extra})
    .finished.then(
      () => undefined,
      () => undefined
    );
}

export function MailDetail({
  mail,
  token,
  ids,
  now,
  isFresh,
  openOriginRect,
  onBack,
  onNavigate,
  onArchive,
  onSpam,
  onDelete,
  onPermanentDelete,
  onMarkUnread,
  onMove,
  onEdit,
  onShare,
  onToggleStar,
  onToggleLike,
  onReply,
  onForward,
  onCopyOtp,
  onGoToView,
}: MailDetailProps) {
  const detailRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const didOpenAnimRef = useRef<number | null>(null);

  useEffect(() => {
    if (isFresh && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [isFresh, mail.id]);

  // Card-to-Detail clipPath open reveal + staggered section entrance
  useEffect(() => {
    const d = detailRef.current;
    if (!d || !isFresh || didOpenAnimRef.current === mail.id) return;
    didOpenAnimRef.current = mail.id;
    if (openOriginRect) {
      const o = d.getBoundingClientRect();
      void animateEl(
        d,
        [
          {
            clipPath: `inset(${Math.max(0, openOriginRect.top - o.top)}px ${Math.max(
              0,
              o.right - openOriginRect.right
            )}px ${Math.max(0, o.bottom - openOriginRect.bottom)}px ${Math.max(
              0,
              openOriginRect.left - o.left
            )}px round 22px)`,
            opacity: 0.4,
          },
          {clipPath: 'inset(0 0 0 0 round 0px)', opacity: 1},
        ],
        420
      );
    }
    d.querySelectorAll('.subj,.from,.sheet,.foot').forEach((el, i) => {
      void animateEl(
        el,
        [
          {opacity: 0, transform: 'translateY(22px)'},
          {opacity: 1, transform: 'none'},
        ],
        380,
        {delay: 90 + i * 60, fill: 'backwards'}
      );
    });
  }, [isFresh, mail.id, openOriginRect]);

  const runAction = async (
    action: 'back' | 'arc' | 'spam' | 'del' | 'mail' | 'prev' | 'next' | 'smile',
    cb: () => void
  ) => {
    if (busyRef.current) return;
    busyRef.current = true;
    const d = detailRef.current;
    try {
      if (action === 'back' || action === 'arc' || action === 'spam' || action === 'del' || action === 'mail') {
        const outMap = {
          back: 'scale(.92) translateY(20px)',
          arc: 'translateY(60px) scale(.9)',
          spam: 'translateX(-60%) rotate(-3deg)',
          del: 'translateX(-60%) rotate(-3deg)',
          mail: 'translateY(-40px)',
        };
        await animateEl(
          d,
          [
            {opacity: 1, transform: 'none'},
            {opacity: 0, transform: outMap[action]},
          ],
          230,
          {fill: 'forwards'}
        );
        cb();
        d?.getAnimations().forEach((a) => a.cancel());
      } else if (action === 'prev' || action === 'next') {
        const x = action === 'next' ? 40 : -40;
        cb();
        void animateEl(
          scrollRef.current,
          [
            {opacity: 0, transform: `translateX(${x}px)`},
            {opacity: 1, transform: 'none'},
          ],
          320
        );
      } else {
        cb();
        void animateEl(
          d?.querySelector('[data-act="smile"]'),
          [
            {transform: 'scale(.4) rotate(-30deg)'},
            {transform: 'scale(1.35)'},
            {transform: 'none'},
          ],
          450
        );
      }
    } finally {
      busyRef.current = false;
    }
  };

  const index = ids.indexOf(mail.id);
  const isSent = mail.cat === 'sent';
  const catLabel = mail.cat !== 'sent' ? CATEGORY_META[mail.cat].name : 'Terkirim';
  const icon = mail.cat !== 'sent' ? ICON_PATHS[mail.cat] : ICON_PATHS.sent;
  const senderAddr = mail.app.includes('@')
    ? mail.app
    : `${mail.app.toLowerCase().replace(/\s+/g, '')}@zamail.web.id`;

  const headingMap = {
    otp: 'Kode OTP Anda',
    upd: 'Pembaruan aplikasi',
    fin: 'Catatan transaksi',
    sent: 'Pesan terkirim',
  };

  const safeLinks = (mail.links ?? []).filter((u) => /^https?:\/\//i.test(u));
  const mailAttachments =
    mail.attachments && mail.attachments.length > 0
      ? mail.attachments
      : mail.files ?? [];
  const hasAttachments = Boolean(mailAttachments.length > 0 || safeLinks.length > 0);

  return (
    <section id="detail" ref={detailRef} className={isFresh ? 'in' : ''}>
      <div className="dbar">
        <button
          type="button"
          title="Kembali"
          aria-label="Kembali"
          onClick={() => void runAction('back', onBack)}
        >
          <PathIcon d={DETAIL_ICONS.back} />
        </button>
        <button
          type="button"
          title={mail.arc ? 'Keluarkan dari arsip' : 'Arsipkan'}
          aria-label={mail.arc ? 'Keluarkan dari arsip' : 'Arsipkan'}
          onClick={() => void runAction('arc', () => onArchive(mail.id))}
        >
          <PathIcon d={DETAIL_ICONS.arc} />
        </button>
        <button
          type="button"
          title="Laporkan spam"
          aria-label="Laporkan spam"
          onClick={() => void runAction('spam', () => onSpam(mail.id))}
        >
          <PathIcon d={DETAIL_ICONS.spam} />
        </button>
        <button
          type="button"
          title={mail.del ? 'Pulihkan' : 'Hapus'}
          aria-label={mail.del ? 'Pulihkan' : 'Hapus'}
          onClick={() => void runAction('del', () => onDelete(mail.id))}
        >
          <PathIcon d={DETAIL_ICONS.del} />
        </button>
        <button
          type="button"
          title="Tandai belum dibaca"
          aria-label="Tandai belum dibaca"
          onClick={() => void runAction('mail', () => onMarkUnread(mail.id))}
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
        <button
          type="button"
          title="Edit pesan"
          aria-label="Edit pesan"
          onClick={() => onEdit(mail)}
        >
          <PathIcon d={EDIT_ICON} />
        </button>
        <button
          type="button"
          title="Bagikan tautan pesan"
          aria-label="Bagikan tautan pesan"
          onClick={() => onShare(mail.id)}
        >
          <PathIcon d={SHARE_ICON} />
        </button>

        <span className="count">
          {index >= 0 ? index + 1 : 1} dari {ids.length || 1}
        </span>
        <button
          type="button"
          title="Sebelumnya"
          aria-label="Sebelumnya"
          disabled={index <= 0}
          onClick={() => void runAction('prev', () => onNavigate(ids[index - 1]))}
        >
          <PathIcon d={DETAIL_ICONS.prev} />
        </button>
        <button
          type="button"
          title="Berikutnya"
          aria-label="Berikutnya"
          disabled={index < 0 || index >= ids.length - 1}
          onClick={() => void runAction('next', () => onNavigate(ids[index + 1]))}
        >
          <PathIcon d={DETAIL_ICONS.next} />
        </button>
      </div>

      <div className="scroll" ref={scrollRef}>
        <div className="subj">
          <h2>{mail.title}</h2>
          <button
            type="button"
            className="ic"
            title="Cetak"
            aria-label="Cetak"
            onClick={() => window.print()}
          >
            <PathIcon d={DETAIL_ICONS.print} />
          </button>
        </div>

        <span className="lab">{mail.spam ? 'Spam' : catLabel}</span>
        {isSent && mail.delivered_internal !== undefined && (
          <span className="lab" style={{marginLeft: '6px', background: mail.delivered_internal ? 'var(--mint)' : 'var(--peach)'}}>
            {mail.delivered_internal ? 'Terkirim internal @zamail.web.id' : 'Tersimpan di Terkirim'}
          </span>
        )}

        <div className="from">
          <div className="av">{(mail.app[0] || 'Z').toUpperCase()}</div>
          <div>
            <b>{isSent ? 'Saya' : mail.app}</b>{' '}
            <small>&lt;{isSent ? 'saya@zamail.web.id' : senderAddr}&gt;</small>
            <br />
            <small>kepada {isSent ? mail.recipient || mail.app : 'saya'}</small>
          </div>
          <small>{formatTime(mail.t)}</small>
          <button
            type="button"
            className="ic"
            aria-label="Bintang"
            onClick={() => onToggleStar(mail.id)}
          >
            {mail.star ? '★' : '☆'}
          </button>
          <button
            type="button"
            className="ic"
            title="Balas"
            aria-label="Balas"
            onClick={() => onReply(mail)}
          >
            <PathIcon d={DETAIL_ICONS.reply} />
          </button>
        </div>

        <div className="sheet">
          <div className="brand">{mail.app}</div>
          <div className="mark" style={{background: `${icon[1]}1f`, color: icon[1]}}>
            <PathIcon d={icon[0]} />
          </div>
          <h3>{headingMap[mail.cat]}</h3>
          <small>{isSent ? mail.recipient || mail.app : 'saya@zamail.web.id'}</small>
          <hr />
          <div className="txt">{mail.body}</div>

          {mail.cat === 'otp' && (
            <>
              <div className="big">{mail.code ?? '------'}</div>
              <small>
                Sisa waktu:{' '}
                <b style={{fontVariantNumeric: 'tabular-nums'}}>
                  {formatRemaining(mail.t, now)}
                </b>
              </small>
              <button
                type="button"
                className="add"
                onClick={() => onCopyOtp(mail.code ?? '')}
              >
                Salin kode
              </button>
            </>
          )}

          {mail.cat === 'fin' && (
            <>
              <div className="big" style={{letterSpacing: 0}}>
                {formatRupiah(mail.amt ?? 0)}
              </div>
              <button type="button" className="add" onClick={() => onGoToView('fin')}>
                Lihat keuangan
              </button>
            </>
          )}

          {mail.cat === 'upd' && (
            <>
              <div className="lbl">Progres {mail.p ?? 0}%</div>
              <div className="ticks">
                <u style={{width: `${mail.p ?? 0}%`}} />
              </div>
              <button type="button" className="add" onClick={() => onGoToView('upd')}>
                Lihat semua pembaruan
              </button>
            </>
          )}

          {hasAttachments && (
            <>
              <hr />
              <div className="atts">
                {mailAttachments.map((file, idx) => (
                  <HydratedAttachment
                    key={file.id !== undefined ? `srv-${file.id}` : file.url || file.k || idx}
                    file={file}
                    token={token}
                  />
                ))}
                {safeLinks.map((u) => (
                  <div className="att" key={u}>
                    <span className="ai">🔗</span>
                    <span>
                      <a href={u} target="_blank" rel="noopener noreferrer">
                        {linkHost(u)}
                      </a>
                      <small>{u}</small>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="foot">
        <button type="button" onClick={() => onReply(mail)}>
          <PathIcon d={DETAIL_ICONS.reply} />
          Balas
        </button>
        <button type="button" onClick={() => onForward(mail)}>
          <PathIcon d={DETAIL_ICONS.fwd} />
          Teruskan
        </button>
        <button type="button" onClick={() => onShare(mail.id)}>
          <PathIcon d={SHARE_ICON} />
          Bagikan
        </button>
        {mail.del && (
          <button
            type="button"
            style={{background: 'var(--pink)'}}
            onClick={() => void runAction('del', () => onPermanentDelete(mail.id))}
          >
            Hapus permanen
          </button>
        )}
        <button
          type="button"
          className="ic"
          data-act="smile"
          aria-label="Reaksi"
          onClick={() => void runAction('smile', () => onToggleLike(mail.id))}
        >
          {mail.like ? '👍' : <PathIcon d={DETAIL_ICONS.smile} />}
        </button>
      </div>
    </section>
  );
}
