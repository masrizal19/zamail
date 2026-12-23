import {useEffect, useState} from 'react';
import {CATEGORY_META, formatRupiah} from '../data';
import {API_BASE_URL} from '../lib/api';
import {AuthUser, BoardCategory, MailItem, ModalState} from '../types';

interface ModalsProps {
  modal: ModalState;
  mail: MailItem[];
  token: string;
  user: AuthUser | null;
  apiKey: string;
  authError: string;
  busy: boolean;
  onClose: () => void;
  onSend: (to: string, subject: string, body: string) => void;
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
    } else if (modal.type === 'account') {
      setTab(modal.tab ?? 'auth');
      setTokenInput(token);
      setApiKeyInput(apiKey);
      setPasswordInput('');
    }
  }, [modal, token, apiKey]);

  const activeMail = mail.filter((m) => !m.del);
  const finMail = activeMail.filter((m) => m.cat === 'fin');
  const income = finMail.filter((m) => (m.amt ?? 0) > 0).reduce((s, m) => s + (m.amt ?? 0), 0);
  const expense = finMail.filter((m) => (m.amt ?? 0) < 0).reduce((s, m) => s + (m.amt ?? 0), 0);
  const balance = income + expense;
  const unreadCount = activeMail.filter((m) => m.unread).length;

  return (
    <div
      className={`zm-veil ${modal.type !== 'none' ? 'show' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="zm-modal" role="dialog" aria-modal="true">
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
              rows={7}
              placeholder="Tulis pesan"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="zm-acts">
              <button
                type="button"
                className="zm-add"
                disabled={busy}
                onClick={() => onSend(to.trim(), subject.trim(), body)}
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
            <div className="zm-acts">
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
            <div className="zm-body">
              {`Belum dibaca: ${unreadCount} email\nPemasukan: ${formatRupiah(income)}\nPengeluaran: ${formatRupiah(expense)}\nSaldo: ${formatRupiah(balance)}`}
            </div>
            <div className="zm-acts">
              <button type="button" onClick={onClose}>
                Tutup
              </button>
            </div>
          </>
        )}

        {modal.type === 'account' && (
          <>
            <h2>Akun & API ZAMAIL</h2>
            <div className="zm-acts">
              <button
                type="button"
                className={tab === 'auth' ? 'zm-add' : ''}
                onClick={() => setTab('auth')}
              >
                Autentikasi
              </button>
              <button
                type="button"
                className={tab === 'ingest' ? 'zm-add' : ''}
                onClick={() => setTab('ingest')}
              >
                Kelola & Uji Ingest
              </button>
            </div>

            {authError && (
              <div className="zm-body" style={{color: '#c92a42'}}>
                {authError}
              </div>
            )}

            {tab === 'auth' && (
              <>
                <div className="zm-body">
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
                    <div className="zm-acts">
                      <button
                        type="button"
                        className="zm-add"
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
                <div className="zm-acts">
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
                <div className="zm-acts">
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
                <div className="zm-acts">
                  <button
                    type="button"
                    className="zm-add"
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
