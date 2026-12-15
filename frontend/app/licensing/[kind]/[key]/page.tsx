import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalogue, siteOrigin } from "@/lib/catalogue-server";
import { publicRecord } from "@/lib/market";
import Showcase from "@/components/market/Showcase";

type Props = { params: Promise<{ kind: string; key: string }> };
export const dynamic = "force-dynamic";
async function record(props: Props) {
  const { kind, key } = await props.params;
  const c = await catalogue();
  const item = publicRecord(c, kind, key);
  if (!item) notFound();
  return { item, c };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { item } = await record(props);
  const title =
    item.title +
    (item.kind === "artists" ? " · Batik artist" : " · " + item.credit);
  const description = item.description.slice(0, 180);
  const url =
    siteOrigin + "/licensing/" + item.kind + "/" + encodeURIComponent(item.key);
  const image = siteOrigin + item.photo;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "BatikFoundation",
      title,
      description,
      url,
      images: [{ url: image, alt: item.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
export default async function Page(props: Props) {
  const { item, c } = await record(props);
  return <Showcase key={item.key} kind={item.kind} id={item.key} initial={c} />;
}
