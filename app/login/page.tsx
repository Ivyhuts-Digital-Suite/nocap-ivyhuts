import { LoginForm } from "@/components/auth/LoginForm";
import { safeNext } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { loginRequired } from "@/lib/auth/open";

export const dynamic = "force-dynamic";
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (!loginRequired()) redirect(safeNext(next));
  return <LoginForm next={safeNext(next)} />;
}
