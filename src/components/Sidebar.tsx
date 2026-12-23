import {ICON_PATHS, isInView, VIEWS} from '../data';
import {AuthUser, MailItem, ViewKey} from '../types';
import {PathIcon, ZamailLogoMark} from './Icons';

interface SidebarProps {
  mail: MailItem[];
  view: ViewKey;
  user: AuthUser | null;
  hasToken: boolean;
  onSelectView: (view: ViewKey) => void;
  onSimulateOtp: () => void;
  onOpenAria: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
  onCloseDrawer: () => void;
}

export function Sidebar({
  mail,
  view,
  user,
  hasToken,
  onSelectView,
  onSimulateOtp,
  onOpenAria,
  onOpenAccount,
  onLogout,
  onCloseDrawer,
}: SidebarProps) {
  const accountLabel =
    user?.display_name || user?.name || user?.email || (hasToken ? 'Akun aktif' : 'Akun saya');
  const accountInitial = (accountLabel[0] || 'Z').toUpperCase();

  const handleAction = (fn: () => void) => {
    fn();
    window.setTimeout(onCloseDrawer, 150);
  };

  return (
    <aside>
      <div className="logo">
        <ZamailLogoMark />
        ZAMAIL
      </div>

      <div id="nav" style={{display: 'contents'}}>
        {VIEWS.map(({key, label}) => {
          const unreadCount = mail.filter((m) => isInView(m, key) && m.unread).length;
          const [path, color] = ICON_PATHS[key];
          return (
            <button
              key={key}
              type="button"
              className={`nav ${key === view ? 'on' : ''}`}
              title={label}
              aria-label={label}
              onClick={() => handleAction(() => onSelectView(key))}
            >
              <i style={{color}}>
                <PathIcon d={path} />
              </i>
              <em>{label}</em>
              <span>{unreadCount || ''}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="nav"
        id="sim"
        title="Simulasi OTP"
        aria-label="Simulasi OTP"
        onClick={() => handleAction(onSimulateOtp)}
      >
        <i>＋</i>
        <em>Simulasi OTP</em>
      </button>

      <button
        type="button"
        className="aria"
        id="aria"
        title="Aria - Asisten ringkasan email"
        aria-label="Ringkasan Aria"
        onClick={() => handleAction(onOpenAria)}
      >
        <i>✦</i>
        <div>
          Aria
          <small>Asisten ringkasan email</small>
        </div>
      </button>

      <div
        className="me"
        role="button"
        tabIndex={0}
        aria-label="Akun saya dan pengaturan API"
        title="Akun saya"
        onClick={() => handleAction(onOpenAccount)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleAction(onOpenAccount);
          }
        }}
      >
        <i>{accountInitial}</i>
        <span>{accountLabel}</span>
      </div>

      {hasToken && (
        <button
          type="button"
          className="nav"
          id="logout-nav"
          title="Keluar Akun"
          aria-label="Keluar Akun"
          onClick={() => handleAction(onLogout)}
        >
          <i>
            <PathIcon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </i>
          <em>Keluar Akun</em>
        </button>
      )}
    </aside>
  );
}
