export function PathIcon({d, className}: {d: string; className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function ZamailLogoMark({className}: {className?: string}) {
  return (
    <img
      src="/favicon.svg?v=2"
      alt=""
      aria-hidden="true"
      className={className}
      style={{objectFit: 'contain', display: 'block'}}
    />
  );
}
