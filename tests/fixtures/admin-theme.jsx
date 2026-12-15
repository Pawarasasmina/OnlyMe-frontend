import "../../src/index.css";
import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "../../src/context/AuthContext";
import AdminLayout from "../../src/layouts/AdminLayout";
import AdminDashboard from "../../src/pages/admin/AdminDashboard";
import { useAdminDialog } from "../../src/components/admin/AdminDialogProvider";
import VerificationDecisionModal from "../../src/components/admin/VerificationDecisionModal";
import ContentDecisionModal from "../../src/components/admin/ContentDecisionModal";
import AdminModal from "../../src/components/admin/AdminModal";
import AdminSelect from "../../src/components/admin/AdminSelect";
const pageName = new URLSearchParams(window.location.search).get("page");
const pages = import.meta.glob("../../src/pages/admin/*.jsx");
const SelectedPage = pageName ? React.lazy(pages[`../../src/pages/admin/${pageName}.jsx`]) : null;

function ControlReview() {
  const [status, setStatus] = React.useState("PENDING");
  const [submitted, setSubmitted] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  return <div className="space-y-6"><h1>Control review</h1><label className="block">Controlled status<AdminSelect name="controlled" value={status} onChange={event => setStatus(event.target.value)}><option value="PENDING">PENDING</option><option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option><option disabled value="REVOKED">REVOKED</option></AdminSelect></label>
    <output aria-label="Selected raw value">{status}</output>
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); setSubmitted(new FormData(event.currentTarget).get("choice")); }}><label className="block">Required choice<AdminSelect name="choice" defaultValue="" required><option value="">Choose an option</option><optgroup label="Available"><option value="ONE">First option</option><option value="TWO">Second option</option></optgroup><optgroup label="Unavailable" disabled><option value="THREE">Disabled option</option></optgroup></AdminSelect></label><button type="submit" className="rounded-xl border p-3">Check form value</button><output aria-label="Submitted raw value">{submitted}</output></form>
    <button className="rounded-xl border p-3" type="button" onClick={() => setDialogOpen(true)}>Open control dialog</button>{dialogOpen ? <AdminModal className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/60 p-4" onClose={() => setDialogOpen(false)}><section className="w-full max-w-md rounded-3xl bg-white p-6"><h2>Control dialog</h2><AdminSelect aria-label="Dialog status" value={status} onChange={event => setStatus(event.target.value)}><option>PENDING</option><option>CHANGES_REQUESTED</option></AdminSelect><button type="button" onClick={() => setDialogOpen(false)}>Close dialog</button></section></AdminModal> : null}
  </div>;
}

function OverlayReview() {
  const [modal, setModal] = React.useState("");
  const dialog = useAdminDialog();
  return <div><h1>Dialog review</h1><div className="flex flex-wrap gap-3">{["verification", "content", "nested"].map(value => <button key={value} className="rounded-xl bg-slate-950 px-4 py-3 text-white" onClick={() => setModal(value)}>Open {value} dialog</button>)}</div>
    <VerificationDecisionModal isOpen={modal === "verification"} mode="changes" onClose={() => setModal("")} onSubmit={() => {}} submitting={false} />
    <ContentDecisionModal isOpen={modal === "content"} mode="reject" onClose={() => setModal("")} onSubmit={() => {}} submitting={false} />
    {modal === "nested" ? <AdminModal className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/60 p-4" onClose={() => setModal("")}><section className="w-full max-w-lg rounded-3xl bg-white p-6"><h2>Outer review drawer</h2><button className="rounded-xl border p-3" onClick={() => dialog.prompt({ title: "Nested confirmation" })}>Open nested confirmation</button><button className="rounded-xl border p-3" onClick={() => setModal("")}>Close outer review</button></section></AdminModal> : null}
  </div>;
}

function Workspace() {
  const dialog = useAdminDialog();
  return <><AdminDashboard /><button className="mt-4 rounded-xl bg-slate-900 p-3 text-white" onClick={() => dialog.prompt({ title: "Review payout", description: "Provide the audit reason.", tone: "danger" })}>Open review confirmation</button><div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700" role="alert">Example error notice</div></>;
}
createRoot(document.getElementById("root")).render(
  <AuthContext.Provider value={{ user: { id: "review-admin", role: "admin", name: "Admin Reviewer", adminRole: pageName ? "MAIN_ADMIN" : "FINANCE" }, logout: () => {}, setUser: () => {} }}>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/admin/dashboard"]}><Routes><Route element={<AdminLayout />}><Route path="/admin/dashboard" element={new URLSearchParams(window.location.search).has("controls") ? <ControlReview /> : new URLSearchParams(window.location.search).has("overlays") ? <OverlayReview /> : SelectedPage ? <SelectedPage type="message" /> : <Workspace />} /></Route></Routes></MemoryRouter>
    </QueryClientProvider>
  </AuthContext.Provider>
);
