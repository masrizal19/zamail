import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {getAvatarInitial} from '../data';
import {ProfileSettings, PublicUserProfile, SettingsTab} from '../types';
import {PathIcon} from './Icons';

const TABS: Array<{id: SettingsTab; label: string; path: string}> = [
  {
    id: 'umum',
    label: 'Umum',
    path: 'M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2',
  },
  {
    id: 'profil',
    label: 'Profil',
    path: 'M10 11a4 4 0 100-8 4 4 0 000 8zM3 21c0-4 3-7 7-7 2 0 3 .5 4 1M15 18l2 2 4-4',
  },
  {
    id: 'aman',
    label: 'Keamanan',
    path: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  },
  {
    id: 'notif',
    label: 'Notifikasi',
    path: 'M13 3L5 14h6l-1 7 9-12h-6z',
  },
  {
    id: 'paket',
    label: 'Langganan',
    path: 'M4 6h15v14H4zM4 6l11-3v3M15 13h4',
  },
];

const PEN_PATH = 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3';
const CAM_PATH = 'M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z';
const LOGOUT_PATH = 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9';

interface ProfileSystemProps {
  accountKey: string;
  profile: ProfileSettings;
  menuAnchor: HTMLElement | null;
  settingsOpen: boolean;
  settingsTab: SettingsTab;
  goodbyeOpen: boolean;
  onUpdateProfile: (
    next: ProfileSettings,
    toastMessage?: string,
    syncServer?: boolean
  ) => boolean;
  onUploadAvatar: (blob: Blob | null, dataUrl: string) => void;
  onLookupProfile: (query: string) => Promise<PublicUserProfile>;
  onCloseMenu: (restoreFocus?: boolean) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onCloseSettings: () => void;
  onChangeTab: (tab: SettingsTab) => void;
  onAskLogout: () => void;
  onReenterLogin: () => void;
  onToast: (message: string) => void;
}

export function ProfileSystem({
  accountKey,
  profile,
  menuAnchor,
  settingsOpen,
  settingsTab,
  goodbyeOpen,
  onUpdateProfile,
  onUploadAvatar,
  onLookupProfile,
  onCloseMenu,
  onOpenSettings,
  onCloseSettings,
  onChangeTab,
  onAskLogout,
  onReenterLogin,
  onToast,
}: ProfileSystemProps) {
  const menuOpen = Boolean(menuAnchor);
  const [editing, setEditing] = useState<'' | 'user' | 'nama'>('');
  const [editValue, setEditValue] = useState('');
  const [avatarGlow, setAvatarGlow] = useState(false);
  const [lookupInput, setLookupInput] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookedUp, setLookedUp] = useState<PublicUserProfile | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const glideRef = useRef<HTMLSpanElement>(null);
  const reenterBtnRef = useRef<HTMLButtonElement>(null);
  const glowTimerRef = useRef<number | null>(null);

  const avatarInitial = getAvatarInitial(profile.nama);
  const avatarBgStyle = profile.foto
    ? {backgroundImage: `url("${profile.foto}")`}
    : undefined;
  const subLabel = profile.privat ? 'Profil privat' : `@${profile.user}`;

  const positionMenu = useCallback(() => {
    const m = menuRef.current;
    if (!m || !menuAnchor) return;
    const r = menuAnchor.getBoundingClientRect();
    const w = 250;
    const h = m.offsetHeight || 220;
    const fromAside = Boolean(menuAnchor.closest('aside'));
    const x = fromAside ? r.right + 14 : r.right - w;
    const y = fromAside ? r.bottom - h : r.bottom + 8;
    const clampedX = Math.max(10, Math.min(x, window.innerWidth - w - 10));
    const clampedY = Math.max(10, Math.min(y, window.innerHeight - h - 10));
    m.style.left = `${clampedX}px`;
    m.style.top = `${clampedY}px`;
    m.style.setProperty('--origin', fromAside ? 'bottom left' : 'top right');
  }, [menuAnchor]);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    positionMenu();
    const id = window.setTimeout(() => {
      menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    }, 60);
    return () => window.clearTimeout(id);
  }, [menuOpen, positionMenu]);

  const updateGlide = useCallback(() => {
    const btn = tabRefs.current[settingsTab];
    const glide = glideRef.current;
    if (!btn || !glide) return;
    glide.style.width = `${btn.offsetWidth}px`;
    glide.style.height = `${btn.offsetHeight}px`;
    glide.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
  }, [settingsTab]);

  useLayoutEffect(() => {
    if (!settingsOpen) return;
    updateGlide();
    const t = window.setTimeout(updateGlide, 60);
    return () => window.clearTimeout(t);
  }, [settingsOpen, settingsTab, updateGlide]);

  useEffect(() => {
    setEditing('');
    setEditValue('');
    setLookupInput('');
    setLookupBusy(false);
    setLookupError('');
    setLookedUp(null);
  }, [accountKey]);

  useEffect(() => {
    if (settingsOpen) {
      setEditing('');
      window.setTimeout(() => {
        tabRefs.current[settingsTab]?.focus();
      }, 60);
    }
  }, [settingsOpen, settingsTab]);

  useEffect(() => {
    if (editing && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editing]);

  useEffect(() => {
    if (goodbyeOpen) {
      window.setTimeout(() => {
        reenterBtnRef.current?.focus();
      }, 300);
    }
  }, [goodbyeOpen]);

  useEffect(() => {
    return () => {
      if (glowTimerRef.current) window.clearTimeout(glowTimerRef.current);
    };
  }, []);

  // Click outside profile menu
  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target)) return;
      if (menuAnchor?.contains(target)) return;
      onCloseMenu(false);
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [menuOpen, menuAnchor, onCloseMenu]);

  // Capture-phase keyboard handling (takes precedence over inbox Escape shortcut)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (goodbyeOpen) {
        if (e.key === 'Escape') e.stopImmediatePropagation();
        return;
      }
      if (editing && (e.target as HTMLElement | null)?.id === 'pin') {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.key === 'Enter') {
            commitEdit();
          } else {
            setEditing('');
          }
          return;
        }
      }
      if (e.key === 'Escape' && (menuOpen || settingsOpen)) {
        e.stopImmediatePropagation();
        if (menuOpen) {
          onCloseMenu(true);
        } else {
          onCloseSettings();
        }
        return;
      }
      if (menuOpen && /^Arrow(Up|Down)$/.test(e.key)) {
        const m = menuRef.current;
        if (!m) return;
        e.preventDefault();
        const items = Array.from(m.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
        if (items.length === 0) return;
        const idx = items.indexOf(document.activeElement as HTMLButtonElement);
        const nextIdx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[nextIdx]?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  // Resize & popstate cleanup
  useEffect(() => {
    const onResize = () => {
      if (menuOpen) onCloseMenu(false);
      if (settingsOpen) updateGlide();
    };
    const onPopState = () => {
      if (menuOpen) onCloseMenu(false);
      if (settingsOpen) onCloseSettings();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('popstate', onPopState);
    };
  }, [menuOpen, settingsOpen, onCloseMenu, onCloseSettings, updateGlide]);

  const startEdit = (field: 'user' | 'nama') => {
    setEditing(field);
    setEditValue(profile[field]);
  };

  const commitEdit = () => {
    if (!editing) return;
    let val = editValue.trim();
    if (editing === 'user') {
      val = val.replace(/^@/, '').toLowerCase();
      if (!/^[a-z0-9._]{3,20}$/.test(val)) {
        onToast('Pakai 3–20 huruf, angka, titik, atau _');
        return;
      }
    } else if (!val) {
      onToast('Nama tidak boleh kosong');
      return;
    }
    const ok = onUpdateProfile({...profile, [editing]: val});
    setEditing('');
    onToast(ok ? 'Profil disimpan' : 'Berubah, tapi tidak tersimpan permanen');
  };

  const toggleSwitch = (key: 'privat' | 'hideotp' | 'notif' | 'calm') => {
    onUpdateProfile({...profile, [key]: !profile[key]});
  };

  const triggerPhotoPicker = () => {
    onCloseMenu(false);
    fileRef.current?.click();
  };

  const handlePhotoChange = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      onToast('Gunakan file PNG atau JPG');
      return;
    }
    if (file.size > 10 * 1048576) {
      onToast('Ukuran foto maksimal 10 MB');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      onToast('Foto tidak bisa dibaca');
    };
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const side = Math.min(img.width, img.height);
      canvas.width = 400;
      canvas.height = 400;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 400, 400);
        ctx.drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          400,
          400
        );
      }
      URL.revokeObjectURL(objectUrl);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const ok = onUpdateProfile({...profile, foto: dataUrl}, undefined, false);
      canvas.toBlob(
        (blob) => {
          onUploadAvatar(blob, dataUrl);
        },
        'image/jpeg',
        0.85
      );
      if (settingsOpen) {
        setAvatarGlow(false);
        window.requestAnimationFrame(() => {
          setAvatarGlow(true);
          if (glowTimerRef.current) window.clearTimeout(glowTimerRef.current);
          glowTimerRef.current = window.setTimeout(() => setAvatarGlow(false), 1250);
        });
      }
      onToast(ok ? 'Foto profil diperbarui' : 'Foto berubah, tapi tidak tersimpan permanen');
    };
    img.src = objectUrl;
  };

  const handleLookupSubmit = async () => {
    const q = lookupInput.trim();
    if (!q) {
      setLookupError('Masukkan @username atau email.');
      setLookedUp(null);
      return;
    }
    setLookupBusy(true);
    setLookupError('');
    setLookedUp(null);
    try {
      const result = await onLookupProfile(q);
      setLookedUp(result);
    } catch (err) {
      const msg =
        err instanceof Error && err.message ? err.message : 'Profil tidak ditemukan.';
      setLookupError(msg);
    } finally {
      setLookupBusy(false);
    }
  };

  const activeTabMeta = TABS.find((t) => t.id === settingsTab) ?? TABS[1];

  const renderToggleRow = (
    key: 'privat' | 'hideotp' | 'notif' | 'calm',
    title: string,
    desc: string
  ) => (
    <div className="r" key={key}>
      <div>
        {title}
        {desc && <small>{desc}</small>}
      </div>
      <button
        type="button"
        className="sw"
        role="switch"
        aria-checked={Boolean(profile[key])}
        aria-label={title}
        onClick={() => toggleSwitch(key)}
      />
    </div>
  );

  const renderFieldRow = (field: 'user' | 'nama', title: string, displayText: string) => (
    <div className="r" key={field}>
      <div>{title}</div>
      {editing === field ? (
        <div className="val">
          <input
            ref={editInputRef}
            id="pin"
            maxLength={field === 'user' ? 20 : 40}
            value={editValue}
            aria-label={title}
            onChange={(e) => setEditValue(e.target.value)}
          />
          <button type="button" className="soft" onClick={commitEdit}>
            Simpan
          </button>
        </div>
      ) : (
        <div className="val">
          <span>{displayText}</span>
          <button
            type="button"
            className="round"
            aria-label={`Ubah ${title}`}
            onClick={() => startEdit(field)}
          >
            <PathIcon d={PEN_PATH} />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Hidden PNG/JPG avatar picker */}
      <input
        ref={fileRef}
        type="file"
        id="avfile"
        accept="image/png,image/jpeg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          handlePhotoChange(file);
        }}
      />

      {/* Profile Popover Menu (.pm) */}
      <div
        ref={menuRef}
        className={`pm ${menuOpen ? 'show' : ''}`}
        id="pm"
        role="menu"
        aria-label="Menu profil"
      >
        <div className="pm-head">
          <div className="face ava" style={avatarBgStyle}>
            {profile.foto ? '' : avatarInitial}
          </div>
          <div>
            <b>{profile.nama}</b>
            <small>{subLabel}</small>
          </div>
        </div>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCloseMenu(false);
            onOpenSettings('profil');
          }}
        >
          <PathIcon d={TABS[1].path} /> Edit profil
        </button>
        <button type="button" role="menuitem" onClick={triggerPhotoPicker}>
          <PathIcon d={CAM_PATH} /> Ganti foto
        </button>
        <button
          type="button"
          role="menuitem"
          className="out"
          onClick={() => {
            onCloseMenu(false);
            onAskLogout();
          }}
        >
          <PathIcon d={LOGOUT_PATH} /> Keluar (Logout)
        </button>
      </div>

      {/* Settings Window (.ov / .set) */}
      <div
        className={`ov ${settingsOpen ? 'show' : ''}`}
        id="sv"
        onClick={(e) => {
          if (e.target === e.currentTarget) onCloseSettings();
        }}
      >
        <div className="set" id="set" role="dialog" aria-modal="true" aria-label="Pengaturan akun">
          <nav className="tabs" aria-label="Kategori pengaturan">
            <span className="glide" ref={glideRef} />
            {TABS.map((t) => {
              const active = t.id === settingsTab;
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[t.id] = el;
                  }}
                  type="button"
                  className={active ? 'on' : ''}
                  aria-current={active ? 'true' : undefined}
                  onClick={() => {
                    setEditing('');
                    onChangeTab(t.id);
                  }}
                >
                  <PathIcon d={t.path} />
                  {t.label}
                </button>
              );
            })}
          </nav>

          <div className="pane">
            <div className="phead">
              <h2 id="ptitle">{activeTabMeta.label}</h2>
              <button
                type="button"
                className="round"
                aria-label="Tutup"
                onClick={onCloseSettings}
              >
                ✕
              </button>
            </div>

            <div className="rows" id="prows" key={settingsTab}>
              {settingsTab === 'umum' && (
                <>
                  {renderToggleRow('calm', 'Kurangi animasi', 'Matikan transisi dan motion')}
                  <div className="r">
                    <div>Bahasa</div>
                    <div className="val">Indonesia</div>
                  </div>
                </>
              )}

              {settingsTab === 'profil' && (
                <>
                  {renderToggleRow(
                    'privat',
                    'Profil privat',
                    'Sembunyikan nama pengguna di panel'
                  )}
                  <div className="r">
                    <div>
                      Avatar
                      <small>Disarankan 800×800 px (PNG/JPG)</small>
                    </div>
                    <div className="val">
                      {profile.foto && (
                        <button
                          type="button"
                          className="soft"
                          onClick={() => onUpdateProfile({...profile, foto: ''}, 'Foto dihapus')}
                        >
                          Hapus
                        </button>
                      )}
                      <button
                        type="button"
                        className={`avbtn ava ${avatarGlow ? 'done' : ''}`}
                        aria-label="Ganti foto"
                        style={avatarBgStyle}
                        onClick={triggerPhotoPicker}
                      >
                        {profile.foto ? '' : avatarInitial}
                      </button>
                    </div>
                  </div>
                  {renderFieldRow('user', 'Tautan profil', `zamail.app/@${profile.user}`)}
                  {renderFieldRow('nama', 'Nama tampilan', profile.nama)}
                  <div className="r">
                    <div>
                      Lihat profil lain
                      <small>Cari @username atau email @zamail.web.id</small>
                    </div>
                    <div className="val">
                      <input
                        type="text"
                        placeholder="@username"
                        aria-label="Cari profil pengguna lain"
                        value={lookupInput}
                        onChange={(e) => setLookupInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleLookupSubmit();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="soft"
                        disabled={lookupBusy}
                        onClick={() => void handleLookupSubmit()}
                      >
                        {lookupBusy ? '...' : 'Lihat'}
                      </button>
                    </div>
                  </div>
                  {lookupError && (
                    <div className="r">
                      <div>
                        <small style={{color: '#b4233a'}}>{lookupError}</small>
                      </div>
                    </div>
                  )}
                  {lookedUp && (
                    <div className="r">
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                        <div
                          className="avbtn ava"
                          aria-hidden="true"
                          style={
                            !lookedUp.is_private && lookedUp.avatar_url
                              ? {backgroundImage: `url("${lookedUp.avatar_url}")`}
                              : undefined
                          }
                        >
                          {!lookedUp.is_private && lookedUp.avatar_url
                            ? ''
                            : lookedUp.is_private
                            ? '•'
                            : getAvatarInitial(lookedUp.display_name)}
                        </div>
                        <div>
                          {lookedUp.is_private ? 'Profil privat' : lookedUp.display_name}
                          <small>
                            {lookedUp.is_private
                              ? 'Pengguna ini menyembunyikan detail profilnya.'
                              : lookedUp.username
                              ? `@${lookedUp.username}${lookedUp.email ? ` · ${lookedUp.email}` : ''}`
                              : lookedUp.email || 'Akun ZAMAIL'}
                          </small>
                          {!lookedUp.is_private && lookedUp.bio && (
                            <small>{lookedUp.bio}</small>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="soft"
                        onClick={() => {
                          setLookedUp(null);
                          setLookupError('');
                        }}
                      >
                        Tutup
                      </button>
                    </div>
                  )}
                </>
              )}

              {settingsTab === 'aman' && (
                <>
                  {renderToggleRow(
                    'hideotp',
                    'Samarkan kode OTP',
                    'Kode diburamkan, tombol salin tetap bisa dipakai'
                  )}
                  <div className="r">
                    <div>
                      Sesi di browser ini
                      <small>Keluar dari akun</small>
                    </div>
                    <button
                      type="button"
                      className="soft danger"
                      onClick={() => {
                        onCloseSettings();
                        onAskLogout();
                      }}
                    >
                      Keluar
                    </button>
                  </div>
                </>
              )}

              {settingsTab === 'notif' && (
                <>
                  {renderToggleRow(
                    'notif',
                    'Tanda lonceng',
                    'Titik dan getaran saat ada email baru'
                  )}
                </>
              )}

              {settingsTab === 'paket' && (
                <div className="r">
                  <div>
                    Paket saat ini
                    <small>Versi demo</small>
                  </div>
                  <div className="val">
                    <b>Gratis</b>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Goodbye Screen (.ov.bye) */}
      <div
        className={`ov bye ${goodbyeOpen ? 'show' : ''}`}
        id="bye"
        role="dialog"
        aria-modal="true"
        aria-label="Sudah keluar"
      >
        <div>
          <div
            className="avbtn ava"
            aria-hidden="true"
            style={avatarBgStyle}
          >
            {profile.foto ? '' : avatarInitial}
          </div>
          <h2>Sampai jumpa</h2>
          <p>Anda sudah keluar dari ZAMAIL.</p>
          <button
            ref={reenterBtnRef}
            type="button"
            className="add"
            onClick={onReenterLogin}
          >
            Masuk kembali
          </button>
        </div>
      </div>
    </>
  );
}
