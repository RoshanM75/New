"use client";
import Link from "next/link";
import { ArrowUpRight, Heart, Menu, Plus, X } from "lucide-react";
import { useState, type ReactNode } from "react";

export function Mark({ size = 37 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-25 -25 50 50"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinejoin="round"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={"rotate(" + i * 45 + ")"}>
          <path d="M0 -5C-6 -10 -5 -16 0 -23C5 -16 6 -10 0 -5Z" />
          <path d="M0 -6V-15M0 -5Q4 -10 7 -16" />
          <circle cx="7.5" cy="-18.1" r="1" fill="currentColor" />
        </g>
      ))}
      <circle r="5" fill="var(--cotton)" />
      <circle r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}
const nav = [
  ["archive", "Motif archive", "/?archive=1#collection"],
  ["dashboard", "My atelier", "/dashboard"],
  ["licensing", "Artist collections", "/licensing"],
  ["method", "Method", "/?archive=1#method"],
];
export default function Header({
  section = "archive",
  action,
}: {
  section?: "archive" | "studio" | "licensing" | "dashboard";
  action?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <header
      className={"masthead mast-" + section}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="mast-inner">
        <Link
          className="brand"
          href="/"
          aria-label="SEASIGN home"
          onClick={() => setOpen(false)}
        >
          <Mark />
          <span>SEASIGN</span>
        </Link>
        <nav
          aria-label="Primary navigation"
          id="main-links"
          className={"mainnav" + (open ? " menu-open" : "")}
        >
          {nav.map(([id, title, path]) => (
            <Link
              key={id}
              href={path}
              className={section === id ? "current" : ""}
              aria-current={section === id ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {title}
            </Link>
          ))}
          <Link
            className="nav-studio"
            href="/studio"
            onClick={() => setOpen(false)}
          >
            Textile studio
          </Link>
        </nav>
        <div className="mast-action">
          {action || (
            <>
              <Link
                href="/dashboard?tab=favourites"
                aria-label="Favourite motifs"
                className="head-heart"
              >
                <Heart size={19} strokeWidth={1.55} />
              </Link>
              {section === "dashboard" ? (
                <Link className="button dark headerbtn" href="/studio?new=1">
                  <Plus size={16} />
                  New project
                </Link>
              ) : (
                <Link className="button dark headerbtn" href="/studio">
                  Open studio <ArrowUpRight size={17} />
                </Link>
              )}
            </>
          )}
        </div>
        <button
          className="menu-btn iconbtn"
          aria-expanded={open}
          aria-controls="main-links"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
    </header>
  );
}
