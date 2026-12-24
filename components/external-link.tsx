interface Props {
  href: string;
  children: React.ReactNode;
  className?: string;
}

export function ExternalLink({ href, children, className }: Props) {
  // The catalog only lets https through; this keeps that true for any caller.
  if (!href.startsWith("https://")) {
    return <span className={className}>{children}</span>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
      <span aria-hidden="true">{" ↗"}</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
