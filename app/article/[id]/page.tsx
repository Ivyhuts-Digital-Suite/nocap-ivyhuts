import { redirect } from "next/navigation";

export default async function ArticleRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/?page=1&article=${encodeURIComponent(id)}`);
}
