"use client";
import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import { imageOf, seeds } from "@/lib/api";
import { change, toggleId } from "@/lib/atelier";
import { AssetImage } from "./Asset";
import { Mark } from "./Header";
export const edits = [
  {
    id: "coast",
    name: "Java’s north coast",
    text: "Cirebon, Pekalongan & Lasem",
    items: ["mega-mendung", "peranakan-buketan", "lasem-batik"],
  },
  {
    id: "garden",
    name: "A Malay garden",
    text: "Floral forms & bamboo shoots",
    items: [
      "bunga-cengkih",
      "malaysian-block-batik",
      "pucuk-rebung",
      "awan-larat",
    ],
  },
  {
    id: "geometry",
    name: "Rhythms of Java",
    text: "Dots, ovals & diagonal lines",
    items: ["batik-tulis-nitik", "kawung-beton", "parang-kusumo"],
  },
];
export function Featured({ choose }: { choose?: (id: string) => void }) {
  return (
    <section className="featured-edits">
      <div className="eyebrow">
        <Mark size={18} />
        From the archive
      </div>
      <h2>Featured collections</h2>
      <div className="edit-shelf">
        {edits.map((c) => {
          const copy = (
            <>
              <div className="cover">
                {c.items.slice(0, 3).map((id) => (
                  <AssetImage
                    key={id}
                    loading="lazy"
                    src={imageOf(seeds.find((s) => s.id === id)!)}
                    alt=""
                  />
                ))}
              </div>
              <h3>
                {c.name}
                <ArrowUpRight size={21} />
              </h3>
              <p>{c.text}</p>
            </>
          );
          return choose ? (
            <button key={c.id} onClick={() => choose(c.id)}>
              {copy}
            </button>
          ) : (
            <Link key={c.id} href={"/?edit=" + c.id + "#collection"}>
              {copy}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
export function Favourite({
  id,
  name,
  active,
}: {
  id: string;
  name: string;
  active: boolean;
}) {
  return (
    <button
      className="favourite"
      aria-label={"Favourite " + name}
      aria-pressed={active}
      onClick={() =>
        change((s) => ({ favourites: toggleId(s.favourites, id) }))
      }
    >
      <Heart
        size={17}
        strokeWidth={1.6}
        fill={active ? "currentColor" : "none"}
      />
    </button>
  );
}
export function StorageNotice() {
  return (
    <p className="notice" role="alert">
      Browser storage is full or unavailable. Changes cannot be saved here.
      Export any open proof before leaving.
    </p>
  );
}
