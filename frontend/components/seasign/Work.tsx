import { useState, useMemo } from "react";
import { ArrowRight, Plus, Copy, Trash2 } from "lucide-react";
import {
  fresh,
  find,
  stageNames,
  rm,
  totals,
  cut,
  uid,
  sharedBoard,
  photoPiece,
  type Order,
  type Board,
  type Piece,
  type Edit,
} from "./library";
import {
  useDesk,
  PhotoField,
  Notice,
  Line,
  Go,
  Grid,
  Intro,
  Chips,
} from "./common";
import { Garment } from "./Preview";
export function Boards({ shared }: { shared: string }) {
  const { s, save, notify } = useDesk(),
    [url, setUrl] = useState("");
  const imported = useMemo(() => sharedBoard(shared), [shared]);
  const b: Board =
    imported || s.boards.find((x) => x.id === s.active) || s.boards[0];
  const items = b.items.map(find).filter((x): x is Piece => !!x);
  const [colour, choose] = useState("#b04629");
  function update(delta: Partial<Board>) {
    setUrl("");
    save({
      boards: s.boards.map((x) => (x.id === b.id ? { ...b, ...delta } : x)),
    });
  }
  function add(board: Board) {
    save({ boards: [...s.boards, board], active: board.id });
    setUrl("");
    location.hash = "boards";
  }
  async function share() {
    const link = new URL(location.href);
    link.hash =
      "shared/" +
      encodeURIComponent(
        JSON.stringify({ name: b.name, items: b.items, palette: b.palette }),
      );
    setUrl(link.href);
    try {
      await navigator.clipboard.writeText(link.href);
      notify("Board link copied.");
    } catch {
      notify("Select and copy the link below.");
    }
  }
  if (shared && !imported)
    return (
      <div className="ss-wrap ss-section">
        <h2>This board link is incomplete.</h2>
        <Line to="boards">Open your boards</Line>
      </div>
    );
  return (
    <section className="ss-wrap ss-section">
      <Intro
        tag={imported ? "Shared board" : "My workspace / Boards"}
        title={imported ? b.name : "Moodboards"}
      >
        <p>
          {imported
            ? "Save a copy to change this selection."
            : "Save prints with the heart, then compare them here. Choose a board before adding more designs."}
        </p>
      </Intro>
      {!imported ? (
        <>
          <div className="ss-tabs">
            {s.boards.map((x) => (
              <button
                key={x.id}
                aria-pressed={b.id === x.id}
                onClick={() => {
                  save({ active: x.id });
                  setUrl("");
                }}
              >
                {x.name || "Untitled"}
              </button>
            ))}
            <button
              onClick={() =>
                add({
                  id: uid(),
                  name: "Board " + (s.boards.length + 1),
                  items: [],
                  palette: [],
                })
              }
            >
              <Plus size={16} />
              New board
            </button>
          </div>
          <div className="ss-fields">
            <label>
              Board name
              <input
                value={b.name}
                maxLength={50}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <PhotoField onReady={(ref) => update({ ref })}>
              Add a private reference
            </PhotoField>
            {s.boards.length > 1 && (
              <button
                className="ss-link"
                onClick={() => {
                  if (confirm("Delete this board?")) {
                    const boards = s.boards.filter((x) => x.id !== b.id);
                    save({ boards, active: boards[0].id });
                    setUrl("");
                  }
                }}
              >
                Delete board
              </button>
            )}
          </div>
          <div className="ss-actions">
            <label className="ss-inline">
              Palette{" "}
              <input
                type="color"
                value={colour}
                onChange={(e) => choose(e.target.value)}
              />
            </label>
            <button
              className="ss-link"
              disabled={b.palette.length >= 10 || b.palette.includes(colour)}
              onClick={() => update({ palette: [...b.palette, colour] })}
            >
              Add colour
            </button>
            {b.palette.map((c) => (
              <button
                key={c}
                className="ss-colour"
                style={{ background: c }}
                aria-label={"Remove " + c}
                onClick={() =>
                  update({ palette: b.palette.filter((x) => x !== c) })
                }
              />
            ))}
          </div>
          {b.ref && (
            <div className="ss-reference">
              <img src={b.ref} alt="Private reference" />
              <button
                className="ss-link"
                onClick={() => update({ ref: undefined })}
              >
                Remove reference
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <Chips colours={b.palette} />
          <button className="ss-go" onClick={() => add(imported)}>
            Save this board
          </button>
        </>
      )}
      {!items.length ? (
        <div className="ss-empty">
          <h2>Your first pick goes here.</h2>
          <Go to="designs">Find a design</Go>
        </div>
      ) : (
        <>
          <div className="ss-actions">
            <Go to={"quote/" + items.map((x) => x.id).join(",")}>
              Get a combined quote
            </Go>
            {!imported && (
              <button className="ss-out" onClick={share}>
                <Copy size={16} />
                Share board
              </button>
            )}
            <Line to="designs">Browse designs</Line>
          </div>
          {!imported && (
            <small>
              Links share the current name, studies and palette. Private images
              and order details stay here.
            </small>
          )}
          {url && (
            <input
              aria-label="Board link"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
          )}
          <Grid items={items} />
        </>
      )}
    </section>
  );
}
export function Projects() {
  const { s, save } = useDesk();
  return (
    <section className="ss-wrap ss-section">
      <Intro tag="My workspace" title="Saved projects">
        <p>
          Every saved version stays here. The studio also remembers your latest
          change for each print on this device.
        </p>
      </Intro>
      <div className="ss-actions">
        <Go to="studio">Open studio</Go>
        <Line to="boards">Moodboards</Line>
        <Line to="orders">Sample orders</Line>
        <Line to="/dashboard">Workshop projects</Line>
      </div>
      {!s.projects.length && (
        <p>
          Name your first design and press Save in the studio to see it here.
        </p>
      )}
      <div className="ss-grid">
        {s.projects.map((x) => {
          const p = x.photo ? photoPiece(x.photo) : find(x.edit.id);
          if (!p) return null;
          return (
            <div key={x.key}>
              <Garment p={p} edit={x.edit} />
              <h3>{x.name}</h3>
              <p>
                {x.edit.garment} · {x.edit.mm} mm
              </p>
              <div className="ss-row">
                <button
                  className="ss-link"
                  onClick={() => {
                    save({
                      photo: x.photo || s.photo,
                      edits: { ...s.edits, [p.id]: x.edit },
                    });
                    location.hash = "studio/" + p.id;
                  }}
                >
                  Reopen
                </button>
                <button
                  aria-label={"Delete " + x.name}
                  onClick={() => {
                    if (confirm("Delete this saved version?"))
                      save({
                        projects: s.projects.filter((y) => y.key !== x.key),
                      });
                  }}
                >
                  <Trash2 size={19} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Breakdown({ items }: { items: Edit[] }) {
  const sum = totals(items);
  return (
    <>
      <div className="ss-list">
        <div>
          Cloth sample · {items.length} × RM 400<b>{rm(sum.sample)}</b>
        </div>
        <div>
          One run per design<b>{rm(sum.rights)}</b>
        </div>
        <div>
          Arranging the run<b>{rm(sum.service)}</b>
        </div>
        <div>
          <b>Sample and design fees</b>
          <b>{rm(sum.total)}</b>
        </div>
      </div>
      <p>
        Each sample pays RM 100 for artist preparation, RM 200 for workshop work
        and RM 100 for arranging the sample. If you proceed, the artists receive
        another {rm(sum.artist)} after the 15% fee.
      </p>
      <small>
        Example prices. Fabric for the run, sewing, delivery and taxes are
        separate. Allow 10 working days for the sample and 4–6 weeks for
        production.
      </small>
    </>
  );
}
function Choices({ items }: { items: Edit[] }) {
  return (
    <div className="ss-order-items">
      {items.map((e) => {
        const p = find(e.id)!;
        return (
          <div key={p.id}>
            <Garment p={p} edit={e} />
            <div>
              <h3>{p.name}</h3>
              <p>
                {e.garment} · {e.mm} mm · {rm(p.fee)}
              </p>
              <Chips colours={e.inks} />
              <small>
                {p.artist} receives {rm(p.fee - cut(p.fee))} per run.{" "}
                {p.edit ? "Colours may change." : "Keep the original colours."}
                {!p.move && " Keep the shapes."}
              </small>
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function Quote({ list, previous }: { list: string; previous: string }) {
  const { s, save } = useDesk(),
    last = s.orders.find((x) => x.id === previous && x.stage === 6);
  const [items] = useState(
    () =>
      last?.items ||
      [...new Set(list.split(","))].flatMap((id) => {
        const p = find(id);
        return p ? [s.edits[id] || fresh(p)] : [];
      }),
  );
  if (!items.length) return <Orders id="" />;
  return (
    <section className="ss-wrap ss-section">
      <Intro
        tag="Buyer desk / Practice order"
        title={last ? "Order another run" : "Request a sample"}
      />
      <Notice>
        Use example details. This rehearsal stays on your device and won’t
        contact a real workshop.
      </Notice>
      <div className="ss-split ss-detail">
        <div>
          <Choices items={items} />
          <Breakdown items={items} />
        </div>
        <form
          className="ss-form"
          onSubmit={(ev) => {
            ev.preventDefault();
            const form = new FormData(ev.currentTarget);
            const order: Order = {
              items,
              id: uid(),
              units: Number(form.get("units")),
              buyer: String(form.get("buyer")).trim(),
              region: String(form.get("region")).trim(),
              use: String(form.get("use")).trim(),
              stage: 0,
              created: new Date().toLocaleDateString("en-GB"),
              previous: last?.id,
            };
            save({ orders: [order, ...s.orders] });
            location.hash = "orders/" + order.id;
          }}
        >
          {last && (
            <p>
              Based on your approved sample. Each new run needs fresh
              permission, a cloth check and a new fee.
            </p>
          )}
          <label>
            Collection name
            <input
              name="buyer"
              required
              pattern=".*\S.*"
              maxLength={70}
              defaultValue={last?.buyer || "Summer shirts"}
            />
          </label>
          <label>
            Pieces per design · up to 100
            <input
              type="number"
              name="units"
              required
              min={1}
              max={100}
              defaultValue={last?.units || 50}
            />
          </label>
          <label>
            Where will you sell it?
            <input
              required
              name="region"
              pattern=".*\S.*"
              maxLength={65}
              defaultValue={last?.region || "Malaysia"}
            />
          </label>
          <label>
            What will you make?
            <input
              required
              name="use"
              pattern=".*\S.*"
              maxLength={160}
              defaultValue={
                last?.use ||
                items
                  .map((x) => x.garment)
                  .filter((v, i, a) => a.indexOf(v) === i)
                  .join(", ")
              }
            />
          </label>
          <p>
            One non-exclusive run within six months. Credit each maker. Keep
            within the agreed quantity. No resale of files, mixing designs or AI
            training. Sample payment covers one test only.
          </p>
          <label className="ss-tick">
            <input type="checkbox" required />I have checked each design and the
            limits on its use.
          </label>
          <button className="ss-go">
            Send practice request <ArrowRight size={17} />
          </button>
        </form>
      </div>
    </section>
  );
}
const actions = [
  "Prepare a quote",
  "Pay for sample",
  "Review as workshop",
  "Approve sample",
  "Confirm production",
  "Simulate payment",
];
export function Orders({ id }: { id: string }) {
  const { s, save } = useDesk(),
    o = s.orders.find((x) => x.id === id);
  const [note, write] = useState("");
  const [accept, set] = useState(false);
  if (!o)
    return (
      <section className="ss-wrap ss-section">
        <Intro tag="My workspace" title="Sample orders" />
        <Notice />
        {!s.orders.length && (
          <p>
            Start with a design you like. Choose a garment and request a
            practice sample to see how an order works.
          </p>
        )}
        <div className="ss-list">
          {s.orders.map((x) => (
            <a href={"#orders/" + x.id} key={x.id}>
              <b>{x.buyer}</b>
              {x.units} pieces per design · {x.created}
              <span>{stageNames[x.stage]} →</span>
            </a>
          ))}
        </div>
        <Go to="designs">Choose a design</Go>
      </section>
    );
  const sum = totals(o.items);
  function progress(patch: Partial<Order>) {
    save({
      orders: s.orders.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    });
    set(false);
    write("");
  }
  return (
    <section className="ss-wrap ss-section">
      <Line to="orders">All practice orders</Line>
      <Intro tag={"Practice / " + o.id} title={o.buyer} />
      <Notice>
        This walks you through the roles of buyer and workshop. No money moves,
        no rights are granted and no physical sample will arrive.
      </Notice>
      <div className="ss-split ss-detail">
        <div>
          <Choices items={o.items} />
          <p>
            {o.units} pieces per print · {o.region} · {o.use}
          </p>
          <Breakdown items={o.items} />
        </div>
        <div>
          <span className="ss-small">Step {o.stage + 1} / 7</span>
          <h2>{stageNames[o.stage]}</h2>
          {o.previous && (
            <a className="ss-link" href={"#orders/" + o.previous}>
              Previous order ↗
            </a>
          )}
          <p>
            {
              [
                "Play the workshop’s part. Check the design, quantity and use before offering the example price.",
                "The sample covers one test for each print. The artist keeps the source file.",
                "Check the scale, colours and places where the print meets a seam. On a live order the workshop would supply a real swatch.",
                "Compare the workshop’s sample with the design you picked. Ask for a change if a line has disappeared.",
                "Confirm one run within six months. Credit the makers. Another run requires new permission.",
                "The sample is covered. The remaining licence and service fees are " +
                  rm(sum.rights + sum.service) +
                  ".",
                "Your simulated order is complete. The agreed artwork and payment split are recorded below.",
              ][o.stage]
            }
          </p>
          {o.revision && <p>Buyer’s request · {o.revision}</p>}
          {o.note && <p>Workshop note · {o.note}</p>}
          {o.stage === 2 && (
            <label>
              Workshop note
              <input
                value={note}
                onChange={(e) => write(e.target.value)}
                maxLength={180}
                placeholder="For example, the fine lines stayed visible."
              />
            </label>
          )}
          {o.stage === 3 && (
            <details>
              <summary>Ask the workshop to revise</summary>
              <label>
                What should change?
                <input
                  value={note}
                  maxLength={180}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <button
                className="ss-out"
                disabled={!note.trim()}
                onClick={() => progress({ stage: 2, revision: note, note: "" })}
              >
                Return for changes
              </button>
            </details>
          )}
          {o.stage > 1 && o.stage < 5 && (
            <label className="ss-tick">
              <input
                type="checkbox"
                checked={accept}
                onChange={(e) => set(e.target.checked)}
              />
              {o.stage === 2
                ? "I checked the print as the example workshop."
                : o.stage === 3
                  ? "I accept this sample as the example buyer."
                  : "I confirm the agreed run and credit."}
            </label>
          )}
          {o.stage < 6 ? (
            <button
              className="ss-go"
              disabled={
                (o.stage > 1 && o.stage < 5 && !accept) ||
                (o.stage === 2 && !note.trim())
              }
              onClick={() =>
                progress({
                  stage: o.stage + 1,
                  ...(o.stage === 2 ? { note } : {}),
                  ...(o.stage === 3 ? { approve: true } : {}),
                })
              }
            >
              {actions[o.stage]} {o.stage === 1 && rm(sum.sample)}{" "}
              <ArrowRight size={17} />
            </button>
          ) : (
            <>
              <div className="ss-list">
                <div>
                  Artists including preparation{" "}
                  <b>{rm(sum.artist + 100 * o.items.length)}</b>
                </div>
                <div>
                  Workshop samples<b>{rm(200 * o.items.length)}</b>
                </div>
                <div>
                  SEASIGN fees
                  <b>{rm(sum.total - sum.artist - 300 * o.items.length)}</b>
                </div>
              </div>
              <Go
                to={"quote/" + o.items.map((x) => x.id).join(",") + "/" + o.id}
              >
                Order another run
              </Go>
            </>
          )}
          <ol className="ss-stages">
            {stageNames.map((n, i) => (
              <li key={n} aria-current={i === o.stage ? "step" : undefined}>
                {i <= o.stage ? "✓" : "○"}　{n}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
