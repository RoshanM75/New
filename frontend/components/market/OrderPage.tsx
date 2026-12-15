"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, RefreshCw } from "lucide-react";
import {
  field,
  market,
  money,
  stages,
  type Member,
  type Order,
} from "@/lib/market";
import { methodNames, errorText } from "@/lib/api";
import { pagesEdition } from "@/lib/site";
import Header from "../Header";
import { OrderRecord } from "./BuyerDesk";
import { AccountDialog, TaskForm } from "./Forms";
import { ShareLink } from "./Showcase";

function secret() {
  const fragment = window.location.hash.slice(1);
  return /^[a-f0-9]{64}$/.test(fragment) ? fragment : null;
}

function instruction(o: Order) {
  if (o.state === "declined")
    return o.declined || "The desk could not accept this brief.";
  if (o.state === "cancelled")
    return "The licence has been cancelled. Production files are unavailable.";
  if (o.state === "requested")
    return o.role === "operator"
      ? "Check the brief, assign a workshop and issue a proof."
      : "The licensing desk will review this run. Return to this page to check for a proof.";
  if (o.state === "draft" && o.role === "operator")
    return "Send the approval link to the buyer. They can select a colourway and sign on their phone.";
  if (o.state === "draft")
    return o.role === "artist" || o.role === "workshop"
      ? "The buyer is reviewing the colourway and production brief."
      : "Open the proof or send its approval link to your team. One person signs the chosen colourway.";
  if (o.state === "invoiced")
    return o.role === "operator"
      ? "Send the invoice manually and record the payment once it clears."
      : "Proof approved. The licensing desk handles invoicing directly. Production files unlock after payment clears.";
  if (o.sample === "revise")
    return "The latest fabric sample needs revision. Agree on the changes with the workshop.";
  if (o.sample === "accepted") return "The physical sample has been accepted.";
  if (o.role === "guest")
    return "The licence is paid. Attach this order to a buyer account to download the production files.";
  return o.role === "artist"
    ? "The licence is paid. Your allocation appears in your desk."
    : "Download the licensed files and record the workshop sample below.";
}

export default function OrderPage({ id }: { id: string }) {
  const [order, set] = useState<Order>(),
    [member, account] = useState<Member | null>(null),
    [error, fail] = useState(""),
    [login, signIn] = useState(false);
  const path = "/orders/" + encodeURIComponent(id);
  const refresh = useCallback(async () => {
    try {
      const session = await market<{ member: Member | null }>("/session");
      account(session.member);
      const result = await market<Order>(path + "/open", { secret: secret() });
      set(result);
      fail("");
    } catch (e) {
      fail(errorText(e));
      set(undefined);
    }
  }, [path]);
  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  const review = order?.approval_code || order?.sheet?.share_code;
  const proof = review ? "/licensing/review/" + review : "";
  const step = order
    ? order.state === "paid"
      ? order.sample === "accepted"
        ? 4
        : 3
      : order.state === "invoiced"
        ? 2
        : order.state === "draft"
          ? 1
          : 0
    : 0;
  return (
    <>
      <Header section="licensing" />
      <main className="market-shell order-page">
        <div className="folio-tools">
          <Link className="textlink" href="/licensing?desk=1">
            My desk <ArrowUpRight size={15} />
          </Link>
          <button className="textlink" onClick={refresh}>
            <RefreshCw size={14} />
            Refresh status
          </button>
        </div>
        {pagesEdition && (
          <p className="notice">
            This practice order stays in this browser. No request or invoice has
            been sent to a business.
          </p>
        )}
        {error ? (
          <div className="notice" role="alert">
            {error}{" "}
            {!member && <button onClick={() => signIn(true)}>Sign in</button>}
          </div>
        ) : !order ? (
          <div className="skeleton" aria-label="Loading order" />
        ) : (
          <>
            <div className="eyebrow">
              Order BF-{id.slice(0, 8).toUpperCase()} · {stages[order.state]}
            </div>
            <h1>{order.brief.project}</h1>
            <p>
              {order.title} · {order.brief.units} units ·{" "}
              {money(order.total_minor)} design licence
            </p>
            {!["declined", "cancelled"].includes(order.state) && (
              <ol className="order-steps">
                {[
                  "Request",
                  "Proof approval",
                  "Manual invoice",
                  "Production",
                  "Sample accepted",
                ].map((s, i) => (
                  <li
                    key={s}
                    aria-current={step === i ? "step" : undefined}
                    data-done={i < step || step === 4}
                  >
                    <span>
                      {i < step || step === 4 ? <Check size={13} /> : i + 1}
                    </span>
                    {s}
                  </li>
                ))}
              </ol>
            )}
            <section className="order-intro">
              <div>
                <div className="eyebrow">Next step</div>
                <h2>{instruction(order)}</h2>
                {proof &&
                  order.state !== "cancelled" &&
                  order.role !== "workshop" && (
                    <div className="proof-share">
                      <Link className="button dark" href={proof}>
                        Open proof <ArrowUpRight size={15} />
                      </Link>
                      {!pagesEdition && (
                        <ShareLink
                          href={proof}
                          label="Copy team approval link"
                        />
                      )}
                      {order.state === "draft" && (
                        <small>
                          {pagesEdition
                            ? "Open the proof to download a portable buyer sheet."
                            : "Anyone with the team link can approve the proof."}
                        </small>
                      )}
                    </div>
                  )}
                {order.role === "guest" && (
                  <div className="guest-access">
                    <p>
                      {pagesEdition
                        ? "Bookmark this link in this browser."
                        : "Save this private link. Anyone who has it can open and claim this order. Share only the separate proof with your team."}
                    </p>
                    <ShareLink
                      label="Copy private order link"
                      allowShare={false}
                    />
                    {member?.role === "buyer" ? (
                      <TaskForm
                        compact
                        label={"Attach to @" + member.handle}
                        run={async () => {
                          await market(path + "/claim", { secret: secret() });
                          window.history.replaceState(
                            window.history.state,
                            "",
                            window.location.href.split("#")[0],
                          );
                          await refresh();
                        }}
                      />
                    ) : !member ? (
                      <button className="textlink" onClick={() => signIn(true)}>
                        Sign in or create a buyer account{" "}
                        <ArrowUpRight size={14} />
                      </button>
                    ) : (
                      <small>
                        Sign in with a buyer account to attach this order.
                      </small>
                    )}
                  </div>
                )}
              </div>
              <div className="order-facts">
                <h3>Production brief</h3>
                <dl>
                  <dt>Product</dt>
                  <dd>{order.brief.use}</dd>
                  <dt>Territory</dt>
                  <dd>{order.brief.territory}</dd>
                  <dt>Production</dt>
                  <dd>{methodNames[order.brief.method]}</dd>
                  <dt>Scale</dt>
                  <dd>{order.brief.scale_mm} mm</dd>
                  <dt>Garment</dt>
                  <dd>{order.brief.garment}</dd>
                  {order.role === "operator" && (
                    <>
                      <dt>Contact</dt>
                      <dd>{order.contact}</dd>
                      <dt>Email</dt>
                      <dd>{order.email}</dd>
                    </>
                  )}
                  {order.sheet?.workshop && (
                    <>
                      <dt>Workshop</dt>
                      <dd>@{order.sheet.workshop}</dd>
                    </>
                  )}
                </dl>
              </div>
            </section>
            {order.role === "operator" && order.state === "requested" && (
              <section className="order-review">
                <TaskForm
                  label="Issue approval proof"
                  run={async (d) => {
                    await market(path + "/issue", {
                      workshop: field(d, "workshop") || null,
                    });
                    await refresh();
                  }}
                >
                  <label>
                    Workshop handle
                    <input
                      name="workshop"
                      placeholder="Registered workshop"
                      maxLength={40}
                      required
                    />
                  </label>
                  <small>
                    Prepare the proof at {money(order.total_minor)} under the
                    approved licence terms. Send its link to the buyer manually.
                  </small>
                </TaskForm>
                <details>
                  <summary>Decline this request</summary>
                  <TaskForm
                    label="Confirm decline"
                    run={async (d) => {
                      await market(path + "/decline", {
                        reason: field(d, "reason"),
                      });
                      await refresh();
                    }}
                  >
                    <label>
                      Reason for the buyer
                      <input name="reason" required maxLength={120} />
                    </label>
                  </TaskForm>
                </details>
              </section>
            )}
            {order.sheet && member && (
              <OrderRecord
                showProofActions={false}
                sheet={order.sheet}
                member={member}
                refresh={refresh}
              />
            )}
          </>
        )}
      </main>
      {login && (
        <AccountDialog
          buyerDefault
          close={() => signIn(false)}
          done={() => {
            signIn(false);
            void refresh();
          }}
        />
      )}
    </>
  );
}
