import { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiCheck, FiChevronDown } from "react-icons/fi";

export function adminOptionLabel(value) {
  const text = String(value ?? "");
  if (/^[A-Z][A-Z_ ]+$/.test(text) && (text.length > 3 || ["ALL", "ANY", "NEW", "FAN"].includes(text))) {
    const words = text.toLowerCase().replaceAll("_", " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return text;
}

const textOf = children => Children.toArray(children).map(child => isValidElement(child) ? textOf(child.props.children) : String(child ?? "")).join("");
const collectOptions = (children, group = "", disabled = false) => Children.toArray(children).flatMap(child => {
  if (!isValidElement(child)) return [];
  if (child.type === "option") return [{ value: String(child.props.value ?? textOf(child.props.children)), label: adminOptionLabel(textOf(child.props.children)), group, disabled: disabled || child.props.disabled, hidden: child.props.hidden }];
  return collectOptions(child.props.children, child.type === "optgroup" ? child.props.label : group, disabled || child.props.disabled);
});

// The hidden native control retains form values and native change/validation
// semantics; the visible combobox and listbox own the themed interaction.
export default function AdminSelect({ children, className = "", value, defaultValue, onChange, disabled, id, ...props }) {
  const reduceMotion = useReducedMotion();
  const options = useMemo(() => collectOptions(children), [children]);
  const [internal, setInternal] = useState(() => String(defaultValue ?? options[0]?.value ?? ""));
  const selected = String(value ?? internal);
  const selectedOption = options.find(option => option.value === selected);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({});
  const [mobile, setMobile] = useState(false);
  const [label, setLabel] = useState(props["aria-label"] || "Select option");
  const trigger = useRef(null), native = useRef(null), menu = useRef(null);
  const search = useRef({ value: "", at: 0 });
  const listId = useId();
  const available = options.map((option, index) => !option.disabled && !option.hidden ? index : -1).filter(index => index >= 0);

  useLayoutEffect(() => {
    if (props["aria-label"]) { setLabel(props["aria-label"]); return; }
    const parentLabel = trigger.current?.closest("label");
    if (!parentLabel) return;
    const copy = parentLabel.cloneNode(true);
    copy.querySelectorAll(".admin-select, input, select, textarea, svg").forEach(node => node.remove());
    if (copy.textContent.trim()) setLabel(copy.textContent.trim());
  }, [props, children]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const update = () => {
      const rect = trigger.current.getBoundingClientRect();
      const small = window.matchMedia("(max-width: 639px)").matches;
      setMobile(small);
      document.body.style.overflow = small ? "hidden" : previousOverflow;
      const width = Math.min(Math.max(rect.width, 260), window.innerWidth - 24);
      const below = window.innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const upward = below < 240 && above > below;
      setPosition({ width, left: Math.min(Math.max(12, rect.left), window.innerWidth - width - 12), ...(upward ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }), maxHeight: Math.max(120, Math.min(360, upward ? above : below)) });
    };
    update();
    const onOutside = event => { if (!trigger.current?.contains(event.target) && !menu.current?.contains(event.target)) setOpen(false); };
    const onKey = event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
      if (event.key === "Tab") setOpen(false);
    };
    const onScroll = event => { if (!menu.current?.contains(event.target)) update(); };
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", onScroll, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const option = document.getElementById(`${listId}-${active}`);
    if (open && option && menu.current) {
      const list = option.closest('[role="listbox"]');
      if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
      else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    }
  }, [active, listId, open]);

  const show = () => { setMobile(window.matchMedia("(max-width: 639px)").matches); setActive(available.includes(options.indexOf(selectedOption)) ? options.indexOf(selectedOption) : available[0] ?? 0); setOpen(true); };
  const choose = index => {
    if (!options[index] || options[index].disabled) return;
    native.current.value = options[index].value;
    native.current.dispatchEvent(new Event("change", { bubbles: true }));
    setOpen(false); trigger.current.focus();
  };
  const onKeyDown = event => {
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      if (!open) { show(); return; }
      const current = available.indexOf(active);
      setActive(event.key === "Home" ? available[0] : event.key === "End" ? available.at(-1) : available[(current + (event.key === "ArrowDown" ? 1 : -1) + available.length) % available.length]);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); if (open) choose(active); else show();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      search.current = { value: (now - search.current.at < 700 ? search.current.value : "") + event.key.toLowerCase(), at: now };
      const match = available.find(index => options[index].label.toLowerCase().startsWith(search.current.value));
      if (match !== undefined) { event.preventDefault(); setActive(match); setOpen(true); }
    }
  };

  return <span className={`admin-select ${className}`}>
    <select {...props} aria-hidden="true" disabled={disabled} id={id ? `${id}-native` : undefined} ref={native} tabIndex={-1} value={selected} onChange={event => { setInternal(event.target.value); onChange?.(event); }} onInvalid={event => { event.preventDefault(); trigger.current.focus(); show(); }} className="admin-select-native">{children}</select>
    <button aria-label={label} aria-labelledby={props["aria-labelledby"]} aria-controls={open ? listId : undefined} aria-expanded={open} aria-haspopup="listbox" aria-activedescendant={open ? `${listId}-${active}` : undefined} aria-required={props.required || undefined} className="admin-select-trigger" disabled={disabled} id={id} onClick={() => open ? setOpen(false) : show()} onKeyDown={onKeyDown} ref={trigger} role="combobox" title={selectedOption?.label} type="button"><span>{selectedOption?.label || "Select an option"}</span><FiChevronDown aria-hidden="true" /></button>
    {createPortal(<AnimatePresence>{open ? <div className={mobile ? "admin-select-layer is-mobile" : "admin-select-layer"}>
      {mobile ? <motion.div className="admin-select-scrim" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .18 }} onClick={() => { setOpen(false); trigger.current.focus(); }} /> : null}
      <motion.div className="admin-select-popover" style={mobile ? undefined : position} ref={menu} initial={reduceMotion ? false : { opacity: 0, y: mobile ? 28 : -6, scale: mobile ? 1 : .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduceMotion ? 0 : mobile ? 20 : -4 }} transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36 }}>
        {mobile ? <div className="admin-select-sheet-heading"><span className="admin-select-handle" /><strong>{label}</strong><button type="button" onClick={() => { setOpen(false); trigger.current.focus(); }}>Done</button></div> : null}
        <div aria-label={label} className="admin-select-options" id={listId} role="listbox">{options.map((option, index) => option.hidden ? null : <div key={`${option.value}-${index}`}>
          {option.group && options[index - 1]?.group !== option.group ? <p className="admin-select-group">{option.group}</p> : null}
          <div aria-disabled={option.disabled || undefined} aria-selected={option.value === selected} className={`admin-select-option${index === active ? " is-active" : ""}`} id={`${listId}-${index}`} onMouseDown={event => event.preventDefault()} onPointerMove={() => { if (!option.disabled) setActive(index); }} onClick={() => choose(index)} role="option"><span>{option.label}</span>{option.value === selected ? <FiCheck aria-hidden="true" /> : null}</div>
        </div>)}</div>
      </motion.div>
    </div> : null}</AnimatePresence>, trigger.current?.closest(".admin-shell") || document.body)}
  </span>;
}
