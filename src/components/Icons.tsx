export function PathIcon({d, className}: {d: string; className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function ZamailLogoMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="zm-logo-grad" x2="1" y2="1">
          <stop stopColor="#c48cff" />
          <stop offset="1" stopColor="#6d1fe8" />
        </linearGradient>
      </defs>
      <path
        fill="url(#zm-logo-grad)"
        d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12C7 11 11 7 12 0z"
      />
    </svg>
  );
}
