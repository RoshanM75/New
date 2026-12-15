import Licensing from "@/components/market/Licensing";
import { catalogue } from "@/lib/catalogue-server";
export const metadata = {
  title: "Original batik designs for licence",
  description:
    "Browse artist-approved designs, compare permissions and prices in RM and request a quote for your collection.",
};
export const dynamic = "force-dynamic";
export default async function Page() {
  return <Licensing initial={await catalogue().catch(() => undefined)} />;
}
