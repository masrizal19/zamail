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
  loadApiKey,
  loadAuthToken,
  loadAuthUser,
  saveApiKey,
  saveAuthToken,
  saveAuthUser,
  VIEWS,
} from './data';
import {
  ApiError,
  fetchItems,
  fetchSettings,
  loginUser,
  logoutUser,
  registerUser,
  saveItem,
  saveSettings,
  testIngest,
  verifySession,
} from './lib/api';
import {AuthUser, BoardCategory, MailItem, ModalState, ViewKey} from './types';

const MOBILE_NAV: Array<{key: ViewKey; label: string}> = [
  {key: 'inbox', label: 'Masuk'},
  {key: 'otp', label: 'OTP'},
  {key: 'upd', label: 'Pembaruan'},
  {key: 'fin', label: 'Keuangan'},
];

export default function App() {
  const [mail, setMail] = useState<MailItem[]>([]);
  const [token, setToken] = useState<string>(() => loadAuthToken());
  const [user, setUser] = useState<AuthUser | null>(() => loadAuthUser());
  const [apiKey, setApiKey] = useState<string>(() => loadApiKey());
  const [loading, setLoading] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string>('');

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

  const handleApiFailure = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        const msg = err.message || 'Token tidak valid atau sesi kedaluwarsa.';
        saveAuthToken('');
        saveAuthUser(null);
        setToken('');
        setUser(null);
        setMail([]);
        setCurrentId(null);
        setApiError(msg);
        showToast(msg);
        return;
      }
      const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
      setApiError(msg);
      showToast(msg);
    },
    [showToast]
  );

  const syncFromServer = useCallback(
    async (activeToken: string) => {
      if (!activeToken) {
        setMail([]);
        setApiError('');
        return;
      }
      setLoading(true);
      setApiError('');
      try {
        const [sessionUser, items] = await Promise.all([
          verifySession(activeToken).catch((err) => {
            if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
              throw err;
            }
            return null;
          }),
          fetchItems(activeToken),
        ]);
        if (sessionUser) {
          setUser(sessionUser);
          saveAuthUser(sessionUser);
        }
        setMail(items);
        try {
          const settings = await fetchSettings(activeToken);
          if (settings.apiKey) {
            setApiKey(settings.apiKey);
            saveApiKey(settings.apiKey);
          }
        } catch {
          // settings.php optional if user has no API key configured yet
        }
      } catch (err) {
        handleApiFailure(err, 'Gagal memuat data dari server.');
      } finally {
        setLoading(false);
      }
    },
    [handleApiFailure]
  );

  useEffect(() => {
    if (token) {
      void syncFromServer(token);
    } else {
      setMail([]);
    }
  }, [token, syncFromServer]);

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

  const persistUpdate = async (
    id: number,
    patch: Partial<MailItem>,
    optimisticUpdate: (prev: MailItem[]) => MailItem[]
  ) => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      setModal({type: 'account', tab: 'auth'});
      return;
    }
    const snapshot = mail;
    setMail(optimisticUpdate);
    try {
      await saveItem(token, {action: 'update', id, item: patch});
    } catch (err) {
      setMail(snapshot);
      handleApiFailure(err, 'Gagal menyimpan perubahan ke server.');
    }
  };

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
    const target = mail.find((m) => m.id === id);
    if (target?.unread && token) {
      void persistUpdate(id, {unread: false}, (prev) =>
        prev.map((m) => (m.id === id ? {...m, unread: false} : m))
      );
    }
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
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextStar = !target.star;
    void persistUpdate(id, {star: nextStar}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, star: nextStar} : m))
    );
  };

  const handleToggleLike = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextLike = !target.like;
    setIsFresh(false);
    void persistUpdate(id, {like: nextLike}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, like: nextLike} : m))
    );
  };

  const handleArchive = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextArc = !target.arc;
    void persistUpdate(id, {arc: nextArc}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, arc: nextArc} : m))
    );
    showToast(nextArc ? 'Email diarsipkan' : 'Dikeluarkan dari arsip');
    setCurrentId(null);
  };

  const handleSpam = (id: number) => {
    void persistUpdate(id, {spam: true, del: true}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, spam: true, del: true} : m))
    );
    showToast('Dipindahkan ke Sampah sebagai spam');
    setCurrentId(null);
  };

  const handleDelete = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextDel = !target.del;
    const nextSpam = nextDel ? target.spam : false;
    void persistUpdate(id, {del: nextDel, spam: nextSpam}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, del: nextDel, spam: nextSpam} : m))
    );
    showToast(nextDel ? 'Email dipindahkan ke Sampah' : 'Email dipulihkan');
    setCurrentId(null);
  };

  const handleMarkUnread = (id: number) => {
    void persistUpdate(id, {unread: true}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, unread: true} : m))
    );
    showToast('Ditandai belum dibaca');
    setCurrentId(null);
  };

  const handleMove = (id: number, target: BoardCategory) => {
    const current = mail.find((m) => m.id === id);
    if (!current) return;
    setIsFresh(false);
    const patch: Partial<MailItem> = {
      cat: target,
      code: target === 'otp' ? current.code ?? '------' : current.code,
      p: target === 'upd' ? current.p ?? 100 : current.p,
      amt: target === 'fin' ? current.amt ?? 0 : current.amt,
    };
    void persistUpdate(id, patch, (prev) =>
      prev.map((m) => (m.id === id ? {...m, ...patch} : m))
    );
    setModal({type: 'none'});
    showToast('Email dipindahkan');
  };

  const handleSend = async (to: string, subject: string, body: string) => {
    if (!to || !subject) {
      showToast('Isi Kepada dan Subjek');
      return;
    }
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      setModal({type: 'account', tab: 'auth'});
      return;
    }
    setBusy(true);
    try {
      const created = await saveItem(token, {
        action: 'create',
        item: {
          cat: 'sent',
          app: to,
          title: subject,
          body,
          t: Date.now(),
          unread: false,
        },
      });
      if (created) {
        setMail((prev) => [created, ...prev]);
      } else {
        await syncFromServer(token);
      }
      setModal({type: 'none'});
      showToast('Email terkirim');
    } catch (err) {
      handleApiFailure(err, 'Gagal mengirim email.');
    } finally {
      setBusy(false);
    }
  };

  const handleTestIngest = async (
    key: string,
    payload: {app: string; title: string; body: string; code: string}
  ) => {
    if (!key) {
      showToast('Masukkan X-API-Key terlebih dahulu');
      return;
    }
    setBusy(true);
    try {
      await testIngest(key, {
        cat: 'otp',
        app: payload.app,
        title: payload.title,
        body: payload.body,
        code: payload.code,
      });
      saveApiKey(key);
      setApiKey(key);
      if (token) {
        await syncFromServer(token);
      }
      setNow(Date.now());
      showToast('Ingest OTP berhasil dikirim');
    } catch (err) {
      handleApiFailure(err, 'Gagal menguji ingest API.');
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateOtp = () => {
    if (!apiKey) {
      showToast('Atur X-API-Key terlebih dahulu untuk uji ingest');
      setModal({type: 'account', tab: 'ingest'});
      return;
    }
    const code = String(Math.floor(Math.random() * 900000 + 100000));
    void handleTestIngest(apiKey, {
      app: 'Web Baru',
      title: 'Kode OTP baru',
      body: 'Kode verifikasi untuk web Anda.',
      code,
    });
  };

  const handleMarkAllRead = async () => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      setModal({type: 'account', tab: 'auth'});
      return;
    }
    const snapshot = mail;
    setMail((prev) => prev.map((m) => ({...m, unread: false})));
    try {
      await saveItem(token, {action: 'mark_all_read'});
      showToast('Semua ditandai sudah dibaca');
    } catch (err) {
      setMail(snapshot);
      handleApiFailure(err, 'Gagal menandai semua email sudah dibaca.');
    }
  };

  const handleShare = () => {
    const summary = shown.map((m) => `${m.app}: ${m.title}`).join('\n');
    copyText(summary, 'Daftar judul email disalin');
  };

  const handleLogin = async (email: string, password: string) => {
    if (!email || !password) {
      showToast('Isi email dan kata sandi');
      return;
    }
    setBusy(true);
    setApiError('');
    try {
      const res = await loginUser(email, password);
      saveAuthToken(res.token);
      saveAuthUser(res.user);
      setToken(res.token);
      setUser(res.user);
      setModal({type: 'none'});
      showToast('Berhasil masuk');
    } catch (err) {
      handleApiFailure(err, 'Login gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (name: string, email: string, password: string) => {
    if (!email || !password) {
      showToast('Isi email dan kata sandi');
      return;
    }
    setBusy(true);
    setApiError('');
    try {
      const res = await registerUser(name || email.split('@')[0], email, password);
      saveAuthToken(res.token);
      saveAuthUser(res.user);
      setToken(res.token);
      setUser(res.user);
      setModal({type: 'none'});
      showToast('Akun terdaftar dan masuk');
    } catch (err) {
      handleApiFailure(err, 'Pendaftaran gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyToken = async (nextToken: string) => {
    if (!nextToken) {
      showToast('Token tidak boleh kosong');
      return;
    }
    setBusy(true);
    setApiError('');
    try {
      const sessionUser = await verifySession(nextToken);
      saveAuthToken(nextToken);
      saveAuthUser(sessionUser);
      setToken(nextToken);
      setUser(sessionUser);
      showToast('Token valid');
    } catch (err) {
      handleApiFailure(err, 'Token tidak valid.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      if (token) {
        await logoutUser(token).catch(() => undefined);
      }
    } finally {
      saveAuthToken('');
      saveAuthUser(null);
      setToken('');
      setUser(null);
      setMail([]);
      setCurrentId(null);
      setApiError('');
      setBusy(false);
      setModal({type: 'none'});
      showToast('Berhasil keluar');
    }
  };

  const handleRefreshSettings = async () => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      return;
    }
    setBusy(true);
    try {
      const res = await fetchSettings(token);
      setApiKey(res.apiKey);
      saveApiKey(res.apiKey);
      showToast(res.apiKey ? 'API Key dimuat' : 'Belum ada API Key tersimpan');
    } catch (err) {
      handleApiFailure(err, 'Gagal memuat settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveApiKey = async (nextKey: string, regenerate = false) => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      return;
    }
    setBusy(true);
    try {
      const res = await saveSettings(token, {
        action: regenerate ? 'regenerate' : 'save',
        api_key: regenerate ? undefined : nextKey,
      });
      setApiKey(res.apiKey);
      saveApiKey(res.apiKey);
      showToast(regenerate ? 'API Key baru dibuat' : 'API Key disimpan');
    } catch (err) {
      handleApiFailure(err, 'Gagal menyimpan API Key.');
    } finally {
      setBusy(false);
    }
  };

  const emptyMessage = loading
    ? 'Memuat email dari server...'
    : apiError
    ? apiError
    : !token
    ? 'Belum masuk. Buka Akun saya untuk login dan sinkronisasi email.'
    : 'Belum ada email di sini.';

  const renderEmptyState = (showAction: boolean) => (
    <div className="zm-empty">
      <div>{emptyMessage}</div>
      {showAction && (!token || apiError) && !loading && (
        <button
          type="button"
          className="zm-add"
          style={{margin: '12px auto 0', display: 'inline-block'}}
          onClick={() => setModal({type: 'account', tab: 'auth'})}
        >
          Masuk / Pengaturan API
        </button>
      )}
    </div>
  );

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
        user={user}
        hasToken={Boolean(token)}
        onQueryChange={handleQueryChange}
        onSelectView={handleSelectView}
        onSelectApp={handleSelectApp}
        onSimulateOtp={handleSimulateOtp}
        onOpenAria={() => setModal({type: 'aria'})}
        onOpenAccount={() => setModal({type: 'account', tab: 'auth'})}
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
                onClick={() => void handleMarkAllRead()}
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
                boardColumns.map((colKey, colIdx) => {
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
                      {items.length > 0
                        ? items.map((item, idx) => (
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
                        : renderEmptyState(colIdx === 0)}
                    </section>
                  );
                })
              ) : (
                <section className="zm-col list">
                  {shown.length > 0
                    ? shown.map((item, idx) => (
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
                    : renderEmptyState(true)}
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
        token={token}
        user={user}
        apiKey={apiKey}
        authError={apiError}
        busy={busy}
        onClose={() => setModal({type: 'none'})}
        onSend={(to, subject, body) => void handleSend(to, subject, body)}
        onMove={handleMove}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onApplyToken={handleApplyToken}
        onLogout={handleLogout}
        onRefreshSettings={handleRefreshSettings}
        onSaveApiKey={handleSaveApiKey}
        onTestIngest={handleTestIngest}
      />

      {/* Toast */}
      <div className={`zm-toast ${toastVisible ? 'show' : ''}`} role="status">
        {toastMsg}
      </div>
    </div>
  );
}
