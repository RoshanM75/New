import { it, expect } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { randomUUID } from "node:crypto";
import Licensing from "@/components/market/Licensing";
import ApprovalSheet from "@/components/market/ApprovalSheet";
import { market } from "@/lib/market";
import { useTestLedger } from "./testLedger";

const operatorPassword = randomUUID();
useTestLedger(operatorPassword);
const password = "private-test-passphrase";
const sample =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="#827057"/><circle cx="30" cy="24" r="12" fill="#cccc99"/></svg>';
function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
async function mountDesk() {
  cleanup();
  render(<Licensing />);
  await screen.findByRole("heading", { name: "Available artwork" });
  fireEvent.click(screen.getByRole("button", { name: "My desk" }));
}
async function signIn(handle: string, pass = password) {
  await market("/login", { handle, password: pass });
  await mountDesk();
}

it("uploads a private original, approves a colourway and releases its licence and earnings", async () => {
  const user = userEvent.setup();
  render(<Licensing />);
  await screen.findByRole("heading", { name: "Available artwork" });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  set(/Display name/, "Studio maker");
  set(/Account handle/, "studio-maker");
  set(/Password/, password);
  fireEvent.click(
    screen.getByRole("dialog").querySelector("button[type=submit]")!,
  );
  await screen.findByRole("button", { name: "Upload collection" });
  fireEvent.click(screen.getByRole("button", { name: "Upload collection" }));
  await user.upload(
    screen.getByLabelText(/Original artwork/),
    new File([sample], "Garden.svg", { type: "image/svg+xml" }),
  );
  set(/^Collection$/, "Garden folio");
  set(/Regional origin/, "Kelantan");
  set(/Design licence fee/, "200");
  set(/Rights holder/, "Creator-owned design");
  fireEvent.click(screen.getByLabelText(/Allow buyers to recolour/));
  fireEvent.click(screen.getByLabelText(/I can license/));
  fireEvent.click(screen.getByRole("button", { name: "Save private drafts" }));
  await screen.findByRole("heading", { name: "Garden" }, { timeout: 5000 });
  fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
  await screen.findByText(/Garden folio · review/i, {}, { timeout: 15000 });
  await signIn("qa-operator", operatorPassword);
  set(/Review note/, "Approved for this pilot");
  const clearance = screen.queryByLabelText(
    /Custodian or exclusive rights reference/,
  );
  if (clearance)
    fireEvent.change(clearance, { target: { value: "Signed maker approval" } });
  fireEvent.click(
    screen.getByRole("button", { name: "Record catalogue decision" }),
  );
  await screen.findByText("All submitted works have been reviewed.");
  await market("/register", {
    handle: "supplier",
    name: "Uniform supplier",
    role: "buyer",
    password,
  });
  cleanup();
  render(<Licensing />);
  fireEvent.click(await screen.findByRole("button", { name: /^Select$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Prepare buyer sheet" }));
  set(/Client or project/, "Hotel uniforms");
  set(/Licensed use/, "Staff shirts");
  set(/Territory/, "Malaysia");
  fireEvent.click(
    screen.getByRole("button", { name: "Create approval sheet" }),
  );
  const route = (
    await screen.findByRole(
      "link",
      { name: "Open buyer sheet" },
      { timeout: 15000 },
    )
  ).getAttribute("href")!;
  expect(
    screen.queryByRole("link", { name: "Download production bundle" }),
  ).toBeNull();
  const token = route.split("/").pop()!;
  await market("/logout", {});
  cleanup();
  render(<ApprovalSheet code={token} />);
  fireEvent.click(await screen.findByLabelText("Select Indigo"));
  set(/Approver’s name/, "Client representative");
  fireEvent.click(screen.getByLabelText(/I approve this colourway/));
  fireEvent.click(screen.getByRole("button", { name: "Approve Indigo" }));
  await screen.findByRole("heading", { name: "Approval recorded" });
  await signIn("qa-operator", operatorPassword);
  set(/Cleared amount/, "200");
  set(/External payment reference/, "bank-test-001");
  const jobClearance = screen.queryByLabelText(
    /Custodian clearance for this use/,
  );
  if (jobClearance)
    fireEvent.change(jobClearance, {
      target: { value: "Approved for hotel uniforms" },
    });
  fireEvent.click(
    screen.getByRole("button", { name: "Record cleared payment" }),
  );
  await screen.findByRole("button", { name: "Record artist transfer" });
  set(/Transferred amount/, "170");
  set(/Transfer reference/, "maker-transfer-001");
  fireEvent.click(
    screen.getByRole("button", { name: "Record artist transfer" }),
  );
  await screen.findByText("Paid · maker-transfer-001");
  await signIn("studio-maker");
  await screen.findByText("Paid · maker-transfer-001");
  expect(screen.getByText(/Staff shirts · 300 units/)).toBeTruthy();
  await signIn("supplier");
  const download = await screen.findByRole("link", {
    name: "Download production bundle",
  });
  const response = await fetch(download.getAttribute("href")!);
  expect(response.status).toBe(200);
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
});
