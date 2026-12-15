import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { msg as __msg } from "../../i18n/runtime.js";
import { useEffect, useState } from "react";
import { FiCheck, FiSearch, FiX } from "react-icons/fi";
import { adminOperationsService } from "../../services/adminOperationsService";
import { adminService } from "../../services/adminService";

export default function GovernanceTargetPicker({ type, value, onChange, contentType = "ALL", source = "governance" }) {
  __useUiLanguage();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setSelected(null); setQuery(""); setItems([]); onChange("");
  }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (selected) return undefined;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        if (source === "users" && type === "USER") {
          const response = await adminService.getUsers({ search: query.trim(), limit: 20 });
          setItems((response.data.data.users || []).map((user) => ({ id: user._id || user.id, title: user.name || user.username, subtitle: `@${user.username || "unknown"} · ${user.email || user.role || "account"}`, badge: user.status || user.role })));
        } else {
          const response = await adminOperationsService.governanceTargets({ type, search: query.trim(), contentType });
          setItems(response.data.data.items || []);
        }
      }
      catch (requestError) { setItems([]); setError(requestError.response?.status === 403 ? "Your role is not assigned permission to search these records. Ask a Main Admin to update role access." : requestError.response?.data?.message || "Records could not be loaded."); }
      finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(timer);
  }, [contentType, query, selected, source, type]);

  if (selected && value) return <div className="mt-2 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><FiCheck /></span><span className="min-w-0 flex-1"><strong className="block truncate">{selected.title}</strong><small className="block truncate text-emerald-700">{selected.subtitle}</small></span><button aria-label={__msg("system.GovernanceTargetPicker.6b234a3442")} className="rounded-lg p-2 text-emerald-800 hover:bg-emerald-100" onClick={() => { setSelected(null); onChange(""); }} type="button"><FiX /></button></div>;

  return <div className="mt-2"><div className="admin-input-group flex items-center gap-2 rounded-xl border px-3"><FiSearch aria-hidden="true" className="text-slate-400" /><input aria-label={type === "USER" ? __msg("system.GovernanceTargetPicker.b1d88586a8") : type === "REPORT" ? __msg("system.GovernanceTargetPicker.b4ec652e8e") : __msg("system.GovernanceTargetPicker.c1b9ffd002")} className="min-w-0 flex-1 bg-transparent py-3 outline-none" onChange={(event) => setQuery(event.target.value)} placeholder={type === "USER" ? __msg("system.GovernanceTargetPicker.b1d88586a8") : type === "REPORT" ? __msg("system.GovernanceTargetPicker.b4ec652e8e") : __msg("system.GovernanceTargetPicker.c1b9ffd002")} value={query} /></div><div className={`mt-2 max-h-64 overflow-y-auto rounded-xl border bg-white shadow-sm ${error ? "border-red-200" : ""}`}>{loading ? <p className="p-4 text-sm text-slate-400">{__msg("system.GovernanceTargetPicker.1a6a5ba8c2")}</p> : error ? <p className="p-4 text-sm font-semibold leading-5 text-red-700" role="alert">{error}</p> : items.map((item) => <button className="admin-target-option grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b p-3 text-left last:border-0 hover:bg-orange-50" key={item.id} onClick={() => { setSelected(item); onChange(String(item.id)); }} type="button"><span className="min-w-0"><strong className="block truncate text-sm">{item.title}</strong><small className="block truncate text-slate-500">{item.subtitle}</small></span><span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-black capitalize text-slate-500">{item.badge}</span></button>)}{!loading && !error && !items.length && <p className="p-4 text-sm text-slate-400">{__msg("system.noMatchingTargets")}</p>}</div></div>;
}
