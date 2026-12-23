"use client";
import { Notice } from "@/components/newspaper/furniture";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return <main className="sheet paper" style={{ marginTop: 40 }}><div className="page-inner"><Notice kicker="Press stopped" title="Something went wrong printing this page">{error.message ? "The press reported an error. Nothing was replaced with demo content." : ""}<br /><button className="linkish" onClick={reset}>Try again</button></Notice></div></main>;
}
