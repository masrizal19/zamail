import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {PathIcon} from './components/Icons';
import {LoginView} from './components/LoginView';
import {MailCard} from './components/MailCard';
import {MailDetail} from './components/MailDetail';
import {Modals} from './components/Modals';
import {ProfileSystem} from './components/ProfileSystem';
import {RightRail} from './components/RightRail';
import {Sidebar} from './components/Sidebar';
import {
  buildProfileFromUser,
  CATEGORY_META,
  clearAllAccountStorage,
  DEFAULT_PROFILE,
  formatRupiah,
  ICON_PATHS,
  isInView,
  loadApiKey,
  loadAuthToken,
  loadAuthUser,
  loadProfile,
  saveApiKey,
  saveAuthToken,
  saveAuthUser,
  saveProfile,
  VIEWS,
} from './data';
import {
  ApiError,
  AuthResponse,
  clearAttachmentCache,
  createApiKey,
  createShareLink,
  deleteApiKey,
  deleteItemPermanently,
  deleteProfileAvatar,
  fetchApiKeys,
  fetchItems,
  fetchPublicProfile,
  fetchSyncSnapshot,
  ItemPatchPayload,
  loginUser,
  logoutUser,
  markAllItemsRead,
  patchItem,
  registerUser,
  saveMessage,
  saveProfileSettings,
  testIngest,
  toggleApiKeyActive,
  uploadProfileAvatar,
  verifySession,
} from './lib/api';
import {putFile} from './lib/attachments';
import {
  ApiKeyRecord,
  AttachmentFileMeta,
  AuthUser,
  BoardCategory,
  DraftAttachmentFile,
  MailItem,
  ModalState,
  ProfileSettings,
  SettingsTab,
  ViewKey,
} from './types';

const MOBILE_NAV: Array<{key: ViewKey; label: string}> = [
  {key: 'inbox', label: 'Masuk'},
  {key: 'otp', label: 'OTP'},
  {key: 'upd', label: 'Pembaruan'},
  {key: 'fin', label: 'Keuangan'},
];

const CAT_BAR: Array<{key: ViewKey; label: string}> = [
  {key: 'inbox', label: 'Semua'},
  {key: 'otp', label: 'OTP'},
  {key: 'upd', label: 'Pembaruan'},
  {key: 'fin', label: 'Keuangan'},
  {key: 'star', label: 'Berbintang'},
];

export default function App() {
  const [mail, setMail] = useState<MailItem[]>([]);
  const [token, setToken] = useState<string>(() => loadAuthToken());
  const [user, setUser] = useState<AuthUser | null>(() => loadAuthUser());
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [activeApiKey, setActiveApiKey] = useState<string>(() => loadApiKey());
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
  const [openOriginRect, setOpenOriginRect] = useState<DOMRect | null>(null);
  const [freshCardId, setFreshCardId] = useState<number | null>(null);
  const [bellRinging, setBellRinging] = useState(false);
  const [fabLow, setFabLow] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>({type: 'none'});
  const [profile, setProfile] = useState<ProfileSettings>(() => loadProfile(loadAuthUser()));
  const [profileMenuAnchor, setProfileMenuAnchor] = useState<HTMLElement | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profil');
  const [goodbyeOpen, setGoodbyeOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const appRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const lastScrollRef = useRef(0);
  const prevViewPosRef = useRef(0);
  const lastProfileTriggerRef = useRef<HTMLElement | null>(null);
  const enterTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const freshTimerRef = useRef<number | null>(null);
  const sessionEpochRef = useRef(0);
  const activeUserIdRef = useRef<string | number | null>(loadAuthUser()?.id ?? null);
  const profileSyncInFlightRef = useRef(false);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    setToastVisible(true);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2600);
  }, []);

  const clearLocalSession = useCallback((redirectToLogin = false) => {
    sessionEpochRef.current += 1;
    activeUserIdRef.current = null;
    clearAllAccountStorage();
    clearAttachmentCache();
    setToken('');
    setUser(null);
    setProfile({...DEFAULT_PROFILE});
    setMail([]);
    setApiKeys([]);
    setActiveApiKey('');
    setReadIds([]);
    setSelectedApp('');
    setQuery('');
    setUnreadOnly(false);
    setCurrentId(null);
    setView('inbox');
    setFreshCardId(null);
    setOpenOriginRect(null);
    setDrawerOpen(false);
    setModal({type: 'none'});
    setProfileMenuAnchor(null);
    setSettingsOpen(false);
    setGoodbyeOpen(false);
    document.body.classList.remove('leave');
    if (redirectToLogin) {
      window.location.hash = 'login';
    }
  }, []);

  // Sync profile visual preferences onto document.body
  useEffect(() => {
    document.body.classList.toggle('hideotp', profile.hideotp);
    document.body.classList.toggle('nonotif', !profile.notif);
    document.body.classList.toggle('calm', profile.calm);
  }, [profile.hideotp, profile.notif, profile.calm]);

  // Keep background app inert while settings or goodbye dialog is open
  useEffect(() => {
    const el = appRef.current as (HTMLDivElement & {inert?: boolean}) | null;
    if (el) {
      el.inert = settingsOpen || goodbyeOpen;
    }
  }, [settingsOpen, goodbyeOpen]);

  const mergeRemoteProfile = useCallback(
    (
      remote: Partial<ProfileSettings> | null,
      expectedEpoch?: number,
      remoteUser?: AuthUser | null
    ) => {
      if (expectedEpoch !== undefined && expectedEpoch !== sessionEpochRef.current) {
        return;
      }
      if (!remote && !remoteUser) return;
      const userId = remoteUser?.id ?? activeUserIdRef.current;
      if (remoteUser) {
        activeUserIdRef.current = remoteUser.id ?? activeUserIdRef.current;
        setUser(remoteUser);
        saveAuthUser(remoteUser);
      }
      const userBase = remoteUser ? buildProfileFromUser(remoteUser) : null;
      setProfile((prev) => {
        // Server values always override local cache
        const merged: ProfileSettings = {
          nama: remote?.nama ?? userBase?.nama ?? prev.nama,
          user: remote?.user ?? userBase?.user ?? prev.user,
          foto:
            remote?.foto !== undefined
              ? remote.foto
              : remoteUser?.avatar_url !== undefined
              ? remoteUser.avatar_url
              : prev.foto,
          privat:
            remote?.privat !== undefined
              ? remote.privat
              : remoteUser?.is_private !== undefined
              ? Boolean(remoteUser.is_private)
              : prev.privat,
          hideotp: remote?.hideotp ?? prev.hideotp,
          notif: remote?.notif ?? prev.notif,
          calm: remote?.calm ?? prev.calm,
        };
        if (userId !== undefined && userId !== null && String(userId).trim() !== '') {
          saveProfile(merged, userId);
        }
        return merged;
      });
    },
    []
  );

  const handleUpdateProfile = useCallback(
    (next: ProfileSettings, toastMessage?: string, syncServer = true): boolean => {
      const epoch = sessionEpochRef.current;
      const userId = activeUserIdRef.current ?? user?.id ?? null;
      setProfile(next);
      const ok = saveProfile(next, userId);
      if (syncServer && token) {
        void (async () => {
          try {
            const serverProfile = await saveProfileSettings(token, {
              nama: next.nama,
              user: next.user,
              privat: next.privat,
              hideotp: next.hideotp,
              notif: next.notif,
              calm: next.calm,
            });
            if (epoch !== sessionEpochRef.current) return;
            if (serverProfile) {
              mergeRemoteProfile(serverProfile, epoch);
            }
            if (toastMessage) showToast(toastMessage);
          } catch (err) {
            if (epoch !== sessionEpochRef.current) return;
            const msg =
              err instanceof Error && err.message
                ? err.message
                : 'Gagal menyimpan perubahan ke server.';
            showToast(msg);
          }
        })();
      } else if (toastMessage) {
        showToast(toastMessage);
      }
      return ok;
    },
    [mergeRemoteProfile, showToast, token, user?.id]
  );

  const handleUploadAvatar = useCallback(
    async (blob: Blob | null, dataUrl: string): Promise<boolean> => {
      if (!token) {
        showToast('Silakan masuk terlebih dahulu');
        return false;
      }
      const epoch = sessionEpochRef.current;
      const userId = activeUserIdRef.current ?? user?.id ?? null;
      try {
        const result = await uploadProfileAvatar(token, blob, dataUrl, userId);
        if (epoch !== sessionEpochRef.current) return false;
        const nextFoto = result.avatarUrl || result.profile?.foto || '';
        mergeRemoteProfile(
          result.profile ? {...result.profile, foto: nextFoto} : {foto: nextFoto},
          epoch
        );
        if (user) {
          const updatedUser: AuthUser = {
            ...user,
            avatar_url: nextFoto,
            has_avatar: Boolean(nextFoto),
          };
          setUser(updatedUser);
          saveAuthUser(updatedUser);
        }
        showToast('Foto profil diperbarui');
        return true;
      } catch (err) {
        if (epoch !== sessionEpochRef.current) return false;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          clearLocalSession(true);
          setApiError(err.message || 'Token tidak valid atau sesi kedaluwarsa.');
          showToast(err.message || 'Token tidak valid atau sesi kedaluwarsa.');
          return false;
        }
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Gagal mengunggah foto profil ke server.';
        showToast(msg);
        return false;
      }
    },
    [clearLocalSession, mergeRemoteProfile, showToast, token, user]
  );

  const handleDeleteAvatar = useCallback(async () => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      return;
    }
    const epoch = sessionEpochRef.current;
    try {
      const serverProfile = await deleteProfileAvatar(token);
      if (epoch !== sessionEpochRef.current) return;
      mergeRemoteProfile(
        serverProfile ? {...serverProfile, foto: ''} : {foto: ''},
        epoch
      );
      if (user) {
        const updatedUser: AuthUser = {
          ...user,
          avatar_url: '',
          has_avatar: false,
        };
        setUser(updatedUser);
        saveAuthUser(updatedUser);
      }
      showToast('Foto dihapus');
    } catch (err) {
      if (epoch !== sessionEpochRef.current) return;
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearLocalSession(true);
        setApiError(err.message || 'Token tidak valid atau sesi kedaluwarsa.');
        showToast(err.message || 'Token tidak valid atau sesi kedaluwarsa.');
        return;
      }
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menghapus foto profil di server.';
      showToast(msg);
    }
  }, [clearLocalSession, mergeRemoteProfile, showToast, token, user]);

  const handleLookupProfile = useCallback(
    (target: string) => fetchPublicProfile(token, target),
    [token]
  );

  const handleApiFailure = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        const msg = err.message || 'Token tidak valid atau sesi kedaluwarsa.';
        clearLocalSession(true);
        setApiError(msg);
        showToast(msg);
        return;
      }
      const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
      setApiError(msg);
      showToast(msg);
    },
    [clearLocalSession, showToast]
  );

  const refreshProfileSync = useCallback(
    async (activeToken: string) => {
      if (!activeToken || profileSyncInFlightRef.current) return;
      const epoch = sessionEpochRef.current;
      profileSyncInFlightRef.current = true;
      try {
        const snapshot = await fetchSyncSnapshot(activeToken);
        if (epoch !== sessionEpochRef.current) return;
        mergeRemoteProfile(snapshot.profile, epoch, snapshot.user);
      } catch (err) {
        if (epoch !== sessionEpochRef.current) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          handleApiFailure(err, 'Token tidak valid atau sesi kedaluwarsa.');
        }
      } finally {
        profileSyncInFlightRef.current = false;
      }
    },
    [handleApiFailure, mergeRemoteProfile]
  );

  const handleOpenProfileMenu = useCallback(
    (anchor: HTMLElement) => {
      if (profileMenuAnchor === anchor) {
        setProfileMenuAnchor(null);
        return;
      }
      lastProfileTriggerRef.current = anchor;
      setProfileMenuAnchor(anchor);
    },
    [profileMenuAnchor]
  );

  const handleCloseProfileMenu = useCallback((restoreFocus = false) => {
    setProfileMenuAnchor(null);
    if (restoreFocus) {
      lastProfileTriggerRef.current?.focus();
    }
  }, []);

  const handleOpenSettings = useCallback(
    (tab: SettingsTab = 'profil') => {
      setProfileMenuAnchor(null);
      setDrawerOpen(false);
      setModal({type: 'none'});
      setSettingsTab(tab);
      setSettingsOpen(true);
      if (token) {
        void refreshProfileSync(token);
      }
    },
    [refreshProfileSync, token]
  );

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    lastProfileTriggerRef.current?.focus();
  }, []);

  const handleAskLogout = useCallback(() => {
    setProfileMenuAnchor(null);
    setDrawerOpen(false);
    setSettingsOpen(false);
    setModal({type: 'confirmLogout'});
  }, []);

  const handleReenterLogin = useCallback(() => {
    setGoodbyeOpen(false);
    window.location.hash = 'login';
    showToast('Silakan masuk kembali');
  }, [showToast]);

  const syncFromServer = useCallback(
    async (activeToken: string) => {
      if (!activeToken) {
        setMail([]);
        setApiKeys([]);
        setApiError('');
        return [];
      }
      const epoch = sessionEpochRef.current;
      setLoading(true);
      setApiError('');
      try {
        const [snapshot, items] = await Promise.all([
          fetchSyncSnapshot(activeToken),
          fetchItems(activeToken),
        ]);
        if (epoch !== sessionEpochRef.current) return [];
        // Server sync.php (or fallback auth.php?action=me + settings.php) overrides localStorage
        if (snapshot.user || snapshot.profile) {
          mergeRemoteProfile(snapshot.profile, epoch, snapshot.user);
        }
        setMail(items);
        try {
          const settings = await fetchApiKeys(activeToken).catch(() => null);
          if (epoch !== sessionEpochRef.current) return items;
          if (settings) {
            setApiKeys(settings.keys);
            const firstFullKey = settings.keys.find((k) => k.is_active && k.key)?.key;
            if (firstFullKey && !loadApiKey()) {
              setActiveApiKey(firstFullKey);
              saveApiKey(firstFullKey);
            }
          }
        } catch {
          // settings.php optional if user has no keys/settings yet
        }
        return items;
      } catch (err) {
        if (epoch !== sessionEpochRef.current) return [];
        handleApiFailure(err, 'Gagal memuat data dari server.');
        return [];
      } finally {
        if (epoch === sessionEpochRef.current) {
          setLoading(false);
        }
      }
    },
    [handleApiFailure, mergeRemoteProfile]
  );

  // Refresh profile & settings when switching to Pengaturan -> Profil tab
  useEffect(() => {
    if (token && settingsOpen && settingsTab === 'profil') {
      void refreshProfileSync(token);
    }
  }, [token, settingsOpen, settingsTab, refreshProfileSync]);

  // Cross-device sync on tab visibilitychange / focus and lightweight 20s polling while visible
  useEffect(() => {
    if (!token) return;
    let intervalId: number | null = null;

    const stopPolling = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startPolling = () => {
      stopPolling();
      if (document.visibilityState === 'visible') {
        intervalId = window.setInterval(() => {
          if (document.visibilityState === 'visible') {
            void refreshProfileSync(token);
          }
        }, 20000);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshProfileSync(token);
        startPolling();
      } else {
        stopPolling();
      }
    };

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshProfileSync(token);
        startPolling();
      }
    };

    startPolling();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [token, refreshProfileSync]);

  useEffect(() => {
    if (token) {
      document.title = 'ZAMAIL';
      if (
        window.location.pathname === '/login' ||
        window.location.hash === '#login' ||
        window.location.hash === '#buat'
      ) {
        const cleanPath = window.location.pathname === '/login' ? '/' : window.location.pathname;
        window.history.replaceState(null, '', cleanPath + window.location.search);
      }
      void syncFromServer(token);
    } else {
      setMail([]);
      setApiKeys([]);
    }
  }, [token, syncFromServer]);

  // Directional view entrance animation (.enter + --dx)
  useEffect(() => {
    if (currentId !== null) return;
    const appEl = appRef.current;
    if (!appEl) return;
    const nextPos = VIEWS.findIndex((v) => v.key === view);
    const dx =
      nextPos > prevViewPosRef.current
        ? '28px'
        : nextPos < prevViewPosRef.current
        ? '-28px'
        : '0px';
    prevViewPosRef.current = nextPos;
    appEl.style.setProperty('--dx', dx);
    appEl.classList.remove('enter');
    void appEl.offsetWidth;
    appEl.classList.add('enter');
    if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
    enterTimerRef.current = window.setTimeout(() => {
      appEl.classList.remove('enter');
    }, 1100);
  }, [view, selectedApp, unreadOnly, query, currentId]);

  const copyText = useCallback(
    (text: string, successMsg: string): boolean => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(
          () => showToast(successMsg),
          () => showToast('Gagal menyalin')
        );
        return true;
      }
      showToast('Salin tidak didukung browser ini');
      return false;
    },
    [showToast]
  );

  // Live 1-second timer for OTP countdown bars
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Ripple effect matching zamail new.html (.rip)
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.zm-auth')) return;
      const el = target?.closest('button, .card') as HTMLElement | null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const rip = document.createElement('span');
      rip.className = 'rip';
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

  // Close drawer when leaving mobile viewport
  useEffect(() => {
    const mq = window.matchMedia('(max-width:700px),(max-width:950px) and (max-height:500px)');
    const onChange = () => {
      if (!mq.matches) setDrawerOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const apps = useMemo(
    () => Array.from(new Set(mail.filter((m) => m.cat !== 'sent').map((m) => m.app))),
    [mail]
  );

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

  const persistPatch = async (
    id: number,
    payload: Omit<ItemPatchPayload, 'id'>,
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
      const updated = await patchItem(token, {id, ...payload});
      if (updated) {
        setMail((prev) => prev.map((m) => (m.id === id ? {...m, ...updated} : m)));
      }
    } catch (err) {
      setMail(snapshot);
      handleApiFailure(err, 'Gagal menyimpan perubahan ke server.');
    }
  };

  const openMail = (id: number, el?: HTMLElement) => {
    if (el) {
      setOpenOriginRect(el.getBoundingClientRect());
    } else {
      setOpenOriginRect(null);
    }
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
      void persistPatch(id, {is_unread: false, is_read: true}, (prev) =>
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
    void persistPatch(id, {is_starred: nextStar}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, star: nextStar} : m))
    );
  };

  const handleToggleLike = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextLike = !target.like;
    setIsFresh(false);
    void persistPatch(id, {is_liked: nextLike}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, like: nextLike} : m))
    );
  };

  const handleArchive = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextArc = !target.arc;
    const restoreFolder = target.cat === 'sent' ? 'sent' : 'inbox';
    void persistPatch(
      id,
      {is_archived: nextArc, folder: nextArc ? 'archive' : restoreFolder},
      (prev) =>
        prev.map((m) =>
          m.id === id ? {...m, arc: nextArc, folder: nextArc ? 'archive' : restoreFolder} : m
        )
    );
    showToast(nextArc ? 'Email diarsipkan' : 'Dikeluarkan dari arsip');
    setCurrentId(null);
  };

  const handleSpam = (id: number) => {
    void persistPatch(
      id,
      {is_spam: true, is_deleted: true, folder: 'trash'},
      (prev) =>
        prev.map((m) => (m.id === id ? {...m, spam: true, del: true, folder: 'trash'} : m))
    );
    showToast('Dipindahkan ke Sampah sebagai spam');
    setCurrentId(null);
  };

  const handleDelete = (id: number) => {
    const target = mail.find((m) => m.id === id);
    if (!target) return;
    const nextDel = !target.del;
    const nextSpam = nextDel ? Boolean(target.spam) : false;
    const restoreFolder = target.cat === 'sent' ? 'sent' : 'inbox';
    void persistPatch(
      id,
      {
        is_deleted: nextDel,
        is_spam: nextSpam,
        folder: nextDel ? 'trash' : restoreFolder,
      },
      (prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                del: nextDel,
                spam: nextSpam,
                folder: nextDel ? 'trash' : restoreFolder,
              }
            : m
        )
    );
    showToast(nextDel ? 'Email dipindahkan ke Sampah' : 'Email dipulihkan');
    setCurrentId(null);
  };

  const handlePermanentDelete = async (id: number) => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      return;
    }
    const snapshot = mail;
    setMail((prev) => prev.filter((m) => m.id !== id));
    setCurrentId(null);
    try {
      await deleteItemPermanently(token, id);
      showToast('Email dihapus permanen');
    } catch (err) {
      setMail(snapshot);
      handleApiFailure(err, 'Gagal menghapus pesan permanen.');
    }
  };

  const handleMarkUnread = (id: number) => {
    void persistPatch(id, {is_unread: true, is_read: false}, (prev) =>
      prev.map((m) => (m.id === id ? {...m, unread: true} : m))
    );
    showToast('Ditandai belum dibaca');
    setCurrentId(null);
  };

  const handleMove = (id: number, target: BoardCategory) => {
    const current = mail.find((m) => m.id === id);
    if (!current) return;
    setIsFresh(false);
    const patchPayload: Omit<ItemPatchPayload, 'id'> = {
      category: target,
      folder: 'inbox',
      code: target === 'otp' ? current.code ?? '------' : undefined,
      progress: target === 'upd' ? current.p ?? 100 : undefined,
      amount: target === 'fin' ? current.amt ?? 0 : undefined,
    };
    void persistPatch(id, patchPayload, (prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              cat: target,
              folder: 'inbox',
              code: target === 'otp' ? m.code ?? '------' : m.code,
              p: target === 'upd' ? m.p ?? 100 : m.p,
              amt: target === 'fin' ? m.amt ?? 0 : m.amt,
            }
          : m
      )
    );
    setModal({type: 'none'});
    showToast('Email dipindahkan');
  };

  const handleSaveEdit = async (id: number, subject: string, body: string) => {
    if (!subject) {
      showToast('Subjek tidak boleh kosong');
      return;
    }
    setBusy(true);
    setIsFresh(false);
    try {
      await persistPatch(id, {subject, body}, (prev) =>
        prev.map((m) => (m.id === id ? {...m, title: subject, body} : m))
      );
      setModal({type: 'none'});
      showToast('Perubahan pesan disimpan');
    } finally {
      setBusy(false);
    }
  };

  const handleShareMessage = async (id: number) => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      setModal({type: 'account', tab: 'auth'});
      return;
    }
    try {
      const res = await createShareLink(token, id, 24);
      copyText(res.share_url, 'Tautan berbagi disalin (berlaku 24 jam)');
    } catch (err) {
      handleApiFailure(err, 'Gagal membuat tautan berbagi.');
    }
  };

  const handleSend = async (
    to: string,
    subject: string,
    body: string,
    files: DraftAttachmentFile[],
    links: string[]
  ) => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      setModal({type: 'account', tab: 'auth'});
      return;
    }
    setBusy(true);
    try {
      // Cache blobs locally in IndexedDB as fallback/draft cache
      const localMetas: AttachmentFileMeta[] = [];
      for (const f of files) {
        const k = f.k || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        if (f.blob) {
          await putFile(k, f.blob);
        }
        localMetas.push({id: f.id, k, name: f.name, type: f.type, size: f.size});
      }

      const result = await saveMessage(token, {
        recipient: to,
        subject,
        body,
        links,
        files,
        cat: 'sent',
      });

      if (result.item) {
        const mergedAttachments =
          result.item.attachments && result.item.attachments.length > 0
            ? result.item.attachments
            : result.item.files && result.item.files.length > 0
            ? result.item.files
            : result.attachments.length > 0
            ? result.attachments
            : localMetas.length > 0
            ? localMetas
            : undefined;
        setMail((prev) => [
          {
            ...result.item!,
            delivered_internal: result.delivered_internal,
            files: mergedAttachments,
            attachments: mergedAttachments,
            links: result.item!.links ?? (links.length > 0 ? links : undefined),
          },
          ...prev,
        ]);
      } else {
        await syncFromServer(token);
      }

      setModal({type: 'none'});
      showToast(result.message || `Pesan berhasil dikirim ke ${to}`);
    } catch (err) {
      handleApiFailure(err, 'Gagal mengirim email.');
    } finally {
      setBusy(false);
    }
  };

  const triggerNewOtpEffects = (newId: number | null) => {
    setBellRinging(false);
    window.requestAnimationFrame(() => {
      setBellRinging(true);
      window.setTimeout(() => setBellRinging(false), 750);
    });
    if (newId !== null) {
      setFreshCardId(newId);
      if (freshTimerRef.current) window.clearTimeout(freshTimerRef.current);
      freshTimerRef.current = window.setTimeout(() => setFreshCardId(null), 1500);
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
      setActiveApiKey(key);
      let newestId: number | null = null;
      if (token) {
        const items = await syncFromServer(token);
        const latestOtp = items
          .filter((m) => m.cat === 'otp')
          .sort((a, b) => b.t - a.t)[0];
        newestId = latestOtp ? latestOtp.id : null;
      }
      setNow(Date.now());
      triggerNewOtpEffects(newestId);
      showToast('OTP baru masuk');
    } catch (err) {
      handleApiFailure(err, 'Gagal menguji ingest API.');
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateOtp = () => {
    if (!activeApiKey) {
      showToast('Atur X-API-Key terlebih dahulu untuk uji ingest');
      setModal({type: 'account', tab: 'ingest'});
      return;
    }
    const code = String(Math.floor(Math.random() * 900000 + 100000));
    void handleTestIngest(activeApiKey, {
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
      await markAllItemsRead(token);
      showToast('Semua ditandai sudah dibaca');
    } catch (err) {
      setMail(snapshot);
      handleApiFailure(err, 'Gagal menandai semua email sudah dibaca.');
    }
  };

  const handleShareList = () => {
    const summary = shown.map((m) => `${m.app}: ${m.title}`).join('\n');
    copyText(summary, 'Daftar judul email disalin');
  };

  const handleGateLogin = async (email: string, password: string): Promise<AuthResponse> => {
    setApiError('');
    return loginUser(email, password);
  };

  const handleGateRegister = async (
    name: string,
    email: string,
    password: string,
    phone?: string
  ): Promise<AuthResponse> => {
    setApiError('');
    return registerUser(name || email.split('@')[0], email, password, phone);
  };

  const handleAuthComplete = (res: AuthResponse, mode: 'masuk' | 'daftar') => {
    // 1. Wipe previous account session, storage, inbox, and attachment caches
    sessionEpochRef.current += 1;
    clearAllAccountStorage();
    clearAttachmentCache();
    document.body.classList.remove('leave');

    // 2. Store new isolated session
    const nextUser = res.user;
    const nextUserId = nextUser?.id ?? null;
    activeUserIdRef.current = nextUserId;
    saveAuthToken(res.token);
    saveAuthUser(nextUser);

    // 3. Build clean profile directly from response.user (no stale account fallback)
    const freshProfile = buildProfileFromUser(nextUser);
    if (nextUserId !== null && String(nextUserId).trim() !== '') {
      saveProfile(freshProfile, nextUserId);
    }

    setMail([]);
    setApiKeys([]);
    setActiveApiKey('');
    setReadIds([]);
    setSelectedApp('');
    setQuery('');
    setUnreadOnly(false);
    setCurrentId(null);
    setView('inbox');
    setFreshCardId(null);
    setOpenOriginRect(null);
    setDrawerOpen(false);
    setProfileMenuAnchor(null);
    setSettingsOpen(false);
    setGoodbyeOpen(false);
    setApiError('');
    setModal({type: 'none'});

    setUser(nextUser);
    setProfile(freshProfile);
    setToken(res.token);

    const cleanPath = window.location.pathname === '/login' ? '/' : window.location.pathname;
    window.history.replaceState(null, '', cleanPath + window.location.search);
    document.title = 'ZAMAIL';
    showToast(mode === 'daftar' ? 'Akun terdaftar dan masuk' : 'Berhasil masuk');
  };

  const handleLogin = async (email: string, password: string) => {
    setBusy(true);
    setApiError('');
    try {
      const res = await loginUser(email, password);
      handleAuthComplete(res, 'masuk');
    } catch (err) {
      handleApiFailure(err, 'Login gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (name: string, email: string, password: string) => {
    setBusy(true);
    setApiError('');
    try {
      const res = await registerUser(name || email.split('@')[0], email, password);
      handleAuthComplete(res, 'daftar');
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
    const activeToken = token;
    try {
      if (activeToken) {
        await logoutUser(activeToken).catch(() => undefined);
      }
    } finally {
      clearLocalSession(true);
      setApiError('');
      setBusy(false);
      setGoodbyeOpen(false);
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
      const res = await fetchApiKeys(token);
      setApiKeys(res.keys);
      showToast(`Memuat ${res.keys.length} API key`);
    } catch (err) {
      handleApiFailure(err, 'Gagal memuat daftar API key.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateApiKey = async (appName: string) => {
    if (!token) {
      showToast('Silakan masuk terlebih dahulu');
      return;
    }
    setBusy(true);
    try {
      const res = await createApiKey(token, appName);
      setApiKeys(res.keys);
      if (res.createdKey) {
        setActiveApiKey(res.createdKey);
        saveApiKey(res.createdKey);
        copyText(res.createdKey, 'API Key baru dibuat & disalin');
      } else {
        showToast('API Key baru dibuat');
      }
    } catch (err) {
      handleApiFailure(err, 'Gagal membuat API Key.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleApiKey = async (id: number | string, nextActive: boolean) => {
    if (!token) return;
    setBusy(true);
    try {
      await toggleApiKeyActive(token, id, nextActive);
      setApiKeys((prev) =>
        prev.map((k) => (k.id === id ? {...k, is_active: nextActive} : k))
      );
      showToast(nextActive ? 'API Key diaktifkan' : 'API Key dinonaktifkan');
    } catch (err) {
      handleApiFailure(err, 'Gagal mengubah status API Key.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteApiKey = async (id: number | string) => {
    if (!token) return;
    setBusy(true);
    try {
      await deleteApiKey(token, id);
      setApiKeys((prev) => prev.filter((k) => k.id !== id));
      showToast('API Key dihapus');
    } catch (err) {
      handleApiFailure(err, 'Gagal menghapus API Key.');
    } finally {
      setBusy(false);
    }
  };

  const emptyMessage = loading
    ? 'Memuat email dari server...'
    : apiError
    ? apiError
    : !token
    ? 'Belum masuk. Login dengan akun @zamail.web.id untuk sinkronisasi email.'
    : 'Belum ada email di sini.';

  const renderEmptyState = (showAction: boolean) => (
    <div className="empty">
      <div>{emptyMessage}</div>
      {showAction && (!token || apiError) && !loading && (
        <button
          type="button"
          className="add"
          style={{marginTop: '12px'}}
          onClick={() => setModal({type: 'account', tab: 'auth'})}
        >
          Masuk kembali
        </button>
      )}
    </div>
  );

  const handleMainScroll = () => {
    const el = mainRef.current;
    if (!el) return;
    const y = el.scrollTop;
    if (Math.abs(y - lastScrollRef.current) < 8) return;
    setFabLow(y > lastScrollRef.current && y > 60);
    lastScrollRef.current = y;
  };

  const profileSystemNode = (
    <ProfileSystem
      accountKey={`${user?.id ?? ''}:${token ? token.slice(-6) : 'guest'}`}
      profile={profile}
      menuAnchor={profileMenuAnchor}
      settingsOpen={settingsOpen}
      settingsTab={settingsTab}
      goodbyeOpen={goodbyeOpen}
      onUpdateProfile={handleUpdateProfile}
      onUploadAvatar={handleUploadAvatar}
      onDeleteAvatar={handleDeleteAvatar}
      onLookupProfile={handleLookupProfile}
      onCloseMenu={handleCloseProfileMenu}
      onOpenSettings={handleOpenSettings}
      onCloseSettings={handleCloseSettings}
      onChangeTab={setSettingsTab}
      onAskLogout={handleAskLogout}
      onReenterLogin={handleReenterLogin}
      onToast={showToast}
    />
  );

  if (!token) {
    return (
      <>
        <LoginView
          initialError={apiError}
          onLogin={handleGateLogin}
          onRegister={handleGateRegister}
          onAuthComplete={handleAuthComplete}
        />
        {profileSystemNode}
        <div className={`toast ${toastVisible ? 'show' : ''}`} id="toast" role="status">
          {toastMsg}
        </div>
      </>
    );
  }

  return (
    <>
      <div
        ref={appRef}
        className={`app ${drawerOpen ? 'drawer' : ''} ${currentMail ? 'is-reading' : ''}`}
      >
        {/* Mobile top bar */}
        <div id="mbar">
          <button
            type="button"
            id="menu"
            aria-label="Menu"
            onClick={() => setDrawerOpen(true)}
          >
            ☰
          </button>
          <span id="slot">
            <input
              className="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="⌕ Cari email"
              aria-label="Cari email"
            />
          </span>
          <button
            type="button"
            id="maria"
            aria-label="Ringkasan Aria"
            onClick={() => setModal({type: 'aria'})}
          >
            ✦
          </button>
        </div>

        {/* Mobile drawer scrim */}
        <div id="scrim" onClick={() => setDrawerOpen(false)} />

        {/* Left icon rail / mobile drawer */}
        <Sidebar
          mail={mail}
          view={view}
          profile={profile}
          profileMenuOpen={Boolean(profileMenuAnchor)}
          onSelectView={handleSelectView}
          onSimulateOtp={handleSimulateOtp}
          onOpenAria={() => setModal({type: 'aria'})}
          onOpenProfileMenu={handleOpenProfileMenu}
          onCloseDrawer={() => setDrawerOpen(false)}
        />

      {/* Main workspace */}
      <main
        ref={mainRef}
        className={currentMail ? 'reading' : ''}
        onScroll={handleMainScroll}
      >
        {!currentMail ? (
          <>
            <header>
              <div id="slotm">
                <input
                  className="search"
                  id="q"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  placeholder="⌕ Cari email"
                  aria-label="Cari email"
                />
              </div>
              <div className="ttl">
                <h1 id="title">
                  {view === 'inbox' ? (
                    <>
                      Semua pesanmu,
                      <br />
                      satu tempat
                    </>
                  ) : (
                    viewTitle
                  )}
                </h1>
                <small id="sub">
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
                className="add"
                id="write"
                onClick={() => setModal({type: 'compose', to: '', subject: '', body: ''})}
              >
                ＋ Tulis Email
              </button>
              <button
                type="button"
                className={`bell ${hasUnread ? 'new' : ''} ${bellRinging ? 'ring' : ''}`}
                id="bell"
                aria-label="Notifikasi"
                onClick={() => void handleMarkAllRead()}
              >
                ♧
              </button>
            </header>

            <div className="cats" id="cats">
              {CAT_BAR.map(({key, label}) => (
                <button
                  key={key}
                  type="button"
                  className={key === view ? 'on' : ''}
                  onClick={() => handleSelectView(key)}
                >
                  <i>
                    <PathIcon d={ICON_PATHS[key][0]} />
                  </i>
                  {label}
                </button>
              ))}
            </div>

            <div id="chips">
              {apps.map((appName) => (
                <button
                  key={appName}
                  type="button"
                  className={selectedApp === appName ? 'on' : ''}
                  onClick={() => handleSelectApp(appName)}
                >
                  {appName}
                </button>
              ))}
            </div>

            <div className="tools">
              <button type="button" id="share" onClick={handleShareList}>
                ↗ Bagikan
              </button>
              <button
                type="button"
                id="filter"
                className={unreadOnly ? 'on' : ''}
                onClick={() => setUnreadOnly((prev) => !prev)}
              >
                ≡ Belum dibaca
              </button>
            </div>

            <div className="board" id="board">
              {boardColumns ? (
                boardColumns.map((colKey, colIdx) => {
                  const items = shown.filter((m) => m.cat === colKey);
                  return (
                    <section key={colKey}>
                      <div className="pill">
                        {CATEGORY_META[colKey].name}
                        <b>{items.length}</b>
                      </div>
                      {items.length > 0 ? (
                        <div className="grid">
                          {items.map((item, idx) => (
                            <MailCard
                              key={item.id}
                              mail={item}
                              index={idx}
                              now={now}
                              isFresh={freshCardId === item.id}
                              onOpen={openMail}
                              onToggleStar={handleToggleStar}
                              onCopyOtp={(code) => copyText(code, 'Kode OTP disalin')}
                            />
                          ))}
                        </div>
                      ) : (
                        renderEmptyState(colIdx === 0)
                      )}
                    </section>
                  );
                })
              ) : (
                <section>
                  {shown.length > 0 ? (
                    <div className="grid">
                      {shown.map((item, idx) => (
                        <MailCard
                          key={item.id}
                          mail={item}
                          index={idx}
                          now={now}
                          isFresh={freshCardId === item.id}
                          onOpen={openMail}
                          onToggleStar={handleToggleStar}
                          onCopyOtp={(code) => copyText(code, 'Kode OTP disalin')}
                        />
                      ))}
                    </div>
                  ) : (
                    renderEmptyState(true)
                  )}
                </section>
              )}
            </div>
          </>
        ) : (
          <MailDetail
            mail={currentMail}
            token={token}
            ids={readIds}
            now={now}
            isFresh={isFresh}
            openOriginRect={openOriginRect}
            onBack={() => setCurrentId(null)}
            onNavigate={(id) => openMail(id)}
            onArchive={handleArchive}
            onSpam={handleSpam}
            onDelete={handleDelete}
            onPermanentDelete={(id) => void handlePermanentDelete(id)}
            onMarkUnread={handleMarkUnread}
            onMove={(id) => setModal({type: 'move', id})}
            onEdit={(m) =>
              setModal({type: 'edit', id: m.id, subject: m.title, body: m.body})
            }
            onShare={(id) => void handleShareMessage(id)}
            onToggleStar={handleToggleStar}
            onToggleLike={handleToggleLike}
            onReply={(m) =>
              setModal({
                type: 'compose',
                to: m.recipient || m.app,
                subject: `Re: ${m.title}`,
                body: '',
              })
            }
            onForward={(m) =>
              setModal({
                type: 'compose',
                to: '',
                subject: `Fwd: ${m.title}`,
                body: m.body,
                files: m.files,
                links: m.links,
              })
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

      {/* Right rail (#side, desktop >= 1200px) */}
      <RightRail
        mail={mail}
        apps={apps}
        selectedApp={selectedApp}
        profile={profile}
        profileMenuOpen={Boolean(profileMenuAnchor)}
        onSelectApp={handleSelectApp}
        onOpenAria={() => setModal({type: 'aria'})}
        onOpenProfileMenu={handleOpenProfileMenu}
      />

      {/* Mobile bottom nav */}
      <nav id="bnav" aria-label="Navigasi utama">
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
        id="fab"
        className={`add ${fabLow ? 'low' : ''}`}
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
        apiKeys={apiKeys}
        activeApiKey={activeApiKey}
        authError={apiError}
        busy={busy}
        onClose={() => setModal({type: 'none'})}
        onToast={showToast}
        onCopy={copyText}
        onSend={handleSend}
        onSaveEdit={handleSaveEdit}
        onMove={handleMove}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onApplyToken={handleApplyToken}
        onAskLogout={handleAskLogout}
        onLogout={handleLogout}
        onRefreshSettings={handleRefreshSettings}
        onCreateApiKey={handleCreateApiKey}
        onToggleApiKey={handleToggleApiKey}
        onDeleteApiKey={handleDeleteApiKey}
        onSelectActiveApiKey={(k) => {
          setActiveApiKey(k);
          saveApiKey(k);
        }}
        onTestIngest={handleTestIngest}
      />
      </div>

      {/* Profile menu, Settings window & Goodbye screen */}
      {profileSystemNode}

      {/* Toast */}
      <div className={`toast ${toastVisible ? 'show' : ''}`} id="toast" role="status">
        {toastMsg}
      </div>
    </>
  );
}
