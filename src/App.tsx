import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {PathIcon} from './components/Icons';
import {MailCard} from './components/MailCard';
import {MailDetail} from './components/MailDetail';
import {Modals} from './components/Modals';
import {Sidebar} from './components/Sidebar';
import {
  CATEGORY_META,
  formatRupiah,
  ICON_PATHS,
  isInView,
  loadMail,
  saveMail,
  VIEWS,
} from './data';
import {BoardCategory, MailItem, ModalState, ViewKey} from './types';

const MOBILE_NAV: Array<{key: ViewKey; label: string}> = [
  {key: 'inbox', label: 'Masuk'},
  {key: 'otp', label: 'OTP'},
  {key: 'upd', label: 'Pembaruan'},
  {key: 'fin', label: 'Keuangan'},
];

export default function App() {
  const [mail, setMail] = useState<MailItem[]>(() => loadMail());
  const [view, setView] = useState<ViewKey>('inbox');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedApp, setSelectedApp] = useState('');
  const [query, setQuery] = useState('');
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [readIds, setReadIds] = useState<number[]>([]);
  const [isFresh, setIsFresh] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>({type: 'none'});
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const toastTimer = useRef<number | null>(null);

  const updateMail = useCallback((updater: (prev: MailItem[]) => MailItem[]) => {
    setMail((prev) => {
      const next = updater(prev);
      saveMail(next);
      return next;
    });
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    setToastVisible(true);
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  const copyText = useCallback(
    (text: string, successMsg: string) => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(
          () => showToast(successMsg),
          () => showToast('Gagal menyalin')
        );
      } else {
        showToast('Salin tidak didukung browser ini');
      }
    },
    [showToast]
  );

  // Live 1-second timer for OTP countdown bars
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Subtle ripple effect on interactive controls
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest('button, [data-card="true"]') as HTMLElement | null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const rip = document.createElement('span');
      rip.className = 'zm-rip';
      rip.style.width = `${size}px`;
      rip.style.height = `${size}px`;
      rip.style.left = `${e.clientX - rect.left - size / 2}px`;
      rip.style.top = `${e.clientY - rect.top - size / 2}px`;
      el.appendChild(rip);
      window.setTimeout(() => rip.remove(), 550);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  // Keyboard Escape and browser history back handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modal.type !== 'none') {
          setModal({type: 'none'});
        } else if (currentId !== null) {
          setCurrentId(null);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        }
      }
    };
    const onPopState = () => {
      setModal({type: 'none'});
      setCurrentId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [modal.type, currentId, drawerOpen]);

  // Close drawer when switching to desktop/tablet viewport
  useEffect(() => {
    const mq = window.matchMedia('(max-width:700px),(max-width:950px) and (max-height:500px)');
    const onChange = () => {
      if (!mq.matches) setDrawerOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const shown = useMemo(() => {
    const q = query.toLowerCase();
    return mail
      .filter(
        (m) =>
          isInView(m, view) &&
          (!unreadOnly || m.unread) &&
          (!selectedApp || m.app === selectedApp) &&
          (m.title + m.app + m.body).toLowerCase().includes(q)
      )
      .sort((a, b) => b.t - a.t);
  }, [mail, view, unreadOnly, selectedApp, query]);

  const currentMail = useMemo(
    () => (currentId !== null ? mail.find((m) => m.id === currentId) ?? null : null),
    [mail, currentId]
  );

  const financeBalance = useMemo(
    () =>
      mail
        .filter((m) => m.cat === 'fin' && !m.del)
        .reduce((sum, m) => sum + (m.amt ?? 0), 0),
    [mail]
  );

  const hasUnread = useMemo(() => mail.some((m) => m.unread && !m.del), [mail]);

  const viewTitle = VIEWS.find((v) => v.key === view)?.label ?? 'Kotak Masuk';
  const boardColumns: BoardCategory[] | null =
    view === 'inbox'
      ? ['otp', 'upd', 'fin']
      : view === 'otp' || view === 'upd' || view === 'fin'
      ? [view]
      : null;

  const openMail = (id: number) => {
    if (currentId === null) {
      setReadIds(shown.map((x) => x.id));
      try {
        window.history.pushState({z: 1}, '');
      } catch {
        // ignore history errors
      }
    }
    setCurrentId(id);
    setIsFresh(true);
    updateMail((prev) => prev.map((m) => (m.id === id ? {...m, unread: false} : m)));
  };

  const handleSelectView = (nextView: ViewKey) => {
    setView(nextView);
    setSelectedApp('');
    setCurrentId(null);
  };

  const handleSelectApp = (appName: string) => {
    setSelectedApp((prev) => (prev === appName ? '' : appName));
    setCurrentId(null);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setCurrentId(null);
  };

  const handleToggleStar = (id: number) => {
    updateMail((prev) => prev.map((m) => (m.id === id ? {...m, star: !m.star} : m)));
  };

  const handleToggleLike = (id: number) => {
    setIsFresh(false);
    updateMail((prev) => prev.map((m) => (m.id === id ? {...m, like: !m.like} : m)));
  };

  const handleArchive = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextArc = !target.arc;
    updateMail((prev) => prev.map((m) => (m.id === id ? {...m, arc: nextArc} : m)));
    showToast(nextArc ? 'Email diarsipkan' : 'Dikeluarkan dari arsip');
    setCurrentId(null);
  };

  const handleSpam = (id: number) => {
    updateMail((prev) => prev.map((m) => (m.id === id ? {...m, spam: true, del: true} : m)));
    showToast('Dipindahkan ke Sampah sebagai spam');
    setCurrentId(null);
  };

  const handleDelete = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextDel = !target.del;
    updateMail((prev) =>
      prev.map((m) =>
        m.id === id ? {...m, del: nextDel, spam: nextDel ? m.spam : false} : m
      )
    );
    showToast(nextDel ? 'Email dipindahkan ke Sampah' : 'Email dipulihkan');
    setCurrentId(null);
  };

  const handleMarkUnread = (id: number) => {
    updateMail((prev) => prev.map((m) => (m.id === id ? {...m, unread: true} : m)));
    showToast('Ditandai belum dibaca');
    setCurrentId(null);
  };

  const handleMove = (id: number, target: BoardCategory) => {
    setIsFresh(false);
    updateMail((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          cat: target,
          code: target === 'otp' ? m.code ?? '------' : m.code,
          p: target === 'upd' ? m.p ?? 100 : m.p,
          amt: target === 'fin' ? m.amt ?? 0 : m.amt,
        };
      })
    );
    setModal({type: 'none'});
    showToast('Email dipindahkan');
  };

  const handleSend = (to: string, subject: string, body: string) => {
    if (!to || !subject) {
      showToast('Isi Kepada dan Subjek');
      return;
    }
    const nextId = Math.max(0, ...mail.map((m) => m.id)) + 1;
    updateMail((prev) => [
      ...prev,
      {
        id: nextId,
        cat: 'sent',
        app: to,
        title: subject,
        body,
        t: Date.now(),
        unread: false,
      },
    ]);
    setModal({type: 'none'});
    showToast('Email terkirim (simulasi)');
  };

  const handleSimulateOtp = () => {
    const nextId = Math.max(0, ...mail.map((m) => m.id)) + 1;
    const code = String(Math.floor(Math.random() * 900000 + 100000));
    updateMail((prev) => [
      ...prev,
      {
        id: nextId,
        cat: 'otp',
        app: 'Web Baru',
        title: 'Kode OTP baru',
        body: 'Kode verifikasi untuk web Anda.',
        code,
        t: Date.now(),
        unread: true,
      },
    ]);
    setNow(Date.now());
    showToast('OTP baru masuk');
  };

  const handleMarkAllRead = () => {
    updateMail((prev) => prev.map((m) => ({...m, unread: false})));
    showToast('Semua ditandai sudah dibaca');
  };

  const handleShare = () => {
    const summary = shown.map((m) => `${m.app}: ${m.title}`).join('\n');
    copyText(summary, 'Daftar judul email disalin');
  };

  return (
    <div className={`zm-app ${drawerOpen ? 'drawer' : ''} ${currentMail ? 'is-reading' : ''}`}>
      {/* Mobile top bar */}
      <div className="zm-mbar">
        <button
          type="button"
          aria-label="Menu"
          onClick={() => setDrawerOpen(true)}
        >
          ☰
        </button>
        <input
          className="zm-search"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="⌕ Cari email"
          aria-label="Cari email"
        />
        <button
          type="button"
          className="zm-maria"
          aria-label="Ringkasan Aria"
          onClick={() => setModal({type: 'aria'})}
        >
          ✦
        </button>
      </div>

      {/* Mobile drawer scrim */}
      <div className="zm-scrim" onClick={() => setDrawerOpen(false)} />

      {/* Sidebar */}
      <Sidebar
        mail={mail}
        view={view}
        selectedApp={selectedApp}
        query={query}
        onQueryChange={handleQueryChange}
        onSelectView={handleSelectView}
        onSelectApp={handleSelectApp}
        onSimulateOtp={handleSimulateOtp}
        onOpenAria={() => setModal({type: 'aria'})}
        onCloseDrawer={() => setDrawerOpen(false)}
      />

      {/* Main workspace */}
      <main className={`zm-main ${currentMail ? 'reading' : ''}`}>
        {!currentMail ? (
          <>
            <header className="zm-header">
              <div className="zm-hi">✉</div>
              <div>
                <h1>{viewTitle}</h1>
                <small>
                  {shown.length} email ·{' '}
                  <em>
                    {view === 'fin'
                      ? `Saldo ${formatRupiah(financeBalance)}`
                      : `${shown.filter((m) => m.unread).length} belum dibaca`}
                  </em>
                </small>
              </div>
              <button
                type="button"
                className="zm-add"
                onClick={() => setModal({type: 'compose', to: '', subject: '', body: ''})}
              >
                ＋ Tulis Email
              </button>
              <button
                type="button"
                className={`zm-bell ${hasUnread ? 'new' : ''}`}
                aria-label="Notifikasi"
                onClick={handleMarkAllRead}
              >
                ♧
              </button>
            </header>

            <div className="zm-tools">
              <button type="button" onClick={handleShare}>
                ↗ Bagikan
              </button>
              <button
                type="button"
                className={unreadOnly ? 'on' : ''}
                onClick={() => setUnreadOnly((prev) => !prev)}
              >
                ≡ Belum dibaca
              </button>
            </div>

            <div className="zm-board">
              {boardColumns ? (
                boardColumns.map((colKey) => {
                  const items = shown.filter((m) => m.cat === colKey);
                  const meta = CATEGORY_META[colKey];
                  return (
                    <section
                      key={colKey}
                      className={`zm-col ${colKey === 'fin' ? 'done' : ''}`}
                    >
                      <div
                        className="zm-pill"
                        style={{background: meta.bg, color: meta.fg}}
                      >
                        ● {meta.name}
                        <b>{items.length}</b>
                      </div>
                      {items.length > 0 ? (
                        items.map((item, idx) => (
                          <MailCard
                            key={item.id}
                            mail={item}
                            index={idx}
                            now={now}
                            onOpen={openMail}
                            onToggleStar={handleToggleStar}
                            onCopyOtp={(code) => copyText(code, 'Kode OTP disalin')}
                          />
                        ))
                      ) : (
                        <div className="zm-empty">Belum ada email di sini.</div>
                      )}
                    </section>
                  );
                })
              ) : (
                <section className="zm-col list">
                  {shown.length > 0 ? (
                    shown.map((item, idx) => (
                      <MailCard
                        key={item.id}
                        mail={item}
                        index={idx}
                        now={now}
                        onOpen={openMail}
                        onToggleStar={handleToggleStar}
                        onCopyOtp={(code) => copyText(code, 'Kode OTP disalin')}
                      />
                    ))
                  ) : (
                    <div className="zm-empty">Belum ada email di sini.</div>
                  )}
                </section>
              )}
            </div>
          </>
        ) : (
          <MailDetail
            mail={currentMail}
            ids={readIds}
            now={now}
            isFresh={isFresh}
            onBack={() => setCurrentId(null)}
            onNavigate={openMail}
            onArchive={handleArchive}
            onSpam={handleSpam}
            onDelete={handleDelete}
            onMarkUnread={handleMarkUnread}
            onMove={(id) => setModal({type: 'move', id})}
            onToggleStar={handleToggleStar}
            onToggleLike={handleToggleLike}
            onReply={(m) =>
              setModal({type: 'compose', to: m.app, subject: `Re: ${m.title}`, body: ''})
            }
            onForward={(m) =>
              setModal({type: 'compose', to: '', subject: `Fwd: ${m.title}`, body: m.body})
            }
            onCopyOtp={(code) => copyText(code, 'Kode OTP disalin')}
            onGoToView={(v) => {
              setView(v);
              setSelectedApp('');
              setCurrentId(null);
            }}
          />
        )}
      </main>

      {/* Mobile bottom nav */}
      <nav className="zm-bnav" aria-label="Navigasi utama">
        {MOBILE_NAV.map(({key, label}) => {
          const unreadCount = mail.filter((m) => isInView(m, key) && m.unread).length;
          return (
            <button
              key={key}
              type="button"
              className={key === view ? 'on' : ''}
              onClick={() => handleSelectView(key)}
            >
              <i>
                <PathIcon d={ICON_PATHS[key][0]} />
                {unreadCount > 0 && <b>{unreadCount}</b>}
              </i>
              {label}
            </button>
          );
        })}
      </nav>

      {/* Mobile compose FAB */}
      <button
        type="button"
        className="zm-add zm-fab"
        onClick={() => setModal({type: 'compose', to: '', subject: '', body: ''})}
      >
        ✎ Tulis
      </button>

      {/* Modals */}
      <Modals
        modal={modal}
        mail={mail}
        onClose={() => setModal({type: 'none'})}
        onSend={handleSend}
        onMove={handleMove}
      />

      {/* Toast */}
      <div className={`zm-toast ${toastVisible ? 'show' : ''}`} role="status">
        {toastMsg}
      </div>
    </div>
  );
}
