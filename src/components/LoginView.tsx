import {FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {saveAuthToken, saveAuthUser} from '../data';
import {AuthResponse, isZamailEmail, normalizeZamailEmail} from '../lib/api';

const GOOGLE_ICON_DATA_URI =
  'data:image/png;base64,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';

const OTP_DIGITS: Array<{d: string; delay: string}> = [
  {d: '4', delay: '1.00s'},
  {d: '8', delay: '1.12s'},
  {d: '2', delay: '1.24s'},
  {d: '9', delay: '1.36s'},
  {d: '1', delay: '1.48s'},
  {d: '3', delay: '1.60s'},
];

type AuthMode = 'masuk' | 'daftar';
type HelpKind = 'pw' | 'id' | 'more' | 'google';

interface LoginViewProps {
  initialError?: string;
  onLogin: (email: string, password: string) => Promise<AuthResponse>;
  onRegister: (
    name: string,
    email: string,
    password: string,
    phone?: string
  ) => Promise<AuthResponse>;
  onAuthComplete: (res: AuthResponse, mode: AuthMode) => void;
}

function normalizeDigits(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^62/, '0');
}

function getPasswordStrength(value: string): {score: number; color: string} {
  const score = [
    value.length >= 8,
    /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length;
  const palette = ['#f098a0', '#f098a0', '#f8b777', '#97e5c3', '#2c8a66'];
  return {score, color: palette[score]};
}

export function LoginView({
  initialError = '',
  onLogin,
  onRegister,
  onAuthComplete,
}: LoginViewProps) {
  const [mode, setMode] = useState<AuthMode>(() =>
    window.location.hash === '#buat' ? 'daftar' : 'masuk'
  );
  const [viewHeight, setViewHeight] = useState<number | undefined>(undefined);

  // Login form state
  const [email, setEmail] = useState('');
  const [emailPlaceholder, setEmailPlaceholder] = useState('nama@email.com');
  const [pass, setPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginMsg, setLoginMsg] = useState(initialError);

  // Register form state
  const [name, setName] = useState('');
  const [remail, setRemail] = useState('');
  const [remailPlaceholder, setRemailPlaceholder] = useState('nama@email.com');
  const [phone, setPhone] = useState('');
  const [rpass, setRpass] = useState('');
  const [pass2, setPass2] = useState('');
  const [showRpass, setShowRpass] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [regMsg, setRegMsg] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState<AuthMode | null>(null);
  const [helpDialog, setHelpDialog] = useState<HelpKind | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const loginFormRef = useRef<HTMLFormElement>(null);
  const regFormRef = useRef<HTMLFormElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const remailInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const completeTimerRef = useRef<number | null>(null);

  const isReg = mode === 'daftar';
  const pwStrength = getPasswordStrength(rpass);

  useEffect(() => {
    setLoginMsg(initialError);
  }, [initialError]);

  // Ensure body.leave is cleared when LoginView mounts/unmounts
  useEffect(() => {
    document.body.classList.remove('leave');
    return () => {
      document.body.classList.remove('leave');
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
      if (completeTimerRef.current) window.clearTimeout(completeTimerRef.current);
    };
  }, []);

  // Sync tab mode with URL hash (#login / #buat)
  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#buat') {
        setMode('daftar');
      } else {
        setMode('masuk');
      }
    };
    if (window.location.hash !== '#buat' && window.location.hash !== '#login') {
      window.location.hash = 'login';
    }
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Update document title matching login.html
  useEffect(() => {
    document.title = `${isReg ? 'Daftar' : 'Masuk'} · ZAMAIL`;
  }, [isReg]);

  // Keep inert attribute synchronized on inactive form
  useEffect(() => {
    if (loginFormRef.current) {
      (loginFormRef.current as HTMLFormElement & {inert: boolean}).inert = mode !== 'masuk';
    }
    if (regFormRef.current) {
      (regFormRef.current as HTMLFormElement & {inert: boolean}).inert = mode !== 'daftar';
    }
  }, [mode]);

  // Smooth auto-height transition via ResizeObserver
  const fitHeight = useCallback(() => {
    const activeForm = mode === 'daftar' ? regFormRef.current : loginFormRef.current;
    if (activeForm) {
      setViewHeight(activeForm.offsetHeight);
    }
  }, [mode]);

  useEffect(() => {
    fitHeight();
    const ro = new ResizeObserver(fitHeight);
    if (loginFormRef.current) ro.observe(loginFormRef.current);
    if (regFormRef.current) ro.observe(regFormRef.current);
    return () => ro.disconnect();
  }, [fitHeight]);

  // Pointer parallax (--mx, --my)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      const mx = (e.clientX / window.innerWidth - 0.5) * 24;
      const my = (e.clientY / window.innerHeight - 0.5) * 24;
      root.style.setProperty('--mx', `${mx}px`);
      root.style.setProperty('--my', `${my}px`);
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // Manage native <dialog>
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (helpDialog) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [helpDialog]);

  const fail = (target: AuthMode, message: string) => {
    if (target === 'masuk') {
      setLoginMsg(message);
    } else {
      setRegMsg(message);
    }
    const shell = shellRef.current;
    if (shell) {
      shell.classList.remove('shake');
      shell.style.animation = 'none';
      void shell.offsetWidth;
      shell.style.animation = '';
      shell.classList.add('shake');
    }
  };

  const enter = (res: AuthResponse, target: AuthMode) => {
    if (target === 'masuk') {
      setLoginMsg('');
    } else {
      setRegMsg('');
    }
    setSucceeded(target);
    leaveTimerRef.current = window.setTimeout(() => {
      document.body.classList.add('leave');
    }, 600);
    completeTimerRef.current = window.setTimeout(() => {
      onAuthComplete(res, target);
    }, 1050);
  };

  const handleUseZamailAddress = () => {
    if (isReg) {
      setRemail('');
      setRemailPlaceholder('namaanda (otomatis @zamail.web.id)');
      remailInputRef.current?.focus();
    } else {
      setEmail('');
      setEmailPlaceholder('namaanda (otomatis @zamail.web.id)');
      emailInputRef.current?.focus();
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || succeeded) return;
    const normalizedEmail = normalizeZamailEmail(email);
    if (!normalizedEmail || !pass) {
      fail('masuk', 'Isi email dan kata sandi.');
      return;
    }
    if (!isZamailEmail(normalizedEmail)) {
      fail('masuk', 'Gunakan email @zamail.web.id (contoh: rizal@zamail.web.id).');
      return;
    }
    setSubmitting(true);
    setLoginMsg('');
    try {
      const res = await onLogin(normalizedEmail, pass);
      if (!res || res.ok !== true || !res.token) {
        fail('masuk', 'Respons login tidak valid atau token tidak ditemukan.');
        return;
      }
      saveAuthToken(res.token);
      saveAuthUser(res.user);
      enter(res, 'masuk');
    } catch (err) {
      const message =
        err instanceof Error && err.message ? err.message : 'Email atau kata sandi salah.';
      fail('masuk', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || succeeded) return;
    const trimmedName = name.trim();
    const normalizedEmail = normalizeZamailEmail(remail);
    const cleanedPhone = normalizeDigits(phone);

    if (!trimmedName) {
      fail('daftar', 'Isi nama Anda.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      fail('daftar', 'Format email belum benar.');
      return;
    }
    if (!isZamailEmail(normalizedEmail)) {
      fail('daftar', 'Gunakan email @zamail.web.id (contoh: rizal@zamail.web.id).');
      return;
    }
    if (cleanedPhone.length < 9) {
      fail('daftar', 'Isi nomor HP yang benar.');
      return;
    }
    if (rpass.length < 8) {
      fail('daftar', 'Kata sandi minimal 8 karakter.');
      return;
    }
    if (rpass !== pass2) {
      fail('daftar', 'Ulangan kata sandi tidak sama.');
      return;
    }

    setSubmitting(true);
    setRegMsg('');
    try {
      const res = await onRegister(trimmedName, normalizedEmail, rpass, cleanedPhone);
      enter(res, 'daftar');
    } catch (err) {
      const message =
        err instanceof Error && err.message ? err.message : 'Pendaftaran gagal. Coba lagi.';
      fail('daftar', message);
    } finally {
      setSubmitting(false);
    }
  };

  const dialogContent = (() => {
    switch (helpDialog) {
      case 'pw':
        return {
          title: 'Atur ulang kata sandi',
          body: (
            <p>
              Pemulihan kata sandi akun <b>@zamail.web.id</b> diproses melalui server backend
              ZAMAIL. Hubungi administrator atau gunakan kontak pemulihan resmi bila Anda tidak
              bisa masuk.
            </p>
          ),
        };
      case 'id':
        return {
          title: 'Cari ZAMAIL Anda',
          body: (
            <p>
              Untuk keamanan akun, pencarian alamat <b>@zamail.web.id</b> tidak disimpan di
              browser lokal. Hubungi administrator ZAMAIL bila Anda lupa alamat email Anda.
            </p>
          ),
        };
      case 'more':
        return {
          title: 'Bantuan lain',
          body: (
            <>
              <p>
                <b>Tidak bisa masuk?</b> Periksa ejaan email <b>@zamail.web.id</b> dan Caps Lock.
              </p>
              <p>
                <b>Ganti browser atau HP?</b> Akun Anda tersimpan di server backend ZAMAIL, jadi
                cukup masuk kembali dengan email yang sama.
              </p>
              <p>
                <b>Belum punya akun?</b> Pilih tab Daftar dan gunakan username atau alamat{' '}
                <b>@zamail.web.id</b>.
              </p>
            </>
          ),
        };
      case 'google':
        return {
          title: 'Google belum aktif',
          body: (
            <p>
              Login Google butuh Client ID dari Google Cloud Console dan web yang sudah di-hosting.
            </p>
          ),
        };
      default:
        return null;
    }
  })();

  return (
    <div className="zm-auth" ref={rootRef}>
      {/* 1st div: brand */}
      <div className="brand">
        <svg viewBox="0 0 24 24">
          <defs>
            <linearGradient id="zm-g" x2="1" y2="1">
              <stop stopColor="#c48cff" />
              <stop offset="1" stopColor="#6d1fe8" />
            </linearGradient>
          </defs>
          <path
            fill="#0d0912"
            d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12C7 11 11 7 12 0z"
          />
        </svg>
        ZAMAIL
      </div>

      {/* 2nd-7th divs: floating .bit cards (order matches :nth-of-type in login.html) */}
      <div
        className="bit"
        aria-hidden="true"
        style={
          {
            left: '3%',
            top: '7%',
            '--r': '-5deg',
            '--d': '1',
            animationDelay: '0.1s',
          } as React.CSSProperties
        }
      >
        <b>Toko Saya</b>
        <p>Kode verifikasi masuk</p>
        <div className="code">
          {OTP_DIGITS.map((item, idx) => (
            <span key={idx} style={{animationDelay: item.delay}}>
              {item.d}
            </span>
          ))}
        </div>
      </div>

      <div
        className="bit note"
        aria-hidden="true"
        style={
          {
            right: '4%',
            top: '8%',
            '--r': '7deg',
            '--d': '1.6',
            animationDelay: '0.25s',
            background: 'var(--peach)',
          } as React.CSSProperties
        }
      >
        Balas email klien sebelum jam 5
      </div>

      <div
        className="bit"
        aria-hidden="true"
        style={
          {
            left: '-30px',
            top: '42%',
            '--r': '6deg',
            '--d': '0.7',
            animationDelay: '0.4s',
          } as React.CSSProperties
        }
      >
        <b>Tim Desain</b>
        <p>Revisi halaman beranda sudah siap. Bisa dicek hari ini?</p>
        <span className="tag">Pembaruan</span>
      </div>

      <div
        className="bit"
        aria-hidden="true"
        style={
          {
            right: '-25px',
            top: '40%',
            '--r': '-6deg',
            '--d': '0.8',
            animationDelay: '0.55s',
          } as React.CSSProperties
        }
      >
        <b>✦ Ringkasan Aria</b>
        <p>3 email belum dibaca. Satu di antaranya berisi kode OTP.</p>
      </div>

      <div
        className="bit note"
        aria-hidden="true"
        style={
          {
            left: '7%',
            bottom: '6%',
            '--r': '-4deg',
            '--d': '1.4',
            animationDelay: '0.7s',
            background: 'var(--lav)',
          } as React.CSSProperties
        }
      >
        Jangan bagikan kode OTP!
      </div>

      <div
        className="bit"
        aria-hidden="true"
        style={
          {
            right: '6%',
            bottom: '7%',
            '--r': '4deg',
            '--d': '1.1',
            animationDelay: '0.85s',
          } as React.CSSProperties
        }
      >
        <b>Keuangan</b>
        <p>Pembayaran diterima</p>
        <span className="tag">+ Rp 250.000</span>
      </div>

      {/* Main auth shell */}
      <main className="shell" id="shell" ref={shellRef}>
        <div className={`card ${isReg ? 'reg' : ''}`} id="card">
          <div className="tabs" role="tablist">
            <span className="pill" />
            <button
              type="button"
              id="tm"
              role="tab"
              aria-selected={!isReg}
              onClick={() => {
                window.location.hash = 'login';
              }}
            >
              Masuk
            </button>
            <button
              type="button"
              id="td"
              role="tab"
              aria-selected={isReg}
              onClick={() => {
                window.location.hash = 'buat';
              }}
            >
              Daftar
            </button>
          </div>

          <div
            className="view"
            id="view"
            ref={viewRef}
            style={viewHeight !== undefined ? {height: `${viewHeight}px`} : undefined}
            onScroll={(e) => {
              e.currentTarget.scrollLeft = 0;
            }}
          >
            <div className="track">
              {/* Login form */}
              <form id="masuk" ref={loginFormRef} noValidate onSubmit={handleLoginSubmit}>
                <h1>Masuk ke akun Anda</h1>
                <p className="sub">Email Anda sudah menunggu.</p>

                <label htmlFor="email">Email</label>
                <div className="f">
                  <input
                    ref={emailInputRef}
                    id="email"
                    type="text"
                    placeholder={emailPlaceholder}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <label htmlFor="pass">Kata sandi</label>
                <div className="f">
                  <input
                    id="pass"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Kata sandi"
                    autoComplete="current-password"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                  />
                  <button
                    type="button"
                    className="eye"
                    onClick={() => setShowPass((prev) => !prev)}
                  >
                    {showPass ? 'Tutup' : 'Lihat'}
                  </button>
                </div>

                <button
                  type="submit"
                  className="go"
                  disabled={succeeded === 'masuk'}
                  aria-busy={submitting && !isReg}
                >
                  {succeeded === 'masuk'
                    ? 'Berhasil ✓'
                    : submitting && !isReg
                    ? 'Memproses...'
                    : 'Masuk'}
                </button>

                <p className="msg" role="alert">
                  {loginMsg}
                </p>

                <p className="links">
                  <button type="button" onClick={() => setHelpDialog('pw')}>
                    Lupa kata sandi?
                  </button>
                  <button type="button" onClick={() => setHelpDialog('id')}>
                    Lupa ZAMAIL?
                  </button>
                  <button type="button" onClick={() => setHelpDialog('more')}>
                    Bantuan lain
                  </button>
                </p>

                <div className="or">atau</div>

                <button
                  type="button"
                  className="soc g"
                  onClick={() => setHelpDialog('google')}
                >
                  <span className="ic">
                    <img src={GOOGLE_ICON_DATA_URI} alt="" />
                  </span>{' '}
                  Lanjut dengan Google
                </button>

                <button type="button" className="soc z" onClick={handleUseZamailAddress}>
                  <svg className="ic" aria-hidden="true" viewBox="0 0 24 24">
                    <defs>
                      <linearGradient id="zl1" x2="1" y2="1">
                        <stop stopColor="#c48cff" />
                        <stop offset="1" stopColor="#6d1fe8" />
                      </linearGradient>
                    </defs>
                    <path
                      fill="#0d0912"
                      d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12C7 11 11 7 12 0z"
                    />
                  </svg>{' '}
                  Pakai alamat ZAMAIL
                </button>
              </form>

              {/* Register form */}
              <form id="daftar" ref={regFormRef} noValidate onSubmit={handleRegisterSubmit}>
                <h1>Buat akun baru</h1>
                <p className="sub">Gratis, cukup satu menit.</p>

                <label htmlFor="name">Nama</label>
                <div className="f">
                  <input
                    id="name"
                    type="text"
                    placeholder="Nama Anda"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <label htmlFor="remail">Email</label>
                <div className="f">
                  <input
                    ref={remailInputRef}
                    id="remail"
                    type="text"
                    placeholder={remailPlaceholder}
                    autoComplete="email"
                    value={remail}
                    onChange={(e) => setRemail(e.target.value)}
                  />
                </div>

                <label htmlFor="phone">Nomor HP (untuk pemulihan)</label>
                <div className="f">
                  <input
                    id="phone"
                    type="tel"
                    placeholder="08xxxxxxxxxx"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <label htmlFor="rpass">Kata sandi</label>
                <div className="f">
                  <input
                    id="rpass"
                    type={showRpass ? 'text' : 'password'}
                    placeholder="Minimal 8 karakter"
                    autoComplete="new-password"
                    value={rpass}
                    onChange={(e) => setRpass(e.target.value)}
                  />
                  <button
                    type="button"
                    className="eye"
                    onClick={() => setShowRpass((prev) => !prev)}
                  >
                    {showRpass ? 'Tutup' : 'Lihat'}
                  </button>
                </div>

                <div className="meter">
                  <i
                    id="bar"
                    style={{
                      width: `${pwStrength.score * 25}%`,
                      background: pwStrength.color,
                    }}
                  />
                </div>

                <label htmlFor="pass2">Ulangi kata sandi</label>
                <div className="f">
                  <input
                    id="pass2"
                    type={showPass2 ? 'text' : 'password'}
                    placeholder="Ketik ulang"
                    autoComplete="new-password"
                    value={pass2}
                    onChange={(e) => setPass2(e.target.value)}
                  />
                  <button
                    type="button"
                    className="eye"
                    onClick={() => setShowPass2((prev) => !prev)}
                  >
                    {showPass2 ? 'Tutup' : 'Lihat'}
                  </button>
                </div>

                <button
                  type="submit"
                  className="go"
                  disabled={succeeded === 'daftar'}
                  aria-busy={submitting && isReg}
                >
                  {succeeded === 'daftar'
                    ? 'Berhasil ✓'
                    : submitting && isReg
                    ? 'Memproses...'
                    : 'Daftar'}
                </button>

                <p className="msg" role="alert">
                  {regMsg}
                </p>

                <div className="or">atau</div>

                <button
                  type="button"
                  className="soc g"
                  onClick={() => setHelpDialog('google')}
                >
                  <span className="ic">
                    <img src={GOOGLE_ICON_DATA_URI} alt="" />
                  </span>{' '}
                  Lanjut dengan Google
                </button>

                <button type="button" className="soc z" onClick={handleUseZamailAddress}>
                  <svg className="ic" aria-hidden="true" viewBox="0 0 24 24">
                    <defs>
                      <linearGradient id="zl2" x2="1" y2="1">
                        <stop stopColor="#c48cff" />
                        <stop offset="1" stopColor="#6d1fe8" />
                      </linearGradient>
                    </defs>
                    <path
                      fill="#0d0912"
                      d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12C7 11 11 7 12 0z"
                    />
                  </svg>{' '}
                  Pakai alamat ZAMAIL
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Help & info dialog */}
      <dialog
        id="dlg"
        ref={dialogRef}
        aria-labelledby="dt"
        onClose={() => setHelpDialog(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setHelpDialog(null);
        }}
      >
        <h2 id="dt">{dialogContent?.title}</h2>
        <div id="db">{dialogContent?.body}</div>
        <p id="out" role="status" />
        <button
          type="button"
          className="soc"
          id="close"
          onClick={() => setHelpDialog(null)}
        >
          Tutup
        </button>
      </dialog>
    </div>
  );
}
