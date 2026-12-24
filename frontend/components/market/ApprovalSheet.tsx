"use client";
import { pagesEdition } from "@/lib/site";
import { PortableSheet } from "@/pages-site/Portable";
import { AssetImage } from "@/components/Asset";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { errorText, methodNames } from "@/lib/api";
import { field, market, money, stateName, type Sheet } from "@/lib/market";
import Garment from "../Garment";
import Header from "../Header";
import { TaskForm } from "./Forms";

export default function ApprovalSheet({ code }: { code: string }) {
  const [sheet, setSheet] = useState<Sheet | null>(null),
    [error, setError] = useState(""),
    [chosen, choose] = useState(0);
  useEffect(() => {
    let active = true;
    market<Sheet>("/review/" + code)
      .then((s) => {
        if (active) {
          setSheet(s);
          choose(s.choice ?? 0);
        }
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [code]);
  return (
    <>
      <Header
        section="licensing"
        action={
          <Link className="button outline headerbtn" href="/licensing">
            Licensing desk
          </Link>
        }
      />
      <main className="market-shell buyer-proof">
        {!sheet ? (
          <p
            role={error ? "alert" : "status"}
            className={error ? "error" : "market-empty"}
          >
            {error
              ? error +
                (pagesEdition
                  ? " For a sheet from another device, open the HTML copy supplied by the buyer."
                  : "")
              : "Opening buyer sheet…"}
          </p>
        ) : (
          <>
            <div className="market-section-head">
              <div>
                <span className="eyebrow">
                  Buyer approval sheet · BF-{sheet.id.slice(0, 8).toUpperCase()}
                </span>
                <h1>{sheet.brief.project}</h1>
              </div>
              <button
                className="button outline print-hide"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print sheet
              </button>
              {pagesEdition && <PortableSheet sheet={sheet} code={code} />}
            </div>
            <p>
              {sheet.brief.use} · {sheet.brief.units} units ·{" "}
              {sheet.brief.territory}
            </p>
            <div className="proof-facts">
              <div>
                <small>Production</small>
                {methodNames[sheet.brief.method]}
              </div>
              <div>
                <small>Repeat width</small>
                {sheet.brief.scale_mm} mm
              </div>
              <div>
                <small>Design licence</small>
                {money(sheet.quote.total_minor)}
              </div>
              <div>
                <small>Status</small>
                {stateName[sheet.state]}
              </div>
            </div>
            {sheet.state === "draft" && (
              <a className="textlink print-hide proof-jump" href="#sign">
                Jump to approval ↓
              </a>
            )}
            <div className="buyer-plates">
              {sheet.quote.options.map((option, i) => {
                const image = "/api/market/review/" + code + "/plates/" + i;
                return (
                  <article
                    key={option.name}
                    className={
                      "buyer-plate " + (chosen === i ? "selected" : "")
                    }
                  >
                    <div className="shirt-plate">
                      <Garment
                        kind={sheet.brief.garment}
                        scaleMm={sheet.brief.scale_mm}
                        heightRatio={
                          sheet.quote.size_px[1] / sheet.quote.size_px[0]
                        }
                        texture={image}
                      />
                    </div>
                    <div className="buyer-plate-caption">
                      <AssetImage
                        alt={option.name + " repeat detail"}
                        src={image}
                      />
                      <div>
                        <h3>{option.name}</h3>
                        <span className="dye-chips">
                          {option.colours.map((c, j) => (
                            <i key={j} title={c} style={{ background: c }} />
                          ))}
                        </span>
                      </div>
                    </div>
                    <div className="colour-codes mono">
                      {option.colours.join(" · ")}
                    </div>
                    {sheet.state === "draft" ? (
                      <label className="market-choice">
                        <input
                          type="radio"
                          name="approval-colourway"
                          checked={chosen === i}
                          onChange={() => choose(i)}
                        />
                        Select {option.name}
                      </label>
                    ) : (
                      sheet.choice === i && (
                        <p className="market-choice">Approved colourway</p>
                      )
                    )}
                  </article>
                );
              })}
            </div>
            <div className="approval-bottom">
              <section>
                <h2>Artwork and rights</h2>
                {sheet.quote.sources.map((s) => (
                  <p key={s.work_id}>
                    <strong>{s.title}</strong> ·{" "}
                    {s.credits.map((c) => c.name).join(", ")}
                    <br />
                    <small>
                      {s.exclusive
                        ? "Exclusive to the licensed artwork"
                        : "Non-exclusive licence"}{" "}
                      · Version {s.sha256.slice(0, 12)} · {money(s.fee_minor)}
                      <br />
                      {s.include_source &&
                      sheet.brief.mode === "finished" &&
                      chosen === 0
                        ? "Includes the original file after payment."
                        : "Includes print files only. The artist keeps the original."}
                    </small>
                  </p>
                ))}
                <p>
                  <small>
                    The licence fee includes {money(sheet.quote.platform_minor)}{" "}
                    in platform commission.
                  </small>
                </p>
              </section>
              <section id="sign">
                {sheet.state === "draft" ? (
                  <TaskForm
                    label={"Approve " + sheet.quote.options[chosen].name}
                    run={async (d) => {
                      const saved = await market<Sheet>(
                        "/review/" + code + "/approve",
                        { option: chosen, name: field(d, "name") },
                      );
                      setSheet(saved);
                      choose(saved.choice ?? 0);
                    }}
                  >
                    <h2>Client approval</h2>
                    <label>
                      Approver’s name
                      <input name="name" maxLength={120} required />
                    </label>
                    <label className="market-confirm">
                      <input type="checkbox" required />I approve this
                      colourway, production scope and licence fee.
                    </label>
                  </TaskForm>
                ) : (
                  <>
                    <h2>
                      {sheet.state === "paid"
                        ? "Production licence issued"
                        : "Approval recorded"}
                    </h2>
                    <p>
                      {sheet.signed_by} selected{" "}
                      {sheet.quote.options[sheet.choice ?? 0].name}.
                    </p>
                    {sheet.state === "invoiced" && (
                      <p>
                        Quote invoice BF-{sheet.id.slice(0, 8).toUpperCase()}{" "}
                        when arranging the {money(sheet.quote.total_minor)}{" "}
                        payment with the supplier.
                      </p>
                    )}
                    {sheet.state === "paid" && (
                      <Link className="textlink" href="/licensing">
                        Open the licensing desk to download
                      </Link>
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
