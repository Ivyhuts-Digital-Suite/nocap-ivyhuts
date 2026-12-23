import { EditionRoute } from "@/components/reader/EditionRoute";
export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: { searchParams: Promise<{ page?: string; article?: string }> }) {
  return <EditionRoute sp={await searchParams} />;
}
