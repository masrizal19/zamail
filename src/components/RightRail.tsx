import {AuthUser, MailItem} from '../types';

interface RightRailProps {
  mail: MailItem[];
  apps: string[];
  selectedApp: string;
  user: AuthUser | null;
  hasToken: boolean;
  onSelectApp: (app: string) => void;
  onOpenAria: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
}

const CHART_CATEGORIES: Array<{cat: MailItem['cat']; colorVar: string}> = [
  {cat: 'otp', colorVar: 'pink'},
  {cat: 'upd', colorVar: 'lav'},
  {cat: 'fin', colorVar: 'mint'},
  {cat: 'sent', colorVar: 'peach'},
];

export function RightRail({
  mail,
  apps,
  selectedApp,
  user,
  hasToken,
  onSelectApp,
  onOpenAria,
  onOpenAccount,
  onLogout,
}: RightRailProps) {
  const live = mail.filter((m) => !m.del);
  const unreadTotal = live.filter((m) => m.unread).length;
  const accountLabel =
    user?.display_name || user?.name || user?.email || (hasToken ? 'Akun aktif' : 'Akun saya');
  const accountInitial = (accountLabel[0] || 'Z').toUpperCase();

  const days = Array.from({length: 7}, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return d;
  });

  const sets = days.map((d) =>
    live.filter((m) => new Date(m.t).toDateString() === d.toDateString())
  );
  const max = Math.max(1, ...sets.map((x) => x.length));
  const total7Days = sets.reduce((sum, x) => sum + x.length, 0);
  const chartKey = JSON.stringify(sets.map((x) => x.map((m) => m.cat)));

  return (
    <section id="side">
      <div
        className="who"
        role="button"
        tabIndex={0}
        aria-label="Akun saya dan pengaturan API"
        onClick={onOpenAccount}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenAccount();
          }
        }}
      >
        <div className="face">{accountInitial}</div>
        {accountLabel}
      </div>

      <button type="button" className="row" id="aria2" onClick={onOpenAria}>
        ✦ <b id="unreadN">{unreadTotal}</b> belum dibaca
        <span>Ringkasan ›</span>
      </button>

      <div className="box">
        <small>Aktivitas 7 hari</small>
        <b id="total">{total7Days} pesan</b>
        <div id="chart" data-k={chartKey}>
          {days.map((d, i) => {
            const dayItems = sets[i];
            const heightPct = (dayItems.length / max) * 85;
            return (
              <div className="day" key={d.toDateString()}>
                <div className="stack" style={{height: `${heightPct}%`}}>
                  {CHART_CATEGORIES.map(({cat, colorVar}) => {
                    const count = dayItems.filter((m) => m.cat === cat).length;
                    return (
                      <div
                        key={cat}
                        style={{
                          flex: count,
                          background: `var(--${colorVar})`,
                        }}
                      />
                    );
                  })}
                </div>
                <small>{d.toLocaleDateString('id-ID', {weekday: 'short'})}</small>
              </div>
            );
          })}
        </div>
      </div>

      <small>Aplikasi saya</small>
      <div id="apps">
        {apps.map((appName) => {
          const count = live.filter((m) => m.app === appName && m.cat !== 'sent').length;
          return (
            <button
              key={appName}
              type="button"
              className={selectedApp === appName ? 'on' : ''}
              onClick={() => onSelectApp(appName)}
            >
              {appName}
              <small>{count} pesan</small>
            </button>
          );
        })}
      </div>

      {hasToken && (
        <button
          type="button"
          className="row"
          id="logout-rail"
          style={{marginTop: 'auto'}}
          onClick={onLogout}
        >
          Keluar Akun
          <span>↗</span>
        </button>
      )}
    </section>
  );
}
