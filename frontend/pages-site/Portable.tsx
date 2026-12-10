"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { errorText, methodNames } from "@/lib/api";
import { market, money, type Sheet } from "@/lib/market";
import { TaskForm } from "@/components/market/Forms";

function dataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
const receiptScript = String.raw`
document.querySelector('form').addEventListener('submit', function(event) {
  event.preventDefault();
  const form = new FormData(this);
  const receipt = {kind:'batik-approval-v1',code:document.body.dataset.code,option:Number(form.get('option')),name:String(form.get('name')).trim()};
  if (!receipt.name) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='batik-client-approval.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  document.querySelector('[role=status]').textContent='Return the downloaded approval file to your supplier.';
});
`;

export function PortableSheet({ sheet, code }: { sheet: Sheet; code: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    try {
      const { localRequest } = await import("./client");
      const doc = document.implementation.createHTMLDocument(
        sheet.brief.project + " · BatikFoundation",
      );
      doc.documentElement.lang = "en";
      doc.body.dataset.code = code;
      const viewport = doc.createElement("meta");
      viewport.name = "viewport";
      viewport.content = "width=device-width,initial-scale=1";
      doc.head.append(viewport);
      const style = doc.createElement("style");
      style.textContent =
        "body{max-width:64rem;margin:auto;padding:2rem;background:#f9f7f2;color:#181816;font:16px/1.55 system-ui}h1,h2,h3{font-family:Georgia,serif;font-weight:400}main{display:flex;flex-wrap:wrap;gap:12px}article{border:1px solid #c9c2b5;padding:12px;flex:1 1 180px;background:#fffdf8}article img{max-width:85px}article svg{width:100%;height:220px}label{display:grid;gap:4px;margin:.6rem 0}input,select,button{font:inherit;padding:.5rem}button{cursor:pointer}";
      doc.head.append(style);
      function line(parent: Element, tag: string, value: string) {
        const el = doc.createElement(tag);
        el.textContent = value;
        parent.append(el);
        return el;
      }
      line(doc.body, "h1", sheet.brief.project);
      line(
        doc.body,
        "p",
        sheet.brief.use +
          " · " +
          sheet.brief.units +
          " units · " +
          sheet.brief.territory +
          " · " +
          methodNames[sheet.brief.method] +
          " · " +
          sheet.brief.scale_mm +
          " mm repeat",
      );
      line(
        doc.body,
        "p",
        "Design licence " +
          money(sheet.quote.total_minor) +
          " · BF-" +
          sheet.id.slice(0, 8).toUpperCase(),
      );
      for (const s of sheet.quote.sources)
        line(
          doc.body,
          "p",
          s.title +
            " · " +
            s.credits.map((c) => c.name).join(", ") +
            " · " +
            (s.exclusive ? "Exclusive to this artwork" : "Non-exclusive") +
            " · Artwork " +
            s.sha256.slice(0, 12),
        );
      const grid = doc.createElement("main");
      doc.body.append(grid);
      const flats = Array.from(
        document.querySelectorAll(".buyer-plates .shirt-plate svg"),
      );
      for (const [i, option] of sheet.quote.options.entries()) {
        const reply = await localRequest(
          "/api/market/review/" + code + "/plates/" + i,
        );
        if (!reply.ok) throw Error("Could not include a watermarked preview.");
        const src = await dataUrl(await reply.blob());
        const article = doc.createElement("article");
        grid.append(article);
        line(article, "h2", option.name);
        const svg = flats[i]?.cloneNode(true) as SVGElement | undefined;
        if (svg) {
          for (const img of svg.querySelectorAll("image"))
            img.setAttribute("href", src);
          article.append(doc.importNode(svg, true));
        }
        const image = doc.createElement("img");
        image.src = src;
        image.alt = option.name + " watermarked repeat";
        article.append(image);
        line(article, "p", option.colours.join(" · "));
      }
      if (sheet.state === "draft") {
        line(doc.body, "h2", "Client approval");
        line(
          doc.body,
          "p",
          "Choose a colourway and return the downloaded approval to the supplier who sent this sheet.",
        );
        const form = doc.createElement("form");
        doc.body.append(form);
        const choices = doc.createElement("select");
        choices.name = "option";
        for (const [i, opt] of sheet.quote.options.entries()) {
          const item = doc.createElement("option");
          item.value = String(i);
          item.textContent = opt.name;
          choices.append(item);
        }
        line(form, "label", "Approved colourway").append(choices);
        const name = doc.createElement("input");
        name.required = true;
        name.maxLength = 120;
        name.name = "name";
        line(form, "label", "Approver’s name").append(name);
        line(form, "button", "Approve and save receipt").setAttribute(
          "type",
          "submit",
        );
        line(doc.body, "p", "").setAttribute("role", "status");
        const script = doc.createElement("script");
        script.textContent = receiptScript;
        doc.body.append(script);
      } else
        line(
          doc.body,
          "p",
          "Approved by " +
            (sheet.signed_by || "client") +
            " · " +
            (sheet.quote.options[sheet.choice ?? 0]?.name || ""),
        );
      const blob = new Blob(
        ["<!doctype html>\n", doc.documentElement.outerHTML],
        { type: "text/html;charset=utf-8" },
      );
      const url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = "BatikFoundation-sheet-" + sheet.id.slice(0, 8) + ".html";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <span>
      <button
        className="button outline print-hide"
        disabled={busy}
        onClick={save}
      >
        <Download size={15} />
        {busy ? "Preparing sheet…" : "Download shareable sheet"}
      </button>
      {error && <small role="alert">{error}</small>}
    </span>
  );
}

export function ImportApproval({
  sheet,
  refresh,
}: {
  sheet: Sheet;
  refresh: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <details>
      <summary>Import client approval</summary>
      <TaskForm
        label="Apply approval receipt"
        run={async () => {
          if (!file || file.size > 4096)
            throw Error(
              "Choose the small JSON receipt returned by your client.",
            );
          const receipt = JSON.parse(await file.text());
          if (
            receipt.kind !== "batik-approval-v1" ||
            receipt.code !== sheet.share_code ||
            !Number.isInteger(receipt.option) ||
            !sheet.quote.options[receipt.option] ||
            typeof receipt.name !== "string" ||
            !receipt.name.trim() ||
            receipt.name.length > 120
          )
            throw Error("This receipt does not match this buyer sheet.");
          await market("/review/" + sheet.share_code + "/approve", {
            name: receipt.name.trim(),
            option: receipt.option,
          });
          await refresh();
        }}
      >
        <label>
          Client’s returned receipt
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
      </TaskForm>
    </details>
  );
}
