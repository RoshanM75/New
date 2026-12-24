"use client";
import { AssetImage } from "@/components/Asset";
import { PhotoEditor } from "./DeskTools";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { field, market, money, type Member, type Work } from "@/lib/market";
import Dialog from "../Dialog";
import { TaskForm } from "./Forms";

export function ArtworkEditor({
  member,
  work,
  commission,
  close,
  done,
}: {
  member: Member;
  work?: Work;
  commission: number;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [others, setOthers] = useState(
    (work?.shares || [])
      .filter((s) => s.artist !== member.handle)
      .map((s) => ({ artist: s.artist, percent: String(s.bps / 100) })),
  );
  const own =
    10000 -
    others.reduce((sum, s) => sum + Math.round(Number(s.percent) * 100), 0);
  const terms = work?.terms;
  return (
    <Dialog
      title={work ? "Edit artwork" : "Upload a collection"}
      onClose={close}
    >
      <div className="market-modal">
        <TaskForm
          label={work ? "Save draft" : "Save private drafts"}
          run={async (data) => {
            const listing = {
              commission_bps: work?.commission_bps ?? commission,
              collection: field(data, "collection"),
              region: field(data, "region"),
              terms: {
                fee_minor: Math.round(Number(data.get("fee")) * 100),
                max_run: Number(data.get("max_run")),
                rights_note: field(data, "rights_note"),
                recolour: data.has("recolour"),
                remix: data.has("remix"),
                exclusive: data.has("exclusive"),
                restricted: data.has("restricted"),
                training: data.has("training"),
                include_source: data.has("include_source"),
              },
              shares: [
                { artist: member.handle, bps: own },
                ...others.map((s) => ({
                  artist: s.artist.trim(),
                  bps: Math.round(Number(s.percent) * 100),
                })),
              ],
            };
            if (work)
              await market(
                "/works/" + work.id,
                { ...listing, title: field(data, "title") },
                "PUT",
              );
            else {
              const form = new FormData();
              if (files.length < 1 || files.length > 12)
                throw Error("Choose one to twelve artwork files.");
              for (const file of files) {
                if (file.size > 3 * 1024 ** 2)
                  throw Error("Choose files up to 3 MiB each.");
                form.append("files", file);
              }
              form.set("details", JSON.stringify(listing));
              await market("/works", form);
            }
            await done();
            close();
          }}
        >
          {work ? (
            <label>
              Artwork title
              <input
                name="title"
                defaultValue={work.title}
                maxLength={120}
                required
              />
            </label>
          ) : (
            <label>
              Original artwork
              <input
                type="file"
                name="files"
                multiple
                accept=".png,.svg,image/png,image/svg+xml"
                aria-required="true"
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              />
              <small>
                Choose up to 12 PNG or SVG originals, 3 MiB each. Each file
                becomes an editable private draft.
              </small>
              {files.length > 0 && (
                <small>{files.map((f) => f.name).join(", ")}</small>
              )}
            </label>
          )}
          <div className="market-pair">
            <label>
              Collection
              <input
                name="collection"
                defaultValue={work?.collection}
                maxLength={120}
                required
              />
            </label>
            <label>
              Regional origin
              <input
                name="region"
                defaultValue={work?.region}
                maxLength={120}
                required
              />
            </label>
          </div>
          <div className="market-pair">
            <label>
              Design licence fee (MYR)
              <input
                type="number"
                name="fee"
                min="1"
                max="1000000"
                step=".01"
                defaultValue={terms ? terms.fee_minor / 100 : undefined}
                required
              />
            </label>
            <label>
              Maximum units per licence
              <input
                type="number"
                name="max_run"
                min="1"
                max="1000000"
                defaultValue={terms?.max_run ?? 300}
                required
              />
            </label>
          </div>
          <small>
            The platform retains {(work?.commission_bps ?? commission) / 100}%
            of each licence fee. Contributors share the balance.
          </small>
          <label>
            Rights holder and permission to license
            <input
              name="rights_note"
              defaultValue={terms?.rights_note}
              placeholder="Name the rights holder and your authority to license this work"
              maxLength={120}
              required
            />
          </label>
          <div className="market-checks">
            <label>
              <input
                type="checkbox"
                name="recolour"
                defaultChecked={terms?.recolour}
              />
              Allow buyers to recolour this artwork
            </label>
            <label>
              <input
                type="checkbox"
                name="remix"
                defaultChecked={terms?.remix}
              />
              Allow this motif to be used in a new composition
            </label>
            <label>
              <input
                type="checkbox"
                name="exclusive"
                defaultChecked={terms?.exclusive}
              />
              Offer this finished artwork to one buyer exclusively
            </label>
            <label>
              <input
                type="checkbox"
                name="restricted"
                defaultChecked={terms?.restricted}
              />
              This work requires cultural custodian clearance
            </label>
            <label>
              <input
                type="checkbox"
                name="training"
                defaultChecked={terms?.training}
              />
              Allow this work to train AI models in the future
            </label>
            <label>
              <input
                type="checkbox"
                name="include_source"
                defaultChecked={terms?.include_source ?? false}
              />
              Also give the buyer and assigned workshop my original file after
              payment for an unchanged design. The print file is included either
              way.
            </label>
          </div>
          <h3>Contributor shares</h3>
          <span className="market-keyline">
            @{member.handle} <b>{own / 100}%</b>
          </span>
          {others.map((other, i) => (
            <div className="market-collab" key={i}>
              <label>
                Artist handle
                <input
                  value={other.artist}
                  required
                  onChange={(e) =>
                    setOthers(
                      others.map((v, j) =>
                        j === i ? { ...v, artist: e.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Share (%)
                <input
                  type="number"
                  min=".01"
                  max="99.99"
                  step=".01"
                  value={other.percent}
                  required
                  onChange={(e) =>
                    setOthers(
                      others.map((v, j) =>
                        j === i ? { ...v, percent: e.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className="iconbtn"
                aria-label="Remove collaborator"
                onClick={() => setOthers(others.filter((_, j) => j !== i))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          {others.length < 7 && (
            <button
              type="button"
              className="textlink"
              onClick={() =>
                setOthers([...others, { artist: "", percent: "10" }])
              }
            >
              <Plus size={14} /> Add a registered artist
            </button>
          )}
          <label className="market-confirm">
            <input type="checkbox" required />I can license this specific
            artwork on the terms above.
          </label>
        </TaskForm>
      </div>
    </Dialog>
  );
}

export function WorkRecord({
  work,
  member,
  refresh,
  edit,
}: {
  work: Work;
  member: Member;
  refresh: () => Promise<void>;
  edit: () => void;
}) {
  const own = work.owner === member.handle;
  const mine = work.shares.find((s) => s.artist === member.handle);
  async function action(path: string, body: unknown = {}) {
    await market("/works/" + work.id + "/" + path, body);
    await refresh();
  }
  return (
    <article className="market-record">
      <div className="market-record-head">
        <AssetImage src={work.image} alt={work.title} />
        <div>
          <span className="eyebrow">
            {work.collection} · {work.status}
          </span>
          <h3>{work.title}</h3>
          <p>
            {work.region} · {money(work.terms.fee_minor)} · Up to{" "}
            {work.terms.max_run} units
          </p>
        </div>
      </div>
      <PhotoEditor work={work} owner={own} refresh={refresh} />
      <details>
        <summary>Permissions and contributors</summary>
        <p>
          Finished print{work.terms.recolour && " · Recolouring permitted"}
          {work.terms.remix && " · Remix permitted"} ·{" "}
          {work.terms.exclusive ? "Exclusive artwork" : "Non-exclusive"} · AI
          training {work.terms.training ? "allowed" : "off"} · Original file{" "}
          {work.terms.include_source
            ? "included for unchanged work"
            : "kept private"}
        </p>
        <p>Rights declaration · {work.terms.rights_note}</p>
        <p>
          Platform commission · {work.commission_bps / 100}% of the licence fee.
          The shares below divide the balance.
        </p>
        <p>
          {work.shares
            .map(
              (s) =>
                s.name +
                " · " +
                s.bps / 100 +
                "% (" +
                (s.accepted ? "accepted" : "awaiting consent") +
                ")",
            )
            .join(", ")}
        </p>
        <small>
          File reference <code>{work.sha256}</code>
        </small>
      </details>
      {work.review_note && <p className="market-note">{work.review_note}</p>}
      {mine && !mine.accepted && work.status === "draft" && (
        <TaskForm
          compact
          label={"Accept my " + mine.bps / 100 + "% share and terms"}
          run={() => action("consent", { agreement_id: work.agreement_id })}
        />
      )}
      {own && work.status === "draft" && (
        <div className="market-row">
          <button className="button outline" onClick={edit}>
            Edit draft
          </button>
          <TaskForm
            compact
            label="Submit for review"
            run={() => action("submit")}
          />
        </div>
      )}
      {own && work.status === "published" && (
        <details>
          <summary>Manage availability</summary>
          <TaskForm
            compact
            label="Withdraw from new licences"
            run={() => action("withdraw")}
          />
        </details>
      )}
      {member.role === "operator" && (
        <TaskForm
          label="Record catalogue decision"
          run={(d) =>
            action("review", {
              decision: field(d, "decision"),
              note: field(d, "note"),
              clearance: field(d, "clearance"),
            })
          }
        >
          <label>
            Decision
            <select name="decision">
              <option value="publish">Publish in catalogue</option>
              <option value="return">Return to artist</option>
            </select>
          </label>
          <label>
            Review note
            <input name="note" required minLength={3} maxLength={500} />
          </label>
          {(work.terms.restricted || work.terms.exclusive) && (
            <label>
              Custodian or exclusive rights reference
              <input name="clearance" maxLength={250} />
            </label>
          )}
        </TaskForm>
      )}
    </article>
  );
}
