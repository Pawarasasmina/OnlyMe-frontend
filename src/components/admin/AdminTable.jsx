import { Children, Fragment, cloneElement, isValidElement, useEffect, useId, useRef, useState } from "react";
import { msg } from "../../i18n/runtime.js";
import "../../styles/adminTables.css";

const elements = children => Children.toArray(children).flatMap(child => isValidElement(child) && child.type === Fragment ? elements(child.props.children) : [child]).filter(isValidElement);
const textOf = children => Children.toArray(children).map(child => isValidElement(child) ? textOf(child.props.children) : String(child ?? "")).join(" ").replace(/\s+/g, " ").trim();
const has = (children, tag) => elements(children).some(child => child.type === tag || has(child.props.children, tag));
const checkboxOf = children => {
  for (const child of elements(children)) {
    if (child.type === "input" && child.props.type === "checkbox") return child;
    const nested = checkboxOf(child.props.children);
    if (nested) return nested;
  }
  return null;
};

// Keep a single set of rows and event handlers. Desktop renders a regular table;
// mobile exposes the same values as labelled records with expandable metadata.
export default function AdminTable({ children, className = "", mobileVisibleColumns, mobileDetailsLabel = "More details", ...props }) {
  const tableId = useId();
  const scrollRef = useRef(null);
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const element = scrollRef.current;
    const update = () => setOverflowing(element.scrollWidth > element.clientWidth + 1);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    update();
    return () => observer.disconnect();
  }, []);
  const sections = elements(children);
  const head = sections.find(child => child.type === "thead");
  const headerRow = elements(head?.props.children).find(child => child.type === "tr");
  const headers = elements(headerRow?.props.children);
  const labels = headers.map(header => textOf(header.props.children));
  const ids = headers.map((header, index) => header.props.id || `${tableId}-column-${index}`);
  const selectAll = checkboxOf(head?.props.children);
  const primary = Math.max(0, labels.findIndex(Boolean));
  let recordCount = 0;

  const renderRow = (row, rowIndex) => {
    if (row.type !== "tr") return row;
    const cells = elements(row.props.children);
    const empty = cells.length === 1 && Number(cells[0].props.colSpan) > 1;
    if (!empty) recordCount += 1;
    const selection = cells.findIndex(cell => has(cell.props.children, "input") && !labels[cells.indexOf(cell)]);
    const action = cells.length - 1;
    const hasActions = /actions?/i.test(labels[action] || "") || has(cells[action]?.props.children, "button");
    const metadata = cells.map((_, index) => index).filter(index => index !== primary && index !== selection && !(hasActions && index === action));
    const visible = [...(mobileVisibleColumns || metadata.slice(0, 3)), ...metadata.filter(index => has(cells[index].props.children, "button") || has(cells[index].props.children, "input") || has(cells[index].props.children, "textarea"))];
    const secondary = empty ? [] : metadata.filter(index => !visible.includes(index));
    return cloneElement(row, { key: row.key || rowIndex, role: "row", className: `${row.props.className || ""} admin-table-row` }, [
      ...cells.map((cell, index) => {
        const kind = empty ? "empty" : index === selection ? "selection" : hasActions && index === action ? "actions" : index === primary ? "primary" : "field";
        return cloneElement(cell, { key: cell.key || index, role: "cell", headers: ids[index], "data-kind": kind, "data-wide": /\b(verification|birth|age|reason|description|address)\b/i.test(labels[index] || "") || undefined, className: `${cell.props.className || ""} admin-table-cell${secondary.includes(index) ? " admin-table-secondary-cell" : ""}` }, <>
          {kind !== "selection" && kind !== "empty" ? <span className="admin-table-mobile-label">{labels[index]}</span> : null}
          <div className="admin-table-value" title={textOf(cell.props.children) || undefined}>{cell.props.children}</div>
        </>);
      }),
      secondary.length ? <td className="admin-table-mobile-details" colSpan={Math.max(1, headers.length)} key="mobile-details" role="cell"><details><summary>{mobileDetailsLabel}<span aria-hidden="true">+</span></summary><dl>{secondary.map(index => <div key={index}><dt>{labels[index]}</dt><dd>{cells[index].props.children}</dd></div>)}</dl></details></td> : null,
    ]);
  };

  const content = sections.map((section, index) => {
    if (section.type === "thead") return cloneElement(section, { key: section.key || index, role: "rowgroup" }, elements(section.props.children).map((row, rowIndex) => cloneElement(row, { key: row.key || rowIndex, role: "row" }, elements(row.props.children).map((header, headerIndex) => cloneElement(header, { key: header.key || headerIndex, role: "columnheader", scope: "col", id: ids[headerIndex], "data-primary": headerIndex === primary || undefined })))));
    if (section.type === "tbody") return cloneElement(section, { key: section.key || index, role: "rowgroup" }, elements(section.props.children).map(renderRow));
    return section;
  });

  return <div className="admin-table-container">
    <div className="admin-table-mobile-tools">{selectAll ? <label>{cloneElement(selectAll, { id: undefined })}<span>{selectAll.props["aria-label"] || "Select all visible records"}</span></label> : null}<span>{recordCount} {msg("admin.records")}</span></div>
    <div className="admin-table-scroll" ref={scrollRef} role="region" aria-label={props["aria-label"] || `${labels[primary] || "Table"} records`} tabIndex={0}>
      <table {...props} className={`admin-data-table ${className}`} role="table">{content}</table>
    </div>
    {overflowing ? <p className="admin-table-scroll-hint">Scroll horizontally to view all columns <span aria-hidden="true">↔</span></p> : null}
  </div>;
}
