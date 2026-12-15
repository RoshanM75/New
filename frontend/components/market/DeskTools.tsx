"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { AssetImage } from "../Asset";
import { errorText } from "@/lib/api";
import {
  market,
  field,
  marketPath,
  stages,
  money,
  type Sheet,
  type Member,
  type Metric,
  type OrderSummary,
  type Work,
  type Desk,
} from "@/lib/market";
import { pagesEdition } from "@/lib/site";
import { TaskForm } from "./Forms";

export function PhotoEditor({
  work,
  owner,
  refresh,
}: {
  work: Work;
  owner: boolean;
  refresh: () => Promise<void>;
}) {
  const canEdit = owner && work.status === "draft";
  return (
    <>
      {work.photos.length > 0 && (
        <div className="desk-photos">
          {work.photos.map((p) => (
            <figure key={p.url + p.caption}>
              <AssetImage src={p.url} alt={p.caption} />
              <figcaption>
                {p.kind} · {p.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {canEdit && (
        <details>
          <summary>Cloth, wax work and garment photos</summary>
          <TaskForm
            label="Save photograph"
            run={async (d) => {
              const kind = field(d, "kind");
              d.delete("kind");
              await market("/works/" + work.id + "/photos/" + kind, d);
              await refresh();
            }}
          >
            <small>
              Upload one JPEG or PNG per view, up to 3 MiB each. A new image
              replaces the same view. These photos become public with the
              approved design.
            </small>
            <label>
              Photograph type
              <select name="kind">
                <option value="cloth">Cloth detail</option>
                <option value="wax">Wax work</option>
                <option value="garment">Finished garment</option>
              </select>
            </label>
            <label>
              Photograph
              <input
                type="file"
                name="photo"
                accept="image/png,image/jpeg"
                required
              />
            </label>
            <label>
              Caption and photo credit
              <input name="caption" maxLength={150} required />
            </label>
            <label className="market-confirm">
              <input name="authorised" type="checkbox" required value="true" />I
              have permission to publish this photograph.
            </label>
          </TaskForm>
        </details>
      )}
      {work.status === "published" && (
        <Link className="textlink" href={marketPath("designs", work.id)}>
          View listing <ArrowUpRight size={15} />
        </Link>
      )}
    </>
  );
}

export function StoryEditor({
  sheetId,
  sample,
  refresh,
}: {
  sheetId: string;
  sample: NonNullable<Sheet["samples"]>[number];
  refresh: () => Promise<void>;
}) {
  const path = "/sheets/" + sheetId + "/samples/" + sample.id + "/story";
  if (sample.story_id)
    return (
      <div className="market-row">
        <Link
          className="textlink"
          href={marketPath("stories", sample.story_id)}
        >
          View published story <ArrowUpRight size={14} />
        </Link>
        <TaskForm
          label="Unpublish story"
          compact
          run={async () => {
            await market(path, {}, "DELETE");
            await refresh();
          }}
        />
      </div>
    );
  return (
    <details>
      <summary>Publish the accepted sample as a case study</summary>
      <TaskForm
        label="Publish sample story"
        run={async (d) => {
          await market(path, {
            title: field(d, "title"),
            concept: field(d, "concept"),
            making: field(d, "making"),
            result: field(d, "result"),
            permission_ref: field(d, "permission_ref"),
            authorised: d.has("authorised"),
          });
          await refresh();
        }}
      >
        <small>
          Only the public text, the listed design photographs and this sample
          photo will be shown. Keep customer and job details private.
        </small>
        <label>
          Story title
          <input name="title" maxLength={120} required />
        </label>
        {["concept", "making", "result"].map((n, i) => (
          <label key={n}>
            {
              [
                "Artwork concept",
                "Workshop process",
                "Physical sample outcome",
              ][i]
            }
            <textarea required maxLength={800} name={n} />
          </label>
        ))}
        <label>
          Private permission reference
          <input name="permission_ref" maxLength={120} required />
        </label>
        <label className="market-confirm">
          <input name="authorised" type="checkbox" required />
          The artist, buyer and workshop have authorised the public story and
          sample photograph.
        </label>
      </TaskForm>
    </details>
  );
}

export function DeskTools({ member, desk }: { member: Member; desk: Desk }) {
  const [orders, set] = useState<OrderSummary[]>([]),
    [bio, setBio] = useState<string>(),
    [message, show] = useState(""),
    [stats, report] = useState<Metric[]>([]),
    [err, fail] = useState("");
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const items = await market<OrderSummary[]>("/orders");
        if (active) set(items);
        if (member.role === "operator") {
          const data = await market<Metric[]>("/funnel");
          if (active) report(data);
        }
        if (member.role === "artist") {
          const data = await market<{ biography: string }>("/profile");
          if (active) setBio(data.biography);
        }
        if (active) fail("");
      } catch (e) {
        if (active) fail(errorText(e));
      }
    }
    void refresh();
    return () => {
      active = false;
    };
  }, [member, desk]);
  const published = desk.works.some((w) => w.status === "published");
  return (
    <>
      {err && (
        <p role="alert" className="error">
          {err}
        </p>
      )}
      {bio !== undefined && (
        <details className="desk-disclosure">
          <summary>Artist profile</summary>
          <TaskForm
            label="Save public biography"
            run={async (d) => {
              const data = await market<{ biography: string }>(
                "/profile",
                { biography: field(d, "biography") },
                "PUT",
              );
              setBio(data.biography);
              show("Biography saved.");
            }}
          >
            <label>
              Biography
              <textarea
                name="biography"
                maxLength={600}
                defaultValue={bio}
                placeholder="Describe your practice, region and process."
              />
            </label>
            <small>
              Your display name, biography and available originals appear
              together once a design is published.
            </small>
          </TaskForm>
          <span role="status">{message}</span>{" "}
          {published && (
            <Link
              className="textlink"
              href={marketPath("artists", member.handle)}
            >
              View profile <ArrowUpRight size={15} />
            </Link>
          )}
        </details>
      )}
      {member.role === "operator" && (
        <details className="desk-disclosure">
          <summary>Design views and licence conversions</summary>
          <p>
            {pagesEdition ? "This browser only. " : ""}Each visit counts once.
            The funnel follows visits that led to a quote and a cleared licence.
            The last column includes all quote requests and their payments, even
            if the view count was unavailable.
          </p>
          {stats.length ? (
            <div className="metrics-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>Design</th>
                    <th>Views</th>
                    <th>Quoted views</th>
                    <th>Paid views</th>
                    <th>Quotes / paid</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((m) => (
                    <tr key={m.id}>
                      <td>{m.title}</td>
                      <td>{m.views}</td>
                      <td>{m.quoted_views}</td>
                      <td>{m.paid_views}</td>
                      <td>
                        {m.requests} / {m.paid}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Publish an original to start measuring visits.</p>
          )}
        </details>
      )}
      {(orders.length > 0 || member.role === "operator") && (
        <section className="market-section order-register">
          <h2>Quote requests &amp; orders</h2>
          {!orders.length && (
            <p>Requests from design pages will appear here.</p>
          )}
          {orders.map((o) => (
            <Link key={o.id} href={marketPath("orders", o.id)}>
              <div>
                <strong>{o.brief.project}</strong>
                <span>
                  {o.title} · {o.brief.units} units
                </span>
              </div>
              <span>{money(o.total_minor)}</span>
              <span>
                {o.sample === "accepted" && o.state === "paid"
                  ? "Sample accepted"
                  : stages[o.state]}
              </span>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
