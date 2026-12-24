import Archive from "@/components/Archive";
import Seasign from "@/components/seasign/Seasign";
import { catalogue } from "@/lib/catalogue-server";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ archive?: string }>;
}) {
  if ((await searchParams).archive === "1")
    return <Archive initial={await catalogue().catch(() => undefined)} />;
  return <Seasign />;
}
