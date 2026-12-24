import StudioEntry from "@/components/StudioEntry";
import Seasign from "@/components/seasign/Seasign";
export const metadata = { title: "Textile studio" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return Object.keys(await searchParams).length ? (
    <StudioEntry />
  ) : (
    <Seasign start="studio" />
  );
}
