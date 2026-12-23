import Link from "next/link";
import { Notice } from "@/components/newspaper/furniture";

export default function NotFound() {
  return <main className="sheet paper" style={{ marginTop: 40 }}><div className="page-inner"><Notice kicker="404" title="This page is not in today's edition"><Link href="/">Back to the front page</Link></Notice></div></main>;
}
