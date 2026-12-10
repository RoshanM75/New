import Link from "next/link";
import { DraftingCompass } from "lucide-react";
import type { ReactNode } from "react";

export function Mark({ size = 35 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      fill="none"
    >
      <g stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
        {[0, 90, 180, 270].map((r) => (
          <g key={r} transform={`rotate(${r} 20 20)`}>
            <path d="M20 19 C11 17 9 11 10 5 C16 6 21 11 20 19 Z" />
            <path d="M12.7 8.7 18.7 16.5" />
          </g>
        ))}
        <path d="m20 15.8 4.2 4.2-4.2 4.2-4.2-4.2Z" />
      </g>
    </svg>
  );
}
export default function Header({
  section = "archive",
  action,
}: {
  section?: "archive" | "studio" | "licensing";
  action?: ReactNode;
}) {
  return (
    <header className="masthead">
      <div className="mast-inner">
        <Link className="brand" href="/" aria-label="BatikFoundation home">
          <Mark />
          <span>BatikFoundation</span>
        </Link>
        <nav aria-label="Primary navigation" className="mainnav">
          <Link
            className={section === "archive" ? "current" : ""}
            href="/#collection"
            aria-current={section === "archive" ? "page" : undefined}
          >
            Motif archive
          </Link>
          <Link
            className={section === "studio" ? "current" : ""}
            href="/studio"
            aria-current={section === "studio" ? "page" : undefined}
          >
            Textile studio
          </Link>
          <Link className={section === "licensing" ? "current" : ""} href="/licensing"
            aria-current={section === "licensing" ? "page" : undefined}>Artist collections</Link>
          <Link href="/#method">Method</Link>
        </nav>
        <div className="mast-action">
          {action || (
            <Link className="button outline headerbtn" href="/studio">
              <DraftingCompass size={15} />
              Open studio
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
