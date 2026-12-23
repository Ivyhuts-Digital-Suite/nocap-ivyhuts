import Link from "next/link";
import { Notice } from "@/components/newspaper/furniture";

export function LoadError({ message }: { message: string }) {
  return (
    <main className="sheet paper" style={{ marginTop: 40 }}>
      <div className="page-inner">
        <Notice kicker="Press stopped" title="Today's edition could not be printed">
          {message} Nothing has been replaced with demo stories. <Link href="/">Try again</Link> or open <Link href="/settings">Settings</Link>.
        </Notice>
      </div>
    </main>
  );
}
