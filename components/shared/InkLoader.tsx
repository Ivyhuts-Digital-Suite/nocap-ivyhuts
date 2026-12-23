export function InkLoader({ status = "Printing today's edition" }: { status?: string }) {
  const letters = ["I", "V", "Y", " ", "H", "U", "T", "S"];
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="loader__plate" aria-hidden="true">
        {letters.map((c, i) => c === " " ? <span key={i} style={{ width: ".2em" }} /> : <span key={i} className={i > 3 ? "h" : "v"} style={{ ["--i" as string]: i }}>{c}</span>)}
      </div>
      <div className="loader__rule" /><div className="loader__bar"><i /></div>
      <div className="label">{status}</div>
    </div>
  );
}
