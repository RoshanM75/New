"use client";
import { useEffect, useState } from "react";
import type { HistoryItem, Run } from "./api";
import { siteRoot } from "./site";

export type Version = { proof: HistoryItem; at: string; locks: number[] };
export type Project = {
  id: string;
  name: string;
  updated: string;
  versions: Version[];
  favourite: boolean;
  folder: string;
};
export type Colourway = { id: string; name: string; colours: string[] };
export type Board = { id: string; name: string; ids: string[] };
export type Atelier = {
  projects: Project[];
  favourites: string[];
  recent: string[];
  palettes: Colourway[];
  boards: Board[];
  exports: { at: string; name: string; kind: string; proof: string }[];
};
const empty: Atelier = {
  projects: [],
  favourites: [],
  recent: [],
  palettes: [],
  boards: [],
  exports: [],
};
const key = "BatikFoundation:atelier:1:" + siteRoot;
const event = "batik-atelier-change";
export const uid = () => crypto.randomUUID();
export const dateLabel = (at: string) =>
  new Date(at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const toggleId = (list: string[], id: string) =>
  list.includes(id) ? list.filter((i) => i !== id) : [id, ...list];
export function readAtelier(): Atelier {
  const data = localStorage.getItem(key);
  return data ? { ...empty, ...JSON.parse(data) } : { ...empty };
}
// Metadata only. The immutable proof and its files stay in the existing ledger.
export function change(update: (s: Atelier) => Partial<Atelier>) {
  try {
    const state = readAtelier();
    localStorage.setItem(key, JSON.stringify({ ...state, ...update(state) }));
    window.dispatchEvent(new Event(event));
    return true;
  } catch {
    window.dispatchEvent(new Event("batik-storage-error"));
    return false;
  }
}
export function useAtelier() {
  const [state, set] = useState(empty),
    [error, fail] = useState(false);
  useEffect(() => {
    const problem = () => fail(true);
    const refresh = () => {
      try {
        set(readAtelier());
        fail(false);
      } catch {
        problem();
      }
    };
    refresh();
    window.addEventListener(event, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("batik-storage-error", problem);
    return () => {
      window.removeEventListener(event, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("batik-storage-error", problem);
    };
  }, []);
  return { ...state, error };
}
export function saveProject(p: Project) {
  return change((s) => ({
    projects: [p, ...s.projects.filter((x) => x.id !== p.id)],
  }));
}
export function newProject(proof: HistoryItem): Project {
  return {
    id: uid(),
    name: proof.source_names.join(" × "),
    updated: proof.created_at,
    versions: [{ proof, at: proof.created_at, locks: [] }],
    folder: "",
    favourite: false,
  };
}
export function saveVersion(
  id: string,
  name: string,
  run: Run,
  locks: number[],
) {
  const { created_at, constraints, decision, source_names, repeat_url } = run;
  const proof = {
    id: run.id,
    created_at,
    constraints,
    decision,
    source_names,
    repeat_url,
  };
  const at = new Date().toISOString();
  return change((s) => {
    const current = s.projects.find((p) => p.id === id);
    const versions = [{ proof, locks, at }, ...(current?.versions ?? [])];
    const project = {
      ...(current ?? newProject(proof)),
      id,
      name: name.trim() || source_names.join(" × "),
      versions,
      updated: at,
    };
    return { projects: [project, ...s.projects.filter((p) => p.id !== id)] };
  });
}
export function addPalette(name: string, colours: string[]) {
  return change((s) => ({
    palettes: [
      { id: uid(), name: name.trim() || "Colourway", colours },
      ...s.palettes,
    ],
  }));
}
export function logExport(name: string, proof: string, kind: string) {
  change((s) => ({
    exports: [
      { at: new Date().toISOString(), name, kind, proof },
      ...s.exports,
    ].slice(0, 100),
  }));
}
