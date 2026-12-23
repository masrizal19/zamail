import {ICON_PATHS, isInView, VIEWS} from '../data';
import {AuthUser, MailItem, ViewKey} from '../types';
import {PathIcon, ZamailLogoMark} from './Icons';

interface SidebarProps {
  mail: MailItem[];
  view: ViewKey;
  selectedApp: string;
  query: string;
  user: AuthUser | null;
  hasToken: boolean;
  onQueryChange: (value: string) => void;
  onSelectView: (view: ViewKey) => void;
  onSelectApp: (app: string) => void;
  onSimulateOtp: () => void;
  onOpenAria: () => void;
  onOpenAccount: () => void;
  onCloseDrawer: () => void;
}

export function Sidebar({
  mail,
  view,
  selectedApp,
  query,
  user,
  hasToken,
  onQueryChange,
  onSelectView,
  onSelectApp,
  onSimulateOtp,
  onOpenAria,
  onOpenAccount,
  onCloseDrawer,
}: SidebarProps) {
  const apps = Array.from(new Set(mail.filter((m) => m.cat !== 'sent').map((m) => m.app)));
  const accountLabel = user?.name || user?.email || (hasToken ? 'Akun aktif' : 'Akun saya');
  const accountInitial = (accountLabel[0] || 'Z').toUpperCase();

  const handleAction = (fn: () => void) => {
    fn();
    window.setTimeout(onCloseDrawer, 150);
  };

  return (
    <aside className="zm-aside">
      <div className="zm-logo">
        <ZamailLogoMark />
        ZAMAIL
      </div>

      <input
        className="zm-search"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="⌕ Cari email"
        aria-label="Cari email"
      />

      {VIEWS.map(({key, label}) => {
        const unreadCount = mail.filter((m) => isInView(m, key) && m.unread).length;
        const [path, color] = ICON_PATHS[key];
        return (
          <button
            key={key}
            type="button"
            className={`zm-nav ${key === view ? 'on' : ''}`}
            onClick={() => handleAction(() => onSelectView(key))}
          >
            <i style={{color}}>
              <PathIcon d={path} />
            </i>
            {label}
            <span>{unreadCount || ''}</span>
          </button>
        );
      })}

      <button
        type="button"
        className="zm-nav zm-sim"
        onClick={() => handleAction(onSimulateOtp)}
      >
        <i>＋</i>
        Simulasi OTP
      </button>

      <div className="zm-recent">
        Aplikasi saya
        <div>
          {apps.map((appName) => (
            <button
              key={appName}
              type="button"
              onClick={() => handleAction(() => onSelectApp(appName))}
            >
              {selectedApp === appName ? '● ' : ''}
              {appName}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="zm-aria"
        onClick={() => handleAction(onOpenAria)}
      >
        <i>✦</i>
        <div>
          Aria
          <small>Asisten ringkasan email</small>
        </div>
      </button>

      <div
        className="zm-me cursor-pointer"
        role="button"
        tabIndex={0}
        aria-label="Akun saya dan pengaturan API"
        onClick={() => handleAction(onOpenAccount)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleAction(onOpenAccount);
          }
        }}
      >
        <i>{accountInitial}</i>
        <span className="truncate">{accountLabel}</span>
      </div>
    </aside>
  );
}
