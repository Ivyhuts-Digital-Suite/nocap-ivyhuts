"use client";
import { useEffect, useState } from "react";
import type { Edition } from "@/lib/types";
import { Wordmark } from "@/components/shared/Wordmark";
import { roman, usLongDate } from "@/lib/utils/dates";

function Clock({ tz }: { tz: string }) {
  const [t, setT] = useState("");
  useEffect(() => {
    const tick = () => setT(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()));
    tick(); const id = setInterval(tick, 20000); return () => clearInterval(id);
  }, [tz]);
  return <span className="big num" suppressHydrationWarning>{t || "--:--"}</span>;
}

export function Masthead({ edition }: { edition: Edition }) {
  return (
    <div className="masthead">
      <div className="masthead__top">
        <div className="ear"><b>Edition</b><span className="big num">{edition.date.slice(5).replace("-", "/")}</span>{edition.demo ? "Demo edition · fictional" : "Verified before printing"}</div>
        <h1 style={{ margin: 0 }} tabIndex={-1} data-page-heading aria-label="IVY HUTS Daily Edition"><Wordmark size="nameplate" /></h1>
        <div className="ear ear--right"><b>{edition.timezone.split("/")[1]?.replace("_", " ")}</b><Clock tz={edition.timezone} />Vol. {roman(edition.volume)} · No. {edition.number}</div>
      </div>
      <div className="masthead__descriptor">Housing to Hiring{edition.demo && <span className="demo-flag">DEMO</span>}</div>
      <div className="strip"><span>{usLongDate(edition.date)}</span><span>For the IvyHuts team · Not for publication</span><span className="num">Vol. {roman(edition.volume)} · No. {edition.number}</span></div>
    </div>
  );
}
