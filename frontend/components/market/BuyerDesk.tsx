"use client";
import { pagesEdition } from "@/lib/site";
import { ImportApproval } from "@/pages-site/Portable";
import { AssetImage, AssetLink } from "@/components/Asset";
import { useState } from "react";
import Link from "next/link";
import { StoryEditor } from "./DeskTools";
import { Download, ExternalLink } from "lucide-react";
import { methodNames } from "@/lib/api";
import {
  field,
  market,
  money,
  stateName,
  type Earning,
  type Member,
  type Sheet,
  type Listing,
} from "@/lib/market";
import Dialog from "../Dialog";
import { TaskForm } from "./Forms";

export function BriefDialog({
  works,
  close,
  created,
}: {
  works: Listing[];
  close: () => void;
  created: (sheet: Sheet) => Promise<void>;
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const max = Math.min(...works.map((w) => w.terms.max_run));
  return (
    <Dialog title="Prepare a buyer sheet" onClose={close}>
      <div className="market-modal">
        <p>{works.map((w) => w.title).join(" + ")}</p>
        <div className="market-keyline">
          Design licence fee{" "}
          <b>{money(works.reduce((a, w) => a + w.terms.fee_minor, 0))}</b>
        </div>
        <TaskForm
          label="Create approval sheet"
          run={async (d) => {
            const sheet = await market<Sheet>("/sheets", {
              request_id: requestId,
              work_ids: works.map((w) => w.id),
              mode: field(d, "mode"),
              project: field(d, "project"),
              use: field(d, "use"),
              territory: field(d, "territory"),
              units: Number(d.get("units")),
              method: field(d, "method"),
              scale_mm: Number(d.get("scale")),
              garment: field(d, "garment"),
              workshop: field(d, "workshop") || null,
            });
            await created(sheet);
            close();
          }}
        >
          <label>
            Client or project
            <input
              name="project"
              maxLength={120}
              required
              placeholder="Hotel staff uniforms"
            />
          </label>
          <label>
            Licensed use
            <input
              name="use"
              maxLength={120}
              required
              placeholder="Staff shirts for the Penang property"
            />
          </label>
          <div className="market-pair">
            <label>
              Territory
              <input name="territory" maxLength={120} required />
            </label>
            <label>
              Number of units
              <input
                type="number"
                name="units"
                min="1"
                max={max}
                defaultValue={Math.min(max, 300)}
                required
              />
            </label>
          </div>
          <label>
            Artwork use
            <select
              name="mode"
              defaultValue={works.length > 1 ? "remix" : "finished"}
            >
              {works.length === 1 && (
                <option value="finished">
                  Use the artist’s finished print
                </option>
              )}
              {works.every((w) => w.terms.remix) && (
                <option value="remix">
                  Compose a new repeat from these motifs
                </option>
              )}
            </select>
          </label>
          <div className="market-pair">
            <label>
              Production method
              <select name="method">
                {Object.entries(methodNames).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Repeat width (mm)
              <input
                name="scale"
                type="number"
                min="20"
                max="150"
                defaultValue="80"
                required
              />
            </label>
          </div>
          <label>
            Garment
            <select name="garment">
              <option value="kemeja">Kemeja shirt</option>
              <option value="kebaya">Kebaya</option>
              <option value="tunic">Resort tunic</option>
            </select>
          </label>
          <label>
            Workshop handle (optional)
            <input
              name="workshop"
              maxLength={40}
              placeholder="Registered production workshop"
            />
          </label>
          <small>
            The client can approve one colourway by link. The buyer and assigned
            workshop receive production files after settlement.
          </small>
        </TaskForm>
      </div>
    </Dialog>
  );
}

export function OrderRecord({
  showProofActions = true,
  sheet,
  member,
  refresh,
}: {
  showProofActions?: boolean;
  sheet: Sheet;
  member: Member;
  refresh: () => Promise<void>;
}) {
  const [linkVisible, setLinkVisible] = useState(false);
  const href = "/licensing/review/" + sheet.share_code;
  const op = member.role === "operator";
  return (
    <article className="market-record">
      <div className="market-record-head">
        <div>
          <span className="eyebrow">
            {stateName[sheet.state]} · {sheet.id.slice(0, 8)}
          </span>
          <h3>{sheet.brief.project}</h3>
          <p>
            {sheet.quote.sources.map((s) => s.title).join(" + ")} ·{" "}
            {money(sheet.quote.total_minor)}
          </p>
        </div>
      </div>
      <p>
        {sheet.brief.units} units · {sheet.brief.territory} ·{" "}
        {methodNames[sheet.brief.method]} · {sheet.brief.scale_mm} mm
      </p>
      {sheet.signed_by && sheet.choice !== null && (
        <p>
          <b>{sheet.quote.options[sheet.choice].name}</b> approved by{" "}
          {sheet.signed_by}.
        </p>
      )}
      <div className="market-row">
        {showProofActions &&
          sheet.share_code &&
          sheet.state !== "cancelled" && (
            <>
              <Link className="textlink" href={href}>
                Open buyer sheet <ExternalLink size={13} />
              </Link>
              {!pagesEdition && (
                <button
                  className="textlink"
                  onClick={() => setLinkVisible(!linkVisible)}
                >
                  {linkVisible ? "Hide share link" : "Share approval link"}
                </button>
              )}
            </>
          )}
        {sheet.state === "paid" && (
          <AssetLink
            className="button dark"
            href={"/api/market/sheets/" + sheet.id + "/bundle"}
            download
          >
            <Download size={15} />
            Download production bundle
          </AssetLink>
        )}
      </div>
      {pagesEdition && sheet.share_code && sheet.state === "draft" && (
        <ImportApproval sheet={sheet} refresh={refresh} />
      )}
      {linkVisible && (
        <label className="market-share">
          Anyone with this link can review the sheet and sign an open approval.
          <input
            aria-label="Approval link"
            readOnly
            value={window.location.origin + href}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
      {op && sheet.state === "invoiced" && (
        <details open>
          <summary>Reconcile buyer payment</summary>
          <TaskForm
            label="Record cleared payment"
            run={async (d) => {
              await market("/sheets/" + sheet.id + "/settle", {
                reference: field(d, "reference"),
                amount_minor: Math.round(Number(d.get("amount")) * 100),
                clearance: field(d, "clearance"),
              });
              await refresh();
            }}
          >
            <p>
              Match the payment received against invoice BF-
              {sheet.id.slice(0, 8).toUpperCase()}.
            </p>
            <label>
              Cleared amount (MYR)
              <input
                name="amount"
                type="number"
                step=".01"
                min=".01"
                required
              />
            </label>
            <label>
              External payment reference
              <input name="reference" maxLength={120} required />
            </label>
            {sheet.quote.sources.some((s) => s.restricted) && (
              <label>
                Custodian clearance for this use
                <input name="clearance" maxLength={250} required />
              </label>
            )}
          </TaskForm>
        </details>
      )}
      {sheet.state !== "cancelled" && (
        <details>
          <summary>Fabric samples ({sheet.samples?.length || 0})</summary>
          {sheet.samples?.map((s) => (
            <div className="market-sample" key={s.id}>
              <AssetLink
                href={"/api/market/sheets/" + sheet.id + "/samples/" + s.id}
              >
                <AssetImage
                  alt="Physical fabric sample"
                  src={"/api/market/sheets/" + sheet.id + "/samples/" + s.id}
                />
              </AssetLink>
              <p>
                <b>
                  {s.verdict === "accepted" ? "Accepted" : "Revise"} · @
                  {s.author}
                </b>
                <br />
                {s.note}
              </p>
            </div>
          ))}
          {op &&
            sheet.state === "paid" &&
            sheet.brief.mode === "finished" &&
            sheet.samples?.map((sample, i) =>
              sample.story_id || (!i && sample.verdict === "accepted") ? (
                <StoryEditor
                  key={sample.id}
                  sheetId={sheet.id}
                  sample={sample}
                  refresh={refresh}
                />
              ) : null,
            )}
          <TaskForm
            label="Save fabric sample"
            run={async (d) => {
              await market("/sheets/" + sheet.id + "/samples", d);
              await refresh();
            }}
          >
            <label>
              Sample decision
              <select name="verdict">
                <option value="accepted">Accept sample</option>
                <option value="revise">Request revision</option>
              </select>
            </label>
            <label>
              Workshop note
              <input name="note" maxLength={500} required />
            </label>
            <label>
              Sample photograph
              <input
                type="file"
                name="photo"
                accept="image/png,image/jpeg"
                required
              />
            </label>
          </TaskForm>
        </details>
      )}
      {(op || member.role === "buyer") &&
        (sheet.state === "draft" || sheet.state === "invoiced") && (
          <details>
            <summary>Cancel this sheet</summary>
            <TaskForm
              compact
              label="Confirm cancellation"
              run={async () => {
                await market("/sheets/" + sheet.id + "/cancel", {});
                await refresh();
              }}
            />
          </details>
        )}
    </article>
  );
}

export function Earnings({
  rows,
  operator,
  refresh,
}: {
  rows: Earning[];
  operator: boolean;
  refresh: () => Promise<void>;
}) {
  const due = rows
    .filter((r) => !r.payout_ref)
    .reduce((a, r) => a + r.amount_minor, 0);
  const paid = rows
    .filter((r) => r.payout_ref)
    .reduce((a, r) => a + r.amount_minor, 0);
  return (
    <section className="market-section">
      <div className="market-section-head">
        <h2>{operator ? "Artist settlements" : "Artist earnings"}</h2>
        <span className="mono">
          {money(due)} due · {money(paid)} paid
        </span>
      </div>
      {rows.length === 0 && (
        <p className="market-empty">
          Artist earnings appear when a buyer’s licence payment clears.
        </p>
      )}
      {rows.map((r) => (
        <article className="market-record" key={r.sheet + r.artist}>
          <div className="market-keyline">
            <h3>{r.project}</h3>
            <b>{money(r.amount_minor)}</b>
          </div>
          <p>
            {r.works.join(" + ")} · {r.use} · {r.units} units · @{r.artist}
          </p>
          <p>
            {r.payout_ref
              ? "Paid · " + r.payout_ref
              : "Earned · awaiting transfer"}
          </p>
          {operator && !r.payout_ref && (
            <TaskForm
              label="Record artist transfer"
              run={async (d) => {
                await market("/sheets/" + r.sheet + "/payout/" + r.artist, {
                  reference: field(d, "reference"),
                  amount_minor: Math.round(Number(d.get("amount")) * 100),
                });
                await refresh();
              }}
            >
              <div className="market-pair">
                <label>
                  Transferred amount (MYR)
                  <input
                    type="number"
                    name="amount"
                    min="0"
                    step=".01"
                    required
                  />
                </label>
                <label>
                  Transfer reference
                  <input name="reference" maxLength={120} required />
                </label>
              </div>
            </TaskForm>
          )}
        </article>
      ))}
    </section>
  );
}
