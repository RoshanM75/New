import OrderPage from "@/components/market/OrderPage";
export const metadata = {
  title: "Private order",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  return <OrderPage id={(await params).key} />;
}
