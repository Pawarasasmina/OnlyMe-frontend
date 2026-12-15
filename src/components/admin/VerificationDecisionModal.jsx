import AdminSelect from "./AdminSelect";
import AdminModal from "./AdminModal";
import { systemMessage as __systemMessage } from "../../i18n/runtime.js";
/* i18n-source-migrated */
import { msg as __msg } from "../../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";

const changeReasons = ["FRONT_DOCUMENT_UNCLEAR", "BACK_DOCUMENT_MISSING", "DOCUMENT_NUMBER_UNCLEAR", "DOCUMENT_EXPIRED", "SELFIE_UNCLEAR", "SELFIE_DOCUMENT_NOT_VISIBLE", "NAME_MISMATCH", "DOB_UNCONFIRMED", "ADDITIONAL_INFORMATION_REQUIRED", "OTHER"];
const rejectionReasons = ["UNDERAGE", "INVALID_DOCUMENT", "EXPIRED_DOCUMENT", "IDENTITY_MISMATCH", "SUSPECTED_FAKE_DOCUMENT", "DUPLICATE_ACCOUNT", "POLICY_VIOLATION", "OTHER"];

function VerificationDecisionModal({ checklistComplete, isOpen, mode, onClose, onSubmit, submitting }) {
  __useUiLanguage();
  const [confirmed, setConfirmed] = useState(false);
  const [reasons, setReasons] = useState([]);
  const [rejectionReason, setRejectionReason] = useState("");
  const [creatorVisibleMessage, setCreatorVisibleMessage] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setConfirmed(false); setReasons([]); setRejectionReason(""); setCreatorVisibleMessage(""); setInternalNote(""); setError("");
  }, [isOpen, mode]);
  if (!isOpen) return null;

  const title = mode === "approve" ? __msg("admin.approveCreatorVerification") : mode === "changes" ? __msg("admin.requestVerificationChanges") : __msg("admin.rejectCreatorVerification");
  const submit = async () => {
    if (mode === "approve" && (!checklistComplete || !confirmed)) { setError(__msg("admin.completeTheChecklistAndConfirmTheManualReview")); return; }
    if (mode === "changes" && (!reasons.length || !creatorVisibleMessage.trim())) { setError(__msg("admin.selectAtLeastOneReasonAndEnterACreator")); return; }
    if (mode === "reject" && (!rejectionReason || !creatorVisibleMessage.trim())) { setError(__msg("admin.selectARejectionReasonAndEnterACreatorVisible")); return; }
    setError("");
    await onSubmit({ reasons, rejectionReason, creatorVisibleMessage: creatorVisibleMessage.trim(), internalNote: internalNote.trim() });
  };
  const toggleReason = (reason) => setReasons((current) => current.includes(reason) ? current.filter((item) => item !== reason) : [...current, reason]);

  return <AdminModal onClose={onClose} busy={submitting} className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="decision-title"><div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-xl font-black" id="decision-title">{title}</h2><button aria-label={__msg("admin.closeModal")} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" disabled={submitting} onClick={onClose} type="button"><FiX /></button></div>
    {mode === "approve" ? <label className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><input checked={confirmed} className="mt-1 accent-emerald-600" onChange={(event) => setConfirmed(event.target.checked)} type="checkbox" /><span className="text-sm text-emerald-900">{__msg("admin.iConfirmThatIManuallyReviewedTheSubmittedInformation")}</span></label> : null}
    {mode === "changes" ? <fieldset className="mt-6"><legend className="text-sm font-bold">{__msg("admin.reasons_c3bf84")}</legend><div className="mt-3 grid gap-2 sm:grid-cols-2">{changeReasons.map((reason) => <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-xs" key={reason}><input checked={reasons.includes(reason)} className="mt-0.5 accent-orange-500" onChange={() => toggleReason(reason)} type="checkbox" /><span>{reason.replaceAll("_", " ")}</span></label>)}</div></fieldset> : null}
    {mode === "reject" ? <label className="mt-6 block text-sm font-bold">{__msg("admin.rejectionReason")}<AdminSelect className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal outline-none focus:border-red-400" onChange={(event) => setRejectionReason(event.target.value)} value={rejectionReason}><option value="">{__msg("admin.selectReason")}</option>{rejectionReasons.map((reason) => <option key={reason} value={reason}>{reason.replaceAll("_", " ")}</option>)}</AdminSelect></label> : null}
    {mode !== "approve" ? <label className="mt-5 block text-sm font-bold">{__msg("admin.creatorVisibleMessage")}<textarea className="mt-2 min-h-28 w-full resize-y rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-orange-400" maxLength={2000} onChange={(event) => setCreatorVisibleMessage(event.target.value)} value={creatorVisibleMessage} /></label> : null}
    <label className="mt-5 block text-sm font-bold">{__msg("admin.internalAdminNote")} <span className="font-normal text-slate-400">{__msg("admin.optional")}</span><textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-orange-400" maxLength={2000} onChange={(event) => setInternalNote(event.target.value)} value={internalNote} /></label>
    {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{__systemMessage(error)}</p> : null}
    <div className="mt-6 flex justify-end gap-3"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600" disabled={submitting} onClick={onClose} type="button">{__msg("admin.cancel")}</button><button className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${mode === "approve" ? "bg-emerald-600" : mode === "changes" ? "bg-orange-500" : "bg-red-600"}`} disabled={submitting} onClick={submit} type="button">{submitting ? __msg("admin.savingDecision") : mode === "approve" ? __msg("admin.approveCreator") : mode === "changes" ? __msg("admin.requestChanges") : __msg("admin.rejectCreator")}</button></div>
  </div></AdminModal>;
}

export default VerificationDecisionModal;
