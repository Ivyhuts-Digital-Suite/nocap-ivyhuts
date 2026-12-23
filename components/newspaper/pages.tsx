"use client";
import type { Article, Edition, EditionPage } from "@/lib/types";
import { Wordmark } from "@/components/shared/Wordmark";
import { StoryImage } from "@/components/shared/PressImage";
import { BriefItem, Colophon, Folio, LabelBar, Notice, RunningHead, SectionHead, Story, pillarLabel } from "./furniture";
import { Masthead } from "./Masthead";
import { useReader } from "@/components/reader/context";
import { pad2, shortDate } from "@/lib/utils/dates";
import { weeklyTheme } from "@/lib/edition/rhythm";

const pick = (e: Edition, ids: string[]): Article[] => ids.map((i) => e.articles[i]).filter(Boolean);

function Timeline({ items }: { items: Article[] }) {
  return (
    <div className="boxed boxed--soft">
      <LabelBar label="Developing" flag meta="Latest first" />
      <ul className="timeline">{items.map((a) => <li key={a.id}><time>{shortDate(a.publishedAt).replace(/ 20\d\d$/, "")}</time><span>{a.title}</span></li>)}</ul>
    </div>
  );
}

function InsideIndex({ edition }: { edition: Edition }) {
  const { goToPage, inert } = useReader();
  return (
    <div>
      <LabelBar label="Inside" meta="Today's edition" />
      <ul className="index-list">
        {edition.pages.slice(1).map((p) => (
          <li key={p.id}><button onClick={() => goToPage(p.number)} tabIndex={inert ? -1 : 0}>{p.title}</button><span className="dots" /><span className="pg">{pad2(p.number)}</span></li>
        ))}
      </ul>
    </div>
  );
}

export function FrontPage({ page, edition }: { page: EditionPage; edition: Edition }) {
  const all = pick(edition, page.articleIds);
  const lead = all[0];
  if (!lead) return <div className="page-inner"><Masthead edition={edition} /><Notice kicker="Nothing to print" title="No stories qualified today">An honest edition: nothing met the bar, so nothing was padded.</Notice><Colophon /></div>;
  const data = all.find((a) => a.kind === "data" && a !== lead);
  const rest = all.filter((a) => a !== lead && a !== data);
  const nonBrief = rest.filter((a) => a.kind !== "brief");
  const sec = nonBrief.slice(0, 7);
  const inBrief = [...rest.filter((a) => a.kind === "brief"), ...nonBrief.slice(7)];
  const v = edition.variant;
  const side = (
    <div className="stack">
      {sec[0] && <Story a={sec[0]} size="m" image dek excerpt={1} />}
      {v === 0 && sec[1] ? <Timeline items={sec.slice(1, 5)} /> : sec[1] ? <Story a={sec[1]} size="m" dek excerpt={1} /> : null}
    </div>
  );
  return (
    <div className="page-inner">
      <Masthead edition={edition} />
      <div className="g12" style={{ marginTop: 24 }}>
        {v === 0 && (<>
          <div className="c8"><Story a={lead} size="lead" image wideImage dek excerpt={3} dropcap cols={2} /></div>
          <div className="c4 vrule">{side}</div>
        </>)}
        {v === 1 && (<>
          <div className="c12"><h2 className="hl hl--lead"><LeadLink a={lead} /></h2></div>
          <div className="c8"><StoryImage a={lead} wide /><p className="dek">{lead.dek}</p><div className="excerpt cols-3 dropcap" style={{ marginTop: 12 }}>{lead.blocks.filter((b) => b.t === "p").map((b, i) => <p key={i}>{(b as { text: string }).text}</p>)}</div></div>
          <div className="c4 vrule">{side}</div>
        </>)}
        {v === 2 && (<>
          {inBrief.length > 0 && <div className="c3 brief-col"><LabelBar label="In Brief" /><ul className="brief-list">{inBrief.slice(0, 4).map((a) => <BriefItem key={a.id} a={a} />)}</ul></div>}
          <div className={inBrief.length > 0 ? "c6 vrule" : "c9"}><Story a={lead} size="xl" image dek excerpt={2} dropcap /></div>
          <div className="c3 vrule">{side}</div>
        </>)}
        {sec.slice(v === 0 ? 2 : 1, v === 0 ? 5 : 4).map((a, i) => <div key={a.id} className={`c4${i ? " vrule" : ""}`}><Story a={a} size="l" image={i === 0} dek excerpt={1} /></div>)}
        <div className="c12"><div className="rule--double" /></div>
        {inBrief.length > 0 && <div className="c12"><LabelBar label="In Brief" meta={`${inBrief.length} items`} />
          <div className="g12">{[0, 1, 2, 3].map((col) => (
            <ul key={col} className={`brief-list c3${col ? " vrule" : ""}`}>{inBrief.filter((_, i) => i % 4 === col).map((a) => <BriefItem key={a.id} a={a} />)}</ul>
          ))}</div></div>}
        <div className="c6">{data ? <><LabelBar label="The Numbers" meta="Data story" /><Story a={data} size="l" dek excerpt={2} /></> : <Notice kicker="The Numbers" title="No data story today">Only published when the evidence supports one.</Notice>}</div>
        <div className="c6 vrule"><InsideIndex edition={edition} /></div>
      </div>
      <Colophon />
      <Folio page={page} edition={edition} />
    </div>
  );
}
function LeadLink({ a }: { a: Article }) { const { openArticle, inert } = useReader(); return <button className="story-link" onClick={() => openArticle(a.id)} tabIndex={inert ? -1 : 0}>{a.title}</button>; }

export function BriefPage({ page, edition }: { page: EditionPage; edition: Edition }) {
  const arts = pick(edition, page.articleIds); const first = arts[0];
  return (
    <div className="page-inner"><RunningHead page={page} edition={edition} /><SectionHead page={page} />
      {first ? (
        <div className="g12">
          <div className="c8"><LabelBar label="Recommended first post" flag meta="Draft · requires human review" />
            <Story a={first} size="xl" dek excerpt={3} />
            <div className="boxed boxed--soft" style={{ marginTop: 20 }}><div className="kicker">Suggested theme (SOP 10.3)</div><p>{weeklyTheme(edition.date)}. A guide, not a quota: publish only what is verified and approved.</p></div>
            <div className="boxed boxed--soft" style={{ marginTop: 12 }}><div className="kicker">Why this story</div><p>Highest score on relevance, recency and sourcing in today's run. A human must verify before anything is drafted.</p></div></div>
          <div className="c4 vrule"><LabelBar label="Also today" /><ul className="brief-list">{arts.slice(1, 8).map((a) => <BriefItem key={a.id} a={a} />)}</ul></div>
        </div>
      ) : <Notice kicker="The Brief" title="Nothing to brief today">No story passed the threshold.</Notice>}
      <Folio page={page} edition={edition} />
    </div>
  );
}

export function SectionPage({ page, edition }: { page: EditionPage; edition: Edition }) {
  const arts = pick(edition, page.articleIds); const [lead, ...rest] = arts;
  const cards = rest.filter((a) => a.kind !== "brief"); const briefs = rest.filter((a) => a.kind === "brief");
  return (
    <div className="page-inner"><RunningHead page={page} edition={edition} /><SectionHead page={page} />
      {!lead ? <Notice kicker={page.title} title="Nothing today">No qualifying story in this section. We do not pad.</Notice> : (
        <div className="g12">
          <div className="c8"><Story a={lead} size="xl" image wideImage dek excerpt={2} dropcap cols={2} /></div>
          <div className="c4 vrule"><LabelBar label="In Brief" />{briefs.length ? <ul className="brief-list">{briefs.map((a) => <BriefItem key={a.id} a={a} />)}</ul> : <p className="muted">No briefs in this section today.</p>}</div>
          {cards.map((a, i) => <div key={a.id} className={`c4${i % 3 ? " vrule" : ""}`}><Story a={a} size="m" image dek excerpt={1} /></div>)}
        </div>
      )}
      <Folio page={page} edition={edition} />
    </div>
  );
}

export function DeskPage({ page, edition }: { page: EditionPage; edition: Edition }) {
  const arts = pick(edition, page.articleIds);
  return (
    <div className="page-inner"><RunningHead page={page} edition={edition} /><SectionHead page={page} />
      {arts.length ? <div className="g12">{arts.map((a) => <div key={a.id} className="c6"><Story a={a} size="l" dek excerpt /></div>)}</div>
        : <Notice kicker="IvyHuts Desk" title="No company updates today">Company news appears here only when a team member enters and dates it. Listing counts, prices and partnerships are never invented.</Notice>}
      <Folio page={page} edition={edition} />
    </div>
  );
}

export function BackPage({ page, edition }: { page: EditionPage; edition: Edition }) {
  const sources = [...new Set(Object.values(edition.articles).map((a) => a.source))];
  return (
    <div className="page-inner"><RunningHead page={page} edition={edition} /><SectionHead page={page} />
      <div className="g12">
        <div className="c4"><LabelBar label="Sources" /><ul className="brief-list">{sources.map((s) => <li key={s}>{s}</li>)}</ul></div>
        <div className="c4 vrule"><LabelBar label="Not used" meta="With reasons" />{edition.rejected.length ? <ul className="brief-list">{edition.rejected.map((r, i) => <li key={i}><strong>{r.title}</strong><p>{r.reason}</p></li>)}</ul> : <p className="muted">No stories rejected in this run.</p>}</div>
        <div className="c4 vrule"><LabelBar label="Coverage" meta="Stories per pillar" /><ul className="brief-list">{edition.coverage.map((c) => <li key={c.pillar}>{pillarLabel(c.pillar)}: <b className="num">{c.count}</b></li>)}</ul></div>
        <div className="c12"><LabelBar label="Limitations" /><p className="excerpt">{edition.demo ? "This is a demo edition with fictional stories. No fact has been verified and no approval is possible." : "Summaries are our own. Guardian content is attributed and linked, and its text and images are kept for no longer than the licence allows."} A human verifies and approves every post; nothing is published to LinkedIn by this app.</p></div>
      </div>
      <Colophon />
      <Folio page={page} edition={edition} />
    </div>
  );
}

export function PageView({ page, edition }: { page: EditionPage; edition: Edition }) {
  switch (page.kind) {
    case "front": return <FrontPage page={page} edition={edition} />;
    case "brief": return <BriefPage page={page} edition={edition} />;
    case "company": return <DeskPage page={page} edition={edition} />;
    case "back": return <BackPage page={page} edition={edition} />;
    default: return <SectionPage page={page} edition={edition} />;
  }
}
export { Wordmark };
