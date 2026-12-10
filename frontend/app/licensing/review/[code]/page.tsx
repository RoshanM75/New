import ApprovalSheet from "@/components/market/ApprovalSheet";

export const metadata = {
  title: "Buyer approval sheet",
  referrer: "no-referrer" as const,
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return <ApprovalSheet code={(await params).code} />;
}
