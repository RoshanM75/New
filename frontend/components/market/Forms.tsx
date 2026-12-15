"use client";
import { pagesEdition } from "@/lib/site";
import { useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { errorText } from "@/lib/api";
import { field, market, type Member } from "@/lib/market";
import Dialog from "../Dialog";

export function TaskForm({
  children,
  label,
  run,
  compact = false,
}: {
  children?: ReactNode;
  label: string;
  run: (data: FormData) => Promise<void>;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className={compact ? "market-form compact" : "market-form"}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          await run(data);
        } catch (err) {
          setError(errorText(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        {children}
        <button
          className={"button " + (compact ? "outline" : "dark")}
          type="submit"
        >
          {busy && <LoaderCircle size={15} className="spin" />} {label}
        </button>
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function AccountDialog({
  close,
  done,
  buyerDefault = false,
}: {
  buyerDefault?: boolean;
  close: () => void;
  done: (member: Member) => void;
}) {
  const [register, setRegister] = useState(false);
  return (
    <Dialog
      title={register ? "Create an account" : "Sign in to the licensing desk"}
      onClose={close}
    >
      <div className="market-modal">
        <div className="market-tabs" aria-label="Account action">
          <button aria-pressed={!register} onClick={() => setRegister(false)}>
            Sign in
          </button>
          <button aria-pressed={register} onClick={() => setRegister(true)}>
            Create account
          </button>
        </div>
        <TaskForm
          key={String(register)}
          label={register ? "Create account" : "Sign in"}
          run={async (data) => {
            const body = {
              handle: field(data, "handle"),
              password: String(data.get("password")),
            };
            const localOperator =
              register && pagesEdition && field(data, "role") === "operator";
            done(
              await market<Member>(
                localOperator
                  ? "/local-operator"
                  : register
                    ? "/register"
                    : "/login",
                register
                  ? {
                      ...body,
                      name: field(data, "name"),
                      ...(localOperator ? {} : { role: field(data, "role") }),
                    }
                  : body,
              ),
            );
          }}
        >
          {register && (
            <>
              <label>
                Display name
                <input name="name" maxLength={120} required />
              </label>
              <label>
                Account type
                <select
                  name="role"
                  defaultValue={buyerDefault ? "buyer" : "artist"}
                >
                  <option value="artist">Artist or cooperative</option>
                  <option value="buyer">Buyer or uniform supplier</option>
                  <option value="workshop">Production workshop</option>
                  {pagesEdition && (
                    <option value="operator">Operator for this browser</option>
                  )}
                </select>
              </label>
            </>
          )}
          <label>
            Account handle
            <input
              name="handle"
              required
              minLength={3}
              maxLength={40}
              pattern="[a-z0-9][a-z0-9_\-]{2,39}"
              autoCapitalize="none"
              autoComplete="username"
            />
            {register && (
              <small>
                Use lowercase letters, numbers, hyphens or underscores.
              </small>
            )}
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              minLength={10}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
        </TaskForm>
      </div>
    </Dialog>
  );
}
