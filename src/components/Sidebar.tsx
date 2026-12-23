import {getAvatarInitial, ICON_PATHS, isInView, VIEWS} from '../data';
import {MailItem, ProfileSettings, ViewKey} from '../types';
import {PathIcon, ZamailLogoMark} from './Icons';

interface SidebarProps {
  mail: MailItem[];
  view: ViewKey;
  profile: ProfileSettings;
  profileMenuOpen: boolean;
  onSelectView: (view: ViewKey) => void;
  onSimulateOtp: () => void;
  onOpenAria: () => void;
  onOpenProfileMenu: (anchor: HTMLElement) => void;
  onCloseDrawer: () => void;
}

export function Sidebar({
  mail,
  view,
  profile,
  profileMenuOpen,
  onSelectView,
  onSimulateOtp,
  onOpenAria,
  onOpenProfileMenu,
  onCloseDrawer,
}: SidebarProps) {
  const accountLabel = profile.nama || 'Akun saya';
  const accountInitial = getAvatarInitial(accountLabel);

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

      <button
        type="button"
        className="me"
        aria-haspopup="menu"
        aria-expanded={profileMenuOpen}
        aria-label="Menu profil"
        title={accountLabel}
        onClick={(e) => {
          const el = e.currentTarget;
          onOpenProfileMenu(el);
        }}
      >
        <i
          className="ava"
          style={profile.foto ? {backgroundImage: `url("${profile.foto}")`} : undefined}
        >
          {profile.foto ? '' : accountInitial}
        </i>
        <span>{accountLabel}</span>
      </button>
    </aside>
  );
}
