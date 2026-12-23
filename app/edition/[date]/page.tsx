import { notFound } from "next/navigation";
import { EditionRoute } from "@/components/reader/EditionRoute";
export const dynamic = "force-dynamic";
export default async function EditionByDate({ params, searchParams }: { params: Promise<{ date: string }>; searchParams: Promise<{ page?: string; article?: string }> }) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  return <EditionRoute date={date} sp={await searchParams} />;
}
