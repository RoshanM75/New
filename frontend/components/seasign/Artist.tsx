import { useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { pageHref } from "@/lib/site";
import { Go, Line, Intro, Notice, PhotoField, Switch, useDesk } from "./common";
import {
  flags,
  rm,
  cut,
  image,
  pieces,
  uid,
  totals,
  stageNames,
  photoPiece,
  type Draft,
  type Rights,
} from "./library";
import { paint, planes } from "./pixels";
const keys = Object.keys(flags) as (keyof Rights)[];
const bmFlags = [
  "Papar pratonton bertanda air",
  "Tukar warna",
  "Ubah bentuk",
  "Gabung dengan karya lain",
  "Guna pada produk untuk dijual",
  "Latih AI menggunakan karya ini",
  "Beri fail asal kepada pembeli",
  "Tawarkan kepada seorang pembeli sahaja",
];
export function Earnings({
  initial = 1000,
  malay = false,
}: {
  initial?: number;
  malay?: boolean;
}) {
  const [price, set] = useState(String(initial)),
    [count, qty] = useState("5");
  const fee = Number(price),
    n = Number(count),
    net = fee - cut(fee);
  return (
    <div className="ss-calculator">
      <h3>{malay ? "Anggaran pendapatan" : "What could you earn?"}</h3>
      <div className="ss-fields">
        <label>
          {malay ? "Harga setiap lesen (RM)" : "Fee per run (RM)"}
          <input
            required
            type="number"
            min="1"
            max="1000000"
            step=".01"
            value={price}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          {malay ? "Bilangan lesen" : "Paid runs"}
          <input
            type="number"
            min="1"
            max="500"
            required
            value={count}
            onChange={(e) => qty(e.target.value)}
          />
        </label>
      </div>
      {fee >= 1 &&
      fee <= 1000000 &&
      n >= 1 &&
      n <= 500 &&
      Number.isInteger(n) ? (
        <div className="ss-list">
          <div>
            {malay ? "Fi platform" : "SEASIGN fee"} · 15%<b>{rm(cut(fee))}</b>
          </div>
          <div>
            {malay ? "Setiap lesen" : "You keep per run"}
            <b>{rm(net)}</b>
          </div>
          <div>
            {malay ? "Jumlah anda" : "You keep in total"}
            <strong>{rm(net * n)}</strong>
          </div>
        </div>
      ) : (
        <p>
          {malay
            ? "Semak semula nilai."
            : "Enter a positive fee and 1 to 500 whole runs."}
        </p>
      )}
      <small>
        {malay
          ? "Contoh sahaja. Pendapatan tidak dijamin."
          : "Example only. Each reorder needs a new agreement. This assumes one artist and excludes your costs, taxes, samples and any extra edits."}
      </small>
    </div>
  );
}
export function Artists() {
  return (
    <>
      <section className="ss-spread ss-for">
        <div>
          <span className="ss-small">For artists</span>
          <h1>
            Your work,
            <br />
            <em>your say.</em>
          </h1>
          <p>
            Choose what buyers can change, agree on the fee and keep track of
            every run.
          </p>
          <div className="ss-actions">
            <Go to="join">Join as an artist</Go>
            <Line to="desk">Artist desk</Line>
          </div>
        </div>
        <img
          src={image("maker")}
          alt="Illustration of a hand tracing a flower in wax"
        />
      </section>
      <section className="ss-wrap ss-section ss-split">
        <div>
          <h2>Follow your design</h2>
          <p>
            Try the process with a sample drawing. Choose a price and see what
            an order would pay you. Withdrawing a design stops new offers.
          </p>
          <p>
            To offer work through a shared installation, open artist listings
            and choose Sign in. The practice desk never publishes your work.
          </p>
          <div className="ss-actions">
            <Line to="protection">Your rights</Line>
            <Line to="makers">Example portfolios</Line>
            <Line to="/licensing">Artist listings</Line>
          </div>
        </div>
        <Earnings />
      </section>
    </>
  );
}
export function Protection() {
  const { s, save } = useDesk(),
    [sent, done] = useState(false);
  return (
    <section className="ss-wrap ss-section">
      <Intro tag="Artist protection" title="Who can use my work?">
        <p>
          You choose the terms. Buyers need a specific agreement before they can
          make anything.
        </p>
      </Intro>
      <div className="ss-split">
        <div className="ss-faq">
          {[
            [
              "What do I keep?",
              "You keep your rights in the artwork. Make sure every contributor and anyone responsible for a traditional design agrees to the use. Publishing a drawing cannot give one person ownership of a whole tradition.",
            ],
            [
              "Who sees my file?",
              "Practice images stay in this browser. Anyone who shares your browser profile may see them. Shared listings show small, marked previews. A visible preview can still be copied.",
            ],
            [
              "What does a buyer get?",
              "After payment for a real run, the buyer and assigned workshop can download full print files. Your exact uploaded file stays out unless you choose to include it for an unchanged print. A print file can still reproduce the design.",
            ],
            [
              "Can a buyer change it?",
              "Decide separately on colour changes and combining designs. Agree on the quantity, territory, credit and fee before each run. Your practice choices do not transfer to shared listings.",
            ],
            [
              "Does this train AI?",
              "This demo processes your photo on your device and never trains AI. The shared artist form has a separate choice about future training. Leave it off unless you agree.",
            ],
            [
              "How do I get paid?",
              "Agree the fee and each contributor’s share. On a shared order the operator records payment and then the transfer to each maker. Check the amount you actually receive.",
            ],
            [
              "Can I change my mind?",
              "Withdraw a listing in your artist desk to stop new offers. Review active agreements separately with the buyer. Keep copies of your approvals and payment records.",
            ],
            [
              "What if someone copies my design?",
              "Save the page, date, screenshots and your original evidence. Contact the operator of the shared installation privately. Ask them to pause new orders and arrange a review. Do not put private originals in a public report.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <form
          className="ss-form"
          onSubmit={(e) => {
            e.preventDefault();
            const msg = String(
              new FormData(e.currentTarget).get("message"),
            ).trim();
            if (msg) {
              save({ reports: [msg, ...s.reports] });
              done(true);
              e.currentTarget.reset();
            }
          }}
        >
          <h3>Report a concern</h3>
          <Notice>
            Prepare a private note. This saves on your device only. Send your
            note separately to the person running the site.
          </Notice>
          <label>
            Which design and what happened?
            <textarea name="message" maxLength={600} required />
          </label>
          <button className="ss-go">Save report draft</button>
          {sent && (
            <p role="status">Saved in your artist desk. No report was sent.</p>
          )}
          <Line to="desk">Open artist desk</Line>
        </form>
      </div>
    </section>
  );
}
function blank(): Draft {
  return {
    id: uid(),
    name: "",
    bio: "",
    place: "",
    craft: "",
    title: "",
    src: "",
    fee: 1000,
    rights: Object.fromEntries(keys.map((k) => [k, false])) as Rights,
    status: "Draft",
  };
}
export function Join({ id }: { id: string }) {
  const { s, save, notify } = useDesk();
  const [lang, language] = useState("English"),
    bm = lang === "Bahasa Melayu",
    t = (a: string, b: string) => (bm ? b : a);
  const [step, next] = useState(0),
    [d, set] = useState<Draft>(
      () =>
        s.drafts.find((x) => x.id === id) || {
          ...blank(),
          src: id === "photo" ? s.photo?.src || "" : "",
        },
    );
  const [accepted, agree] = useState(false),
    [busy, wait] = useState(false);
  const patch = (v: Partial<Draft>) => set({ ...d, ...v });
  const commit = (status: Draft["status"]) =>
    save({
      drafts: [{ ...d, status }, ...s.drafts.filter((x) => x.id !== d.id)],
    });
  const labels = [
    t("Your profile", "Profil anda"),
    t("Your artwork", "Karya anda"),
    t("Permissions & fee", "Kebenaran dan harga"),
    t("Review your listing", "Semak karya anda"),
  ];
  const ready = d.rights.display && d.rights.sell;
  return (
    <section className="ss-wrap ss-section" lang={bm ? "ms" : "en"}>
      <Switch
        label="Language"
        choices={["English", "Bahasa Melayu"]}
        value={lang}
        onChange={language}
      />
      <Intro
        tag={
          t("Artist sign-up", "Pendaftaran artis") +
          " / 0" +
          (step + 1) +
          " — 04"
        }
        title={labels[step]}
      />
      <p className="ss-note">
        {t(
          "Practice on this device only. Use a sample or your own work. No account or public listing will be created.",
          "Latihan di peranti ini sahaja. Gunakan contoh atau karya sendiri. Tiada akaun atau senarai awam akan dibuat.",
        )}
      </p>
      <div className="ss-split ss-detail">
        <form
          className="ss-form"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (step < 3) {
              commit("Draft");
              next(step + 1);
              return;
            }
            if (ready && accepted) {
              commit("In review");
              location.hash = "desk";
            }
          }}
        >
          {step === 0 && (
            <>
              <label>
                {t("Artist or group name", "Nama artis atau kumpulan")}
                <input
                  required
                  maxLength={60}
                  value={d.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </label>
              <label>
                {t("Place", "Tempat")}
                <input
                  required
                  maxLength={60}
                  value={d.place}
                  onChange={(e) => patch({ place: e.target.value })}
                />
              </label>
              <label>
                {t("How do you make the work?", "Teknik kraf")}
                <input
                  required
                  maxLength={80}
                  placeholder="Batik, songket…"
                  value={d.craft}
                  onChange={(e) => patch({ craft: e.target.value })}
                />
              </label>
              <label>
                {t("Tell your story", "Ceritakan kisah anda")}
                <textarea
                  required
                  maxLength={480}
                  value={d.bio}
                  onChange={(e) => patch({ bio: e.target.value })}
                />
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <label>
                {t("Artwork name", "Nama karya")}
                <input
                  required
                  maxLength={64}
                  value={d.title}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <PhotoField onReady={(src) => patch({ src })}>
                {t("Add a photo", "Tambah foto")}
              </PhotoField>
              <button
                type="button"
                className="ss-link"
                onClick={() => patch({ src: pieces[0].src })}
              >
                {t("Use a sample drawing", "Guna contoh")}
              </button>
              {s.photo && s.edits.photo && (
                <button
                  className="ss-link"
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    wait(true);
                    try {
                      const src = paint(
                        await planes(photoPiece(s.photo!)),
                        s.edits.photo,
                      ).canvas.toDataURL("image/webp", 0.96);
                      patch({ src });
                    } catch {
                      notify("Reopen the photo and try again.");
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  {t(
                    "Use the colours I edited",
                    "Gunakan warna yang saya ubah",
                  )}
                </button>
              )}
              <small>
                {t(
                  "Check the preview for missing details before continuing.",
                  "Semak butiran karya sebelum meneruskan.",
                )}
              </small>
            </>
          )}
          {step === 2 && (
            <>
              <label>
                {t("Price for one run (RM)", "Harga untuk satu lesen (RM)")}
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  step=".01"
                  required
                  value={d.fee || ""}
                  onChange={(e) => patch({ fee: +e.target.value })}
                />
              </label>
              <p>
                {t("Your share after 15%", "Bahagian anda selepas 15%")} ·{" "}
                {rm(d.fee - cut(d.fee))}
              </p>
              {keys.map((k, i) => (
                <label key={k} className="ss-tick">
                  <input
                    type="checkbox"
                    checked={d.rights[k]}
                    onChange={(e) =>
                      patch({
                        rights: {
                          ...d.rights,
                          [k]: e.target.checked,
                          ...(e.target.checked && k === "exclusive"
                            ? { mix: false }
                            : e.target.checked && k === "mix"
                              ? { exclusive: false }
                              : {}),
                        },
                      })
                    }
                  />
                  {bm ? bmFlags[i] : flags[k]}
                </label>
              ))}
              <small>
                {t(
                  "Sharing and selling are optional. Leave either off to keep a private draft.",
                  "Anda boleh simpan draf tanpa memberi kebenaran untuk paparan atau jualan.",
                )}
              </small>
            </>
          )}
          {step === 3 && (
            <>
              <h3>{d.title}</h3>
              <p>
                {d.name} · {d.place} · {d.craft}
              </p>
              <p>{d.bio}</p>
              <div className="ss-list">
                {keys.map((k, i) => (
                  <div key={k}>
                    {bm ? bmFlags[i] : flags[k]}{" "}
                    <b>{d.rights[k] ? t("Yes", "Ya") : t("No", "Tidak")}</b>
                  </div>
                ))}
              </div>
              <p>
                {rm(d.fee)} · {t("You keep", "Anda terima")}{" "}
                {rm(d.fee - cut(d.fee))}
              </p>
              {ready ? (
                <label className="ss-tick">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => agree(e.target.checked)}
                  />
                  {t(
                    "I have permission for this example and accept the terms above.",
                    "Saya ada kebenaran dan bersetuju dengan syarat di atas.",
                  )}
                </label>
              ) : (
                <p>
                  {t(
                    "Private draft. A listing needs permission to display and sell.",
                    "Draf peribadi. Kebenaran paparan dan jualan diperlukan.",
                  )}
                </p>
              )}
            </>
          )}
          <div className="ss-actions">
            {step > 0 && (
              <button
                className="ss-link"
                type="button"
                onClick={() => {
                  next(step - 1);
                  agree(false);
                }}
              >
                {t("Back", "Kembali")}
              </button>
            )}
            {(step < 3 || ready) && (
              <button
                className="ss-go"
                disabled={
                  busy || (step === 1 && !d.src) || (step === 3 && !accepted)
                }
              >
                {step === 3
                  ? t(
                      "Submit for practice review",
                      "Hantar untuk semakan latihan",
                    )
                  : t("Continue", "Teruskan")}{" "}
                <ArrowRight size={16} />
              </button>
            )}
            <button
              type="button"
              className="ss-link"
              onClick={() => {
                commit("Draft");
                location.hash = "desk";
              }}
            >
              {t("Save draft", "Simpan draf")}
            </button>
          </div>
        </form>
        <div>
          {d.src ? (
            <div className="ss-proof">
              <img src={d.src} alt={d.title || "Preview"} />
              <span>SEASIGN · {t("Private proof", "Pratonton peribadi")}</span>
            </div>
          ) : (
            <img className="ss-portrait" src={image("maker")} alt="Batik" />
          )}
          {step === 3 && <Earnings initial={d.fee} malay={bm} />}
        </div>
      </div>
    </section>
  );
}

export function ArtistDesk() {
  const { s, save } = useDesk();
  const charges = s.orders.map((o) => ({
    o,
    amount:
      (o.stage >= 2 ? 100 * o.items.length : 0) +
      (o.stage === 6 ? totals(o.items).artist : 0),
  }));
  const sum = charges.reduce((n, x) => n + x.amount, 0);
  const pending = charges.reduce(
    (n, x) => n + (x.o.stage === 5 ? totals(x.o.items).artist : 0),
    0,
  );
  function state(d: Draft, status: Draft["status"]) {
    save({
      drafts: s.drafts.map((x) => (x.id !== d.id ? x : { ...x, status })),
    });
  }
  return (
    <section className="ss-wrap ss-section">
      <Intro tag="My workspace" title="Artist desk" />
      <Notice>
        Profiles and reviews stay here. Payments below belong to the example
        artists in your practice orders. They are not your real income.
      </Notice>
      <div className="ss-actions">
        <Go to="join">Add artwork</Go>
        <Line to="protection">Report a concern</Line>
        <a href={pageHref("/licensing")} className="ss-text">
          Account sign-in <ArrowUpRight size={17} />
        </a>
      </div>
      <div className="ss-stats">
        {[
          ["My artworks", s.drafts.length],
          [
            "Awaiting review",
            s.drafts.filter((d) => d.status === "In review").length,
          ],
          ["Active licences", s.orders.filter((o) => o.stage === 6).length],
          ["Pending payments", rm(pending)],
          ["Total earnings", rm(sum)],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <h2>My artworks</h2>
      {!s.drafts.length && (
        <p>
          Add a sample drawing and choose its price and permissions to see how
          review works.
        </p>
      )}
      {s.drafts.map((d) => (
        <article key={d.id} className="ss-draft">
          <div>
            {d.src && (
              <div className="ss-proof">
                <img src={d.src} alt={d.title} />
                <span>SEASIGN</span>
              </div>
            )}
          </div>
          <div>
            <h3>
              {d.title || "Untitled"} · {d.status}
            </h3>
            <p>
              {d.name} / {d.craft} / {d.place}
            </p>
            <p>{d.bio}</p>
            <p>
              {rm(d.fee)} · You keep {rm(d.fee - cut(d.fee))}
            </p>
            <details>
              <summary>What’s allowed</summary>
              {keys.map((k) => (
                <p key={k}>
                  {flags[k]} · {d.rights[k] ? "Yes" : "No"}
                </p>
              ))}
            </details>
            <div className="ss-actions">
              {d.status === "In review" && (
                <button className="ss-out" onClick={() => state(d, "Approved")}>
                  Approve as practice reviewer
                </button>
              )}
              {d.status === "In review" && (
                <button className="ss-link" onClick={() => state(d, "Draft")}>
                  Send back for changes
                </button>
              )}
              {d.status === "Approved" || d.status === "In review" ? (
                <button
                  className="ss-link"
                  onClick={() => state(d, "Withdrawn")}
                >
                  Withdraw
                </button>
              ) : (
                <Line to={"join/" + d.id}>Edit draft</Line>
              )}
              <button
                className="ss-link"
                onClick={() => {
                  if (confirm("Delete this local artwork?"))
                    save({ drafts: s.drafts.filter((x) => x.id !== d.id) });
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </article>
      ))}
      <div className="ss-split ss-detail">
        <div>
          <h2>Requests & payments</h2>
          {!charges.length && (
            <p>
              Try a buyer request to see where a design is used, the amount paid
              and the next step.
            </p>
          )}
          {charges.map(({ o, amount }) => (
            <div className="ss-entry" key={o.id}>
              <Line to={"orders/" + o.id}>
                {o.buyer} · {stageNames[o.stage]}
              </Line>
              <p>
                {o.created} · {o.region} · {o.use} · {o.units} per print
              </p>
              {o.items.map((e) => {
                const p = pieces.find((x) => x.id === e.id)!;
                return (
                  <small key={e.id}>
                    {p.artist} / {p.name} ·{" "}
                    {rm(
                      (o.stage >= 2 ? 100 : 0) +
                        (o.stage === 6 ? p.fee - cut(p.fee) : 0),
                    )}{" "}
                  </small>
                );
              })}
              <p>Artist payments · {rm(amount)}</p>
            </div>
          ))}
          <Line to="designs">Try a buyer request</Line>
          {s.reports.length > 0 && (
            <>
              <h3>Report drafts</h3>
              {s.reports.map((r, i) => (
                <div key={i}>
                  <p>{r}</p>
                  <button
                    className="ss-link"
                    onClick={() =>
                      save({ reports: s.reports.filter((_, j) => j !== i) })
                    }
                  >
                    Delete note
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
        <Earnings />
      </div>
    </section>
  );
}
