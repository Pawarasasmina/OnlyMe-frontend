// A8: one action for suspected minors / CSAM. Hides the content (never deletes), places a deletion hold,
// locks the account and escalates to the Main Admin.
import { useState } from "react";
import { launchOpsService as service } from "../../services/launchOpsService";
import { useAdminDialog } from "./AdminDialogProvider";

export default function ChildSafetyButton({ report, onDone }) {
  const dialog = useAdminDialog();
  const [error, setError] = useState("");
  if (!report?.id || !report?.model) return null;
  const run = async () => {
    const note = await dialog.prompt({ title: "Start a child-safety case?", inputLabel: "What did you see? (for the Main Admin — do not copy the content)", confirmLabel: "Hide, hold and lock", tone: "danger" });
    if (!note) return;
    try { setError(""); await service.markChildSafety(report.model, report.id, note); onDone?.("Child-safety case opened: content hidden, deletion hold placed, account locked, Main Admin alerted."); } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  return <div className="flex flex-col gap-1 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between" data-admin-action>
    <p className="text-sm text-red-800"><b>Suspected minor or child abuse material?</b> Use this instead of a normal outcome. Nobody can delete the content afterwards.{error ? <span className="block font-bold">{error}</span> : null}</p>
    <button className="shrink-0 rounded-xl bg-red-600 px-4 py-2 text-sm font-black text-white" onClick={run} type="button">Child safety</button>
  </div>;
}
