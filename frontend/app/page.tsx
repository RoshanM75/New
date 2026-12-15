import Archive from "@/components/Archive";
import { catalogue } from "@/lib/catalogue-server";
export const dynamic = "force-dynamic";
export default async function Page() {
  const data = await catalogue().catch(() => undefined);
  return <Archive initial={data} />;
}
