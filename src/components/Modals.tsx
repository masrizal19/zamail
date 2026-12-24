import {useEffect, useMemo, useRef, useState} from 'react';
import {CATEGORY_META, formatRupiah, getAvatarInitial} from '../data';
import {API_BASE_URL, isZamailEmail, searchProfiles} from '../lib/api';
import {
  fileKind,
  formatBytes,
  MAX_ATTACHMENT_BYTES,
  normalizeAttachmentLink,
} from '../lib/attachments';
import {
  ApiKeyRecord,
  AuthUser,
  BoardCategory,
  DraftAttachmentFile,
  MailItem,
  ModalState,
  PublicUserProfile,
} from '../types';

const FILE_PICKERS: Array<{label: string; accept: string}> = [
  {
    label: '📄 Dokumen',
    accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.json',
  },
  {label: '🖼️ Gambar', accept: 'image/*'},
  {label: '🎵 Audio', accept: 'audio/*'},
  {label: '🎬 Video', accept: 'video/*'},
  {label: '📦 File lain', accept: ''},
];

interface ModalsProps {
  modal: ModalState;
  mail: MailItem[];
  token: string;
  user: AuthUser | null;
  apiKeys: ApiKeyRecord[];
  activeApiKey: string;
  authError: string;
  busy: boolean;
  onClose: () => void;
  onToast: (message: string) => void;
  onCopy: (text: string, message: string) => boolean;
  onSend: (
    to: string,
    subject: string,
    body: string,
    files: DraftAttachmentFile[],
    links: string[]
  ) => Promise<void>;
  onSaveEdit: (id: number, subject: string, body: string) => Promise<void>;
  onMove: (id: number, target: BoardCategory) => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  onApplyToken: (token: string) => Promise<void>;
  onAskLogout: () => void;
  onLogout: () => Promise<void>;
  onRefreshSettings: () => Promise<void>;
  onCreateApiKey: (appName: string) => Promise<void>;
  onToggleApiKey: (id: number | string, nextActive: boolean) => Promise<void>;
  onDeleteApiKey: (id: number | string) => Promise<void>;
  onSelectActiveApiKey: (key: string) => void;
  onTestIngest: (
    apiKey: string,
    payload: {app: string; title: string; body: string; code: string}
  ) => Promise<void>;
}

export function Modals({
  modal,
  mail,
  token,
  user,
  apiKeys,
  activeApiKey,
  authError,
  busy,
  onClose,
  onToast,
  onCopy,
  onSend,
  onSaveEdit,
  onMove,
  onLogin,
  onRegister,
  onApplyToken,
  onAskLogout,
  onLogout,
  onRefreshSettings,
  onCreateApiKey,
  onToggleApiKey,
  onDeleteApiKey,
  onSelectActiveApiKey,
  onTestIngest,
}: ModalsProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [draftFiles, setDraftFiles] = useState<DraftAttachmentFile[]>([]);
  const [draftLinks, setDraftLinks] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [suggestions, setSuggestions] = useState<PublicUserProfile[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const [suppressSuggest, setSuppressSuggest] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toWrapRef = useRef<HTMLDivElement>(null);
  const toInputRef = useRef<HTMLInputElement>(null);
  const subjectInputRef = useRef<HTMLInputElement>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const suggestSeqRef = useRef(0);
  const userRef = useRef<AuthUser | null>(user);
  userRef.current = user;

  const [editSubject, setEditSubject] = useState('');
  const [editBody, setEditBody] = useState('');

  const [tab, setTab] = useState<'auth' | 'ingest'>('auth');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');

  const [newKeyName, setNewKeyName] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [ingestApp, setIngestApp] = useState('Toko Saya');
  const [ingestTitle, setIngestTitle] = useState('Kode OTP baru');
  const [ingestBody, setIngestBody] = useState('Kode verifikasi untuk masuk.');
  const [ingestCode, setIngestCode] = useState('482913');

  useEffect(() => {
    if (modal.type === 'compose') {
      setTo(modal.to);
      setSubject(modal.subject);
      setBody(modal.body);
      setDraftFiles(modal.files ? [...modal.files] : []);
      setDraftLinks(modal.links ? [...modal.links] : []);
      setLinkInput('');
      setIsDragging(false);
      setSuggestions([]);
      setSuggestOpen(false);
      setActiveSuggestIdx(-1);
      setSuppressSuggest(Boolean(modal.to.trim()));
      suggestAbortRef.current?.abort();
    } else if (modal.type === 'edit') {
      setEditSubject(modal.subject);
      setEditBody(modal.body);
    } else if (modal.type === 'account') {
      setTab(modal.tab ?? 'auth');
      setTokenInput(token);
      setApiKeyInput(activeApiKey);
      setPasswordInput('');
    }
  }, [modal, token, activeApiKey]);

  const isOwnSuggestion = (item: PublicUserProfile): boolean => {
    if (!user) return false;
    if (
      item.id !== undefined &&
      user.id !== undefined &&
      String(item.id).trim() !== '' &&
      String(item.id).trim() === String(user.id).trim()
    ) {
      return true;
    }
    if (item.email && user.email && item.email.toLowerCase() === user.email.toLowerCase()) {
      return true;
    }
    return false;
  };

  const isSuggestionSelectable = (item: PublicUserProfile): boolean => {
    const own = isOwnSuggestion(item);
    if (item.is_private && !own) return false;
    return Boolean(item.email && item.email.trim());
  };

  useEffect(() => {
    if (modal.type !== 'compose') {
      suggestAbortRef.current?.abort();
      setSuggestions([]);
      setSuggestOpen(false);
      setActiveSuggestIdx(-1);
      return;
    }
    if (suppressSuggest) {
      return;
    }
    const q = to.trim();
    if (!q || !token) {
      suggestAbortRef.current?.abort();
      setSuggestions([]);
      setSuggestOpen(false);
      setActiveSuggestIdx(-1);
      return;
    }

    const seq = ++suggestSeqRef.current;
    const timerId = window.setTimeout(() => {
      suggestAbortRef.current?.abort();
      const controller = new AbortController();
      suggestAbortRef.current = controller;

      void searchProfiles(token, q, 8, controller.signal)
        .then((list) => {
          if (seq !== suggestSeqRef.current || controller.signal.aborted) return;
          setSuggestions(list);
          setSuggestOpen(list.length > 0);
          const curUser = userRef.current;
          const firstIdx = list.findIndex((item) => {
            const own =
              curUser &&
              ((item.id !== undefined &&
                curUser.id !== undefined &&
                String(item.id).trim() !== '' &&
                String(item.id).trim() === String(curUser.id).trim()) ||
                Boolean(
                  item.email &&
                    curUser.email &&
                    item.email.toLowerCase() === curUser.email.toLowerCase()
                ));
            return !(item.is_private && !own) && Boolean(item.email && item.email.trim());
          });
          setActiveSuggestIdx(firstIdx);
        })
        .catch(() => {
          if (seq !== suggestSeqRef.current || controller.signal.aborted) return;
          setSuggestions([]);
          setSuggestOpen(false);
          setActiveSuggestIdx(-1);
        });
    }, 180);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [modal.type, to, token, suppressSuggest]);

  useEffect(() => {
    if (!suggestOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (target && toWrapRef.current?.contains(target)) return;
      setSuggestOpen(false);
      setActiveSuggestIdx(-1);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [suggestOpen]);

  const selectRecipient = (email: string) => {
    const clean = email.trim();
    if (!clean) return;
    suggestAbortRef.current?.abort();
    setSuppressSuggest(true);
    setTo(clean);
    setSuggestions([]);
    setSuggestOpen(false);
    setActiveSuggestIdx(-1);
    window.requestAnimationFrame(() => {
      subjectInputRef.current?.focus();
    });
  };

  const moveActiveSuggestion = (dir: 1 | -1) => {
    const selectable = suggestions
      .map((item, idx) => (isSuggestionSelectable(item) ? idx : -1))
      .filter((idx) => idx !== -1);
    if (selectable.length === 0) return;
    const pos = selectable.indexOf(activeSuggestIdx);
    const nextPos = pos === -1 ? (dir === 1 ? 0 : selectable.length - 1) : (pos + dir + selectable.length) % selectable.length;
    setActiveSuggestIdx(selectable[nextPos]);
  };

  const previewUrls = useMemo(() => {
    return draftFiles.map((f) =>
      /^image\//.test(f.type) && f.blob ? URL.createObjectURL(f.blob) : ''
    );
  }, [draftFiles]);

  useEffect(() => {
    return () => {
      previewUrls.forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [previewUrls]);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const accepted: DraftAttachmentFile[] = [];
    for (const f of Array.from(list)) {
      if (f.size > MAX_ATTACHMENT_BYTES) {
        onToast(`${f.name} lebih dari 25 MB`);
        continue;
      }
      accepted.push({name: f.name, type: f.type, size: f.size, blob: f});
    }
    if (accepted.length > 0) {
      setDraftFiles((prev) => [...prev, ...accepted]);
    }
  };

  const addLink = (rawValue: string): string | null | 'empty' => {
    if (!rawValue.trim()) return 'empty';
    const normalized = normalizeAttachmentLink(rawValue);
    if (!normalized) {
      onToast('Link tidak valid');
      return null;
    }
    setDraftLinks((prev) => [...prev, normalized]);
    setLinkInput('');
    return normalized;
  };

  const handleComposeSend = async () => {
    if (busy) return;
    const trimmedTo = to.trim();
    const trimmedSubj = subject.trim();
    if (!trimmedTo || !trimmedSubj) {
      onToast('Isi Kepada dan Subjek');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedTo)) {
      onToast('Masukkan email penerima yang valid');
      toInputRef.current?.focus();
      return;
    }
    let finalLinks = [...draftLinks];
    if (linkInput.trim()) {
      const added = addLink(linkInput);
      if (added === null) return;
      if (added !== 'empty') {
        finalLinks = [...finalLinks, added];
      }
    }
    await onSend(trimmedTo, trimmedSubj, body, draftFiles, finalLinks);
  };

  const handleAuthSubmit = () => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !passwordInput) {
      onToast('Isi email dan kata sandi');
      return;
    }
    if (!isZamailEmail(cleanEmail)) {
      onToast('Gunakan email @zamail.web.id (contoh: rizal@zamail.web.id)');
      return;
    }
    if (isRegisterMode) {
      void onRegister(nameInput.trim(), cleanEmail, passwordInput);
    } else {
      void onLogin(cleanEmail, passwordInput);
    }
  };

  const exampleIngestPayload = `POST ${API_BASE_URL}/ingest.php\nHeaders:\n  Content-Type: application/json\n  X-API-Key: ${apiKeyInput.trim() || '<API_KEY>'}\n\n${JSON.stringify(
    {
      cat: 'otp',
      app: ingestApp.trim() || 'Toko Saya',
      title: ingestTitle.trim() || 'Kode OTP baru',
      body: ingestBody,
      code: ingestCode.trim() || '482913',
    },
    null,
    2
  )}`;

  const activeMail = mail.filter((m) => !m.del);
  const finMail = activeMail.filter((m) => m.cat === 'fin');
  const income = finMail.filter((m) => (m.amt ?? 0) > 0).reduce((s, m) => s + (m.amt ?? 0), 0);
  const expense = finMail.filter((m) => (m.amt ?? 0) < 0).reduce((s, m) => s + (m.amt ?? 0), 0);
  const balance = income + expense;
  const unreadCount = activeMail.filter((m) => m.unread).length;

  return (
    <div
      className={`veil ${modal.type !== 'none' ? 'show' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onDragOver={(e) => {
        if (modal.type !== 'compose') return;
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (modal.type !== 'compose') return;
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        if (modal.type !== 'compose') return;
        e.preventDefault();
        setIsDragging(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      <div
        className={`modal ${modal.type === 'compose' && isDragging ? 'drop' : ''}`}
        role="dialog"
        aria-modal="true"
      >
        {modal.type === 'compose' && (
          <>
            <h2>Tulis email</h2>
            <div className="to-wrap" ref={toWrapRef}>
              <input
                ref={toInputRef}
                placeholder="Kepada (contoh: rizal@zamail.web.id)"
                value={to}
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={suggestOpen}
                aria-controls="to-suggest-list"
                aria-activedescendant={
                  suggestOpen && activeSuggestIdx >= 0
                    ? `to-opt-${activeSuggestIdx}`
                    : undefined
                }
                onChange={(e) => {
                  setSuppressSuggest(false);
                  setTo(e.target.value);
                }}
                onFocus={() => {
                  if (!suppressSuggest && suggestions.length > 0 && to.trim()) {
                    setSuggestOpen(true);
                  }
                }}
                onBlur={() => {
                  setSuggestOpen(false);
                  setActiveSuggestIdx(-1);
                }}
                onKeyDown={(e) => {
                  if (suggestOpen && suggestions.length > 0) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      moveActiveSuggestion(1);
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      moveActiveSuggestion(-1);
                      return;
                    }
                    if (e.key === 'Enter' && activeSuggestIdx >= 0) {
                      const target = suggestions[activeSuggestIdx];
                      if (target && isSuggestionSelectable(target) && target.email) {
                        e.preventDefault();
                        selectRecipient(target.email);
                        return;
                      }
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      e.nativeEvent.stopImmediatePropagation();
                      setSuggestOpen(false);
                      setActiveSuggestIdx(-1);
                      return;
                    }
                  }
                }}
                autoFocus
              />

              {suggestOpen && suggestions.length > 0 && (
                <div
                  className="to-pop"
                  id="to-suggest-list"
                  role="listbox"
                  aria-label="Saran akun terdaftar"
                >
                  {suggestions.map((item, idx) => {
                    const own = isOwnSuggestion(item);
                    const restricted = item.is_private && !own;
                    const selectable = isSuggestionSelectable(item);
                    const isActive = selectable && idx === activeSuggestIdx;
                    const displayTitle = restricted ? 'Pengguna Privat' : item.display_name;
                    const avatarUrl = !restricted ? item.avatar_url : undefined;
                    const initial = restricted ? '•' : getAvatarInitial(displayTitle);
                    const handleText = !restricted && item.username ? `@${item.username}` : '';
                    const emailText = !restricted && item.email ? item.email : '';

                    return (
                      <button
                        key={`${item.id ?? item.email ?? item.username ?? idx}-${idx}`}
                        id={`to-opt-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        aria-disabled={!selectable}
                        disabled={!selectable}
                        className={`to-opt ${isActive ? 'active' : ''} ${
                          restricted ? 'priv' : ''
                        }`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          if (selectable && item.email) {
                            selectRecipient(item.email);
                          }
                        }}
                        onMouseEnter={() => {
                          if (selectable) setActiveSuggestIdx(idx);
                        }}
                      >
                        <span
                          className="to-ava ava"
                          aria-hidden="true"
                          style={
                            avatarUrl
                              ? {backgroundImage: `url("${avatarUrl}")`}
                              : undefined
                          }
                        >
                          {avatarUrl ? '' : initial}
                        </span>
                        <span className="to-meta">
                          <b>{displayTitle}</b>
                          {restricted ? (
                            <small>Akun privat · Tidak dapat dipilih</small>
                          ) : (
                            <small>
                              {[handleText, emailText].filter(Boolean).join(' · ')}
                            </small>
                          )}
                        </span>
                        {restricted && <span className="to-badge">Privat</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <input
              ref={subjectInputRef}
              placeholder="Subjek"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <textarea
              rows={5}
              placeholder="Tulis pesan"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />

            <div className="pick">
              {FILE_PICKERS.map((picker) => (
                <button
                  key={picker.label}
                  type="button"
                  onClick={() => {
                    if (!fileInputRef.current) return;
                    fileInputRef.current.accept = picker.accept;
                    fileInputRef.current.click();
                  }}
                >
                  {picker.label}
                </button>
              ))}
            </div>

            <div className="linkrow">
              <input
                inputMode="url"
                placeholder="Tempel link (https://…)"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addLink(linkInput);
                  }
                }}
              />
              <button type="button" onClick={() => addLink(linkInput)}>
                Tambah
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <div className="atts">
              {draftFiles.map((f, i) => {
                const [emoji, label] = fileKind(f);
                const thumb = previewUrls[i];
                return (
                  <div className="att" key={`${f.name}-${i}`}>
                    <span className="ai">{thumb ? <img src={thumb} alt="" /> : emoji}</span>
                    <span>
                      {f.name}
                      <small>
                        {label} · {formatBytes(f.size)}
                      </small>
                    </span>
                    <button
                      type="button"
                      aria-label="Hapus lampiran"
                      onClick={() => setDraftFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}

              {draftLinks.map((u, i) => (
                <div className="att" key={`${u}-${i}`}>
                  <span className="ai">🔗</span>
                  <span>
                    {u}
                    <small>Link</small>
                  </span>
                  <button
                    type="button"
                    aria-label="Hapus link"
                    onClick={() => setDraftLinks((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="acts">
              <button
                type="button"
                className="add"
                disabled={busy}
                onClick={() => void handleComposeSend()}
              >
                {busy ? 'Mengirim…' : 'Kirim'}
              </button>
              <button type="button" onClick={onClose}>
                Batal
              </button>
            </div>
          </>
        )}

        {modal.type === 'edit' && (
          <>
            <h2>Edit pesan</h2>
            <input
              placeholder="Subjek"
              value={editSubject}
              onChange={(e) => setEditSubject(e.target.value)}
              autoFocus
            />
            <textarea
              rows={6}
              placeholder="Isi pesan"
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
            />
            <div className="acts">
              <button
                type="button"
                className="add"
                disabled={busy}
                onClick={() => void onSaveEdit(modal.id, editSubject.trim(), editBody)}
              >
                {busy ? 'Menyimpan…' : 'Simpan'}
              </button>
              <button type="button" onClick={onClose}>
                Batal
              </button>
            </div>
          </>
        )}

        {modal.type === 'move' && (
          <>
            <h2>Pindahkan ke</h2>
            <div className="acts">
              {(Object.keys(CATEGORY_META) as BoardCategory[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => onMove(modal.id, key)}
                >
                  {CATEGORY_META[key].name}
                </button>
              ))}
              <button type="button" onClick={onClose}>
                Batal
              </button>
            </div>
          </>
        )}

        {modal.type === 'aria' && (
          <>
            <h2>Ringkasan Aria</h2>
            <div className="body">
              {`Belum dibaca: ${unreadCount} email\nPemasukan: ${formatRupiah(income)}\nPengeluaran: ${formatRupiah(expense)}\nSaldo: ${formatRupiah(balance)}`}
            </div>
            <div className="acts">
              <button type="button" onClick={onClose}>
                Tutup
              </button>
            </div>
          </>
        )}

        {modal.type === 'account' && (
          <>
            <h2>Akun & API ZAMAIL</h2>
            <div className="acts">
              <button
                type="button"
                className={tab === 'auth' ? 'add' : ''}
                onClick={() => setTab('auth')}
              >
                Autentikasi
              </button>
              <button
                type="button"
                className={tab === 'ingest' ? 'add' : ''}
                onClick={() => setTab('ingest')}
              >
                Kelola & Uji Ingest
              </button>
            </div>

            {authError && (
              <div className="body" style={{color: '#b4233b'}}>
                {authError}
              </div>
            )}

            {tab === 'auth' && (
              <>
                <div className="body">
                  {`Endpoint: ${API_BASE_URL}\nStatus: ${
                    token
                      ? `Terhubung${user?.email ? ` (${user.email})` : ''}`
                      : 'Belum masuk (wajib email @zamail.web.id)'
                  }`}
                </div>

                {!token && (
                  <>
                    {isRegisterMode && (
                      <input
                        placeholder="Nama"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                      />
                    )}
                    <input
                      type="email"
                      placeholder="rizal@zamail.web.id"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                    />
                    <input
                      type="password"
                      placeholder="Kata sandi"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAuthSubmit();
                        }
                      }}
                    />
                    <div className="acts">
                      <button
                        type="button"
                        className="add"
                        disabled={busy}
                        onClick={handleAuthSubmit}
                      >
                        {isRegisterMode ? 'Daftar' : 'Masuk'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRegisterMode((prev) => !prev)}
                      >
                        {isRegisterMode ? 'Sudah punya akun' : 'Buat akun'}
                      </button>
                    </div>
                  </>
                )}

                <input
                  placeholder="Bearer Token (opsional / tempel token)"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                />
                <div className="acts">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onApplyToken(tokenInput.trim())}
                  >
                    Pakai Token
                  </button>
                  {token && (
                    <button type="button" disabled={busy} onClick={onAskLogout}>
                      Keluar
                    </button>
                  )}
                  <button type="button" onClick={onClose}>
                    Tutup
                  </button>
                </div>
              </>
            )}

            {tab === 'ingest' && (
              <>
                <div className="linkrow" style={{marginTop: '10px'}}>
                  <input
                    placeholder="Nama aplikasi eksternal (mis: Toko Saya)"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={busy || !token}
                    onClick={() => {
                      const label = newKeyName.trim();
                      if (!label) {
                        onToast('Isi nama aplikasi terlebih dahulu');
                        return;
                      }
                      void onCreateApiKey(label).then(() => setNewKeyName(''));
                    }}
                  >
                    Buat Key
                  </button>
                </div>

                <div className="acts">
                  <button
                    type="button"
                    disabled={busy || !token}
                    onClick={() => void onRefreshSettings()}
                  >
                    Muat Daftar Key
                  </button>
                </div>

                {apiKeys.length > 0 && (
                  <div className="atts">
                    {apiKeys.map((rec) => {
                      const displayVal = rec.key || rec.prefix || `ID #${rec.id}`;
                      return (
                        <div className="att" key={String(rec.id)}>
                          <span className="ai">{rec.is_active ? '🔑' : '⏸️'}</span>
                          <span>
                            <b>{rec.name}</b>
                            <small>
                              {displayVal} · {rec.is_active ? 'Aktif' : 'Nonaktif'}
                            </small>
                          </span>
                          {rec.key && (
                            <button
                              type="button"
                              title="Gunakan & salin key"
                              aria-label="Salin API key"
                              onClick={() => {
                                setApiKeyInput(rec.key!);
                                onSelectActiveApiKey(rec.key!);
                                onCopy(rec.key!, 'API Key disalin');
                              }}
                            >
                              ⧉
                            </button>
                          )}
                          <button
                            type="button"
                            title={rec.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            aria-label="Toggle status key"
                            disabled={busy || !token}
                            onClick={() => void onToggleApiKey(rec.id, !rec.is_active)}
                          >
                            {rec.is_active ? '●' : '○'}
                          </button>
                          <button
                            type="button"
                            title="Hapus key"
                            aria-label="Hapus key"
                            disabled={busy || !token}
                            onClick={() => void onDeleteApiKey(rec.id)}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <input
                  placeholder="X-API-Key untuk ingest.php"
                  value={apiKeyInput}
                  onChange={(e) => {
                    setApiKeyInput(e.target.value);
                    onSelectActiveApiKey(e.target.value.trim());
                  }}
                />
                <input
                  placeholder="Nama Aplikasi"
                  value={ingestApp}
                  onChange={(e) => setIngestApp(e.target.value)}
                />
                <input
                  placeholder="Judul Notifikasi"
                  value={ingestTitle}
                  onChange={(e) => setIngestTitle(e.target.value)}
                />
                <input
                  placeholder="Kode OTP"
                  value={ingestCode}
                  onChange={(e) => setIngestCode(e.target.value)}
                />
                <textarea
                  rows={2}
                  placeholder="Isi pesan ingest"
                  value={ingestBody}
                  onChange={(e) => setIngestBody(e.target.value)}
                />

                <div className="acts">
                  <button
                    type="button"
                    className="add"
                    disabled={busy}
                    onClick={() =>
                      void onTestIngest(apiKeyInput.trim(), {
                        app: ingestApp.trim() || 'Toko Saya',
                        title: ingestTitle.trim() || 'Kode OTP baru',
                        body: ingestBody,
                        code: ingestCode.trim() || '482913',
                      })
                    }
                  >
                    Uji Ingest (X-API-Key)
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy(exampleIngestPayload, 'Contoh payload ingest disalin')}
                  >
                    Salin Contoh
                  </button>
                  <button type="button" onClick={onClose}>
                    Tutup
                  </button>
                </div>

                <div
                  className="body"
                  style={{
                    background: 'var(--rail)',
                    borderRadius: '18px',
                    padding: '12px',
                    fontSize: '12px',
                    overflowX: 'auto',
                  }}
                >
                  {exampleIngestPayload}
                </div>
              </>
            )}
          </>
        )}
        {modal.type === 'confirmLogout' && (
          <>
            <h2>Keluar dari ZAMAIL?</h2>
            <div className="body">Email dan profil tetap tersimpan di akun dan browser ini.</div>
            <div className="acts">
              <button
                type="button"
                className="add"
                disabled={busy}
                onClick={() => void onLogout()}
              >
                Ya, keluar
              </button>
              <button type="button" onClick={onClose}>
                Batal
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
