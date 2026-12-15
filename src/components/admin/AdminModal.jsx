import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const focusable = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

// Portalling to the admin shell preserves its theme without clipping the overlay
// inside a scrolling table, preview, or animated page.
export default function AdminModal({ children, onClose, busy = false, ...props }) {
  const ref = useRef(null);
  const previousFocusRef = useRef(document.activeElement);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  const titleId = useId();
  closeRef.current = onClose;
  busyRef.current = busy;

  useEffect(() => {
    const node = ref.current;
    const previousFocus = previousFocusRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!node.hasAttribute("aria-label") && !node.hasAttribute("aria-labelledby")) {
      const title = node.querySelector("h1, h2, h3");
      if (title) { title.id ||= titleId; node.setAttribute("aria-labelledby", title.id); }
    }
    const controls = () => [...node.querySelectorAll(focusable)].filter(item => item.getClientRects().length && getComputedStyle(item).visibility !== "hidden");
    if (!node.contains(document.activeElement)) (controls()[0] || node).focus();
    const isTop = () => {
      const dialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(item => item.getClientRects().length);
      return dialogs.sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0)).at(-1) === node;
    };
    const onKey = event => {
      if (!isTop()) return;
      if (event.key === "Escape") {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!busyRef.current) closeRef.current?.();
      }
      if (event.key !== "Tab") return;
      const items = controls();
      if (!items.length) { event.preventDefault(); node.focus(); return; }
      const first = items[0], last = items.at(-1);
      if (!node.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus?.({ preventScroll: true });
    };
  }, [titleId]);

  return createPortal(<div {...props} aria-modal="true" ref={ref} role="dialog" tabIndex={-1}>{children}</div>, document.querySelector(".admin-shell") || document.body);
}
