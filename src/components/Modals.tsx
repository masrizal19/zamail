import {useEffect, useMemo, useRef, useState} from 'react';
import {CATEGORY_META, formatRupiah} from '../data';
import {API_BASE_URL} from '../lib/api';
import {
  fileKind,
  formatBytes,
  MAX_ATTACHMENT_BYTES,
  normalizeAttachmentLink,
  putFile,
} from '../lib/attachments';
import {
  AttachmentFileMeta,
  AuthUser,
  BoardCategory,
  DraftAttachmentFile,
  MailItem,
  ModalState,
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
  apiKey: string;
  authError: string;
  busy: boolean;
  onClose: () => void;
  onToast: (message: string) => void;
  onSend: (
    to: string,
    subject: string,
    body: string,
    files: AttachmentFileMeta[],
    links: string[],
    savedLocally: boolean
  ) => Promise<void>;
  onMove: (id: number, target: BoardCategory) => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  onApplyToken: (token: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onRefreshSettings: () => Promise<void>;
  onSaveApiKey: (apiKey: string, regenerate?: boolean) => Promise<void>;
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
  apiKey,
  authError,
  busy,
  onClose,
  onToast,
  onSend,
  onMove,
  onLogin,
  onRegister,
  onApplyToken,
  onLogout,
  onRefreshSettings,
  onSaveApiKey,
  onTestIngest,
}: ModalsProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [draftFiles, setDraftFiles] = useState<DraftAttachmentFile[]>([]);
  const [draftLinks, setDraftLinks] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [savingFiles, setSavingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'auth' | 'ingest'>('auth');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [ingestApp, setIngestApp] = useState('Web Baru');
  const [ingestTitle, setIngestTitle] = useState('Kode OTP baru');
  const [ingestBody, setIngestBody] = useState('Kode verifikasi untuk web Anda.');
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
    } else if (modal.type === 'account') {
      setTab(modal.tab ?? 'auth');
      setTokenInput(token);
      setApiKeyInput(apiKey);
      setPasswordInput('');
    }
  }, [modal, token, apiKey]);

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
    if (savingFiles || busy) return;
    const trimmedTo = to.trim();
    const trimmedSubj = subject.trim();
    if (!trimmedTo || !trimmedSubj) {
      onToast('Isi Kepada dan Subjek');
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

    setSavingFiles(true);
    let savedLocally = true;
    const metas: AttachmentFileMeta[] = [];
    try {
      for (const f of draftFiles) {
        const k = f.k || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        if (f.blob) {
          const ok = await putFile(k, f.blob);
          if (!ok) savedLocally = false;
        }
        metas.push({k, name: f.name, type: f.type, size: f.size});
      }
      await onSend(trimmedTo, trimmedSubj, body, metas, finalLinks, savedLocally);
    } finally {
      setSavingFiles(false);
    }
  };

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
            <input
              placeholder="Kepada"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              autoFocus
            />
            <input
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
                disabled={busy || savingFiles}
                onClick={() => void handleComposeSend()}
              >
                Kirim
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
                      : 'Belum masuk'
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
                      placeholder="Email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                    />
                    <input
                      type="password"
                      placeholder="Kata sandi"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                    />
                    <div className="acts">
                      <button
                        type="button"
                        className="add"
                        disabled={busy}
                        onClick={() => {
                          if (isRegisterMode) {
                            void onRegister(nameInput.trim(), emailInput.trim(), passwordInput);
                          } else {
                            void onLogin(emailInput.trim(), passwordInput);
                          }
                        }}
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
                    <button type="button" disabled={busy} onClick={() => void onLogout()}>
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
                <input
                  placeholder="X-API-Key untuk ingest.php"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                />
                <div className="acts">
                  <button
                    type="button"
                    disabled={busy || !token}
                    onClick={() => void onRefreshSettings()}
                  >
                    Muat API Key
                  </button>
                  <button
                    type="button"
                    disabled={busy || !token}
                    onClick={() => void onSaveApiKey(apiKeyInput.trim(), false)}
                  >
                    Simpan Settings
                  </button>
                  <button
                    type="button"
                    disabled={busy || !token}
                    onClick={() => void onSaveApiKey(apiKeyInput.trim(), true)}
                  >
                    Regenerasi Key
                  </button>
                </div>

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
                  rows={3}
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
                        app: ingestApp.trim() || 'Web Baru',
                        title: ingestTitle.trim() || 'Kode OTP baru',
                        body: ingestBody,
                        code: ingestCode.trim() || '482913',
                      })
                    }
                  >
                    Uji Ingest (X-API-Key)
                  </button>
                  <button type="button" onClick={onClose}>
                    Tutup
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
