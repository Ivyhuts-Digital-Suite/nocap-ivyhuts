import Link from "next/link";

export function Wordmark({ size = "small", href }: { size?: "nameplate" | "small" | "run"; href?: string }) {
  const inner = (<><span className="ivy">IVY</span><span className="huts">HUTS</span></>);
  const cls = `wordmark wordmark--${size}`;
  return href ? <Link href={href} className={cls} aria-label="IVY HUTS, today's edition">{inner}</Link> : <span className={cls}>{inner}</span>;
}
