import { adjustCoverTrim, trimTime } from "../../utils/videoCoverTrim";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { coverGeometry, coverPoint, moveCover } from "../../utils/worldCoverCrop";
import "./WorldCoverCropper.css";

export default function WorldCoverCropper({ file, onCancel, onSave }) {
  const dialog = useRef(null), frame = useRef(null), pointers = useRef(new Map()), locked = useRef(false);
  const [source, setSource] = useState(""), [size, setSize] = useState({ width: 0, height: 0, duration: 0 }), [frameWidth, setFrameWidth] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0, scale: 1 }), [busy, setBusy] = useState(false), [error, setError] = useState(""), [muted, setMuted] = useState(true);
  const current = useRef(position), dimensions = useRef(size), start = useRef(null);
  dimensions.current = size;
  const video = file.type.startsWith("video/");
  const videoRef = useRef(null), trimDrag = useRef(null);
  const [trim, setTrim] = useState({ start: 0, end: 0 });
  useEffect(() => { if (videoRef.current?.readyState >= 1) videoRef.current.currentTime = trim.start; }, [trim.start, trim.end]);
  const geometry = size.width && frameWidth ? coverGeometry(size.width, size.height, frameWidth, position) : null;
  const ready = Boolean(geometry && (!video || size.duration > 0 && trim.end > trim.start && trim.end - trim.start <= 30.000001));
  const close = () => { if (!locked.current) onCancel(); };
  useEffect(() => {
    const url = URL.createObjectURL(file); setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    const element = dialog.current, previous = document.activeElement;
    element.showModal();
    return () => { element.close(); previous?.focus?.(); };
  }, []);
  useEffect(() => {
    const element = frame.current;
    const observer = new ResizeObserver(() => setFrameWidth(element.clientWidth));
    observer.observe(element); setFrameWidth(element.clientWidth);
    const wheel = event => {
      event.preventDefault();
      if (locked.current || !dimensions.current.width) return;
      const rect = element.getBoundingClientRect(), center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      const point = { x: event.clientX, y: event.clientY, distance: 1 };
      const next = moveCover(current.current, point, { ...point, distance: Math.exp(-event.deltaY * .002) }, center);
      const value = coverGeometry(dimensions.current.width, dimensions.current.height, rect.width, next).position;
      current.current = value; setPosition(value);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => { observer.disconnect(); element.removeEventListener("wheel", wheel); };
  }, []);
  const update = next => {
    if (!geometry || locked.current) return;
    const value = coverGeometry(size.width, size.height, frameWidth, next).position;
    current.current = value; setPosition(value);
  };
  const rebase = () => { start.current = { position: current.current, point: coverPoint([...pointers.current.values()]) }; };
  const down = event => {
    if (!ready || locked.current || event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); rebase();
  };
  const move = event => {
    if (locked.current || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const point = coverPoint([...pointers.current.values()]), rect = frame.current.getBoundingClientRect();
    update(moveCover(start.current.position, start.current.point, point, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })); rebase();
  };
  const end = event => { pointers.current.delete(event.pointerId); rebase(); };
  const save = async () => {
    if (!ready || locked.current) return;
    locked.current = true; setBusy(true); setError("");
    try { await onSave(coverGeometry(size.width, size.height, frameWidth, current.current).crop, video ? trim : undefined); }
    catch (failure) { setError(failure?.response?.data?.message || failure.message || "Could not save this cover. Please retry."); }
    finally { locked.current = false; setBusy(false); }
  };
  const mediaStyle = geometry ? { position: "absolute", width: geometry.width, height: geometry.height, maxWidth: "none", left: (frameWidth - geometry.width) / 2 + geometry.position.x, top: (frameWidth * 9 / 16 - geometry.height) / 2 + geometry.position.y, objectFit: "fill", pointerEvents: "none" } : { visibility: "hidden" };
  return createPortal(<dialog ref={dialog} className="world-cover-cropper" aria-labelledby="world-cover-crop-title" onCancel={event => { event.preventDefault(); close(); }}>
    <header><button type="button" disabled={busy} onClick={close}>Cancel</button><h2 id="world-cover-crop-title">Crop World cover</h2><button type="button" disabled={busy} onClick={() => update({ x: 0, y: 0, scale: 1 })}>Reset</button></header>
    <p>16:9 · Output 1280 × 720 px</p><p>{size.width ? `Original ${size.width} × ${size.height} px${video ? ` · ${size.duration.toFixed(1)}s` : ""}` : "Loading preview…"}</p>
    <div ref={frame} className="world-cover-crop-frame" tabIndex={0} role="group" aria-label="Cover preview: drag to reposition, pinch or scroll to zoom" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={event => {
      if (busy) return;
      const key = event.key;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-"].includes(key)) { event.preventDefault(); update({ x: current.current.x + (key === "ArrowLeft" ? -10 : key === "ArrowRight" ? 10 : 0), y: current.current.y + (key === "ArrowUp" ? -10 : key === "ArrowDown" ? 10 : 0), scale: current.current.scale + (["+", "="].includes(key) ? .1 : key === "-" ? -.1 : 0) }); }
    }}>
      {source ? video ? <video ref={videoRef} src={source} onTimeUpdate={event => { const media = event.currentTarget; if (trim.end > trim.start && (media.currentTime >= trim.end || media.currentTime < trim.start - .15)) media.currentTime = trim.start; }} autoPlay loop muted={muted} playsInline style={mediaStyle} onLoadedMetadata={event => { const value = event.currentTarget; if (!Number.isFinite(value.duration) || value.duration <= 0) setError("Could not read the video duration. Choose another video."); else setTrim({ start: 0, end: Math.min(30, value.duration) }); setSize({ width: value.videoWidth, height: value.videoHeight, duration: value.duration }); }} onError={() => { setSize({ width: 0, height: 0, duration: 0 }); setError("This video cannot be previewed in your browser. Try an MP4 video."); }} /> : <img src={source} alt="World cover preview" draggable={false} style={mediaStyle} onLoad={event => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight, duration: 0 })} onError={() => setError("Could not open this image. Choose another file.")} /> : null}
      <span className="world-cover-crop-grid" aria-hidden="true" />
    </div>
    <p>Drag to position · pinch or scroll to zoom · this frame is saved</p>
    {geometry ? <p>Visible source: {Math.round(size.width * geometry.crop.width)} × {Math.round(size.height * geometry.crop.height)} px · {position.scale.toFixed(2)}×</p> : null}
    {video && Number.isFinite(size.duration) && size.duration > 0 ? <section className="world-cover-trim" aria-label="Choose video segment">
      <h3>Choose video segment - up to 30 seconds</h3>
      <div className="world-cover-trim-track" onPointerDown={event => {
        if (busy || event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect(), seconds = (event.clientX - rect.left) / rect.width * size.duration;
        const next = seconds >= trim.start && seconds <= trim.end ? trim : adjustCoverTrim(size.duration, trim, "move", seconds - (trim.end - trim.start) / 2);
        event.currentTarget.setPointerCapture(event.pointerId); trimDrag.current = { trim: next, x: event.clientX, width: rect.width }; setTrim(next);
      }} onPointerMove={event => { if (busy || !trimDrag.current) return; const drag = trimDrag.current; setTrim(adjustCoverTrim(size.duration, drag.trim, "move", drag.trim.start + (event.clientX - drag.x) / drag.width * size.duration)); }} onPointerUp={() => { trimDrag.current = null; }} onPointerCancel={() => { trimDrag.current = null; }} onLostPointerCapture={() => { trimDrag.current = null; }}>
        <span style={{ left: (trim.start / size.duration * 100) + '%', width: ((trim.end - trim.start) / size.duration * 100) + '%' }} />
        <input aria-label="Video clip start" disabled={busy} type="range" min="0" max={size.duration} step="0.1" value={trim.start} onChange={event => setTrim(adjustCoverTrim(size.duration, trim, "start", Number(event.target.value)))} />
        <input aria-label="Video clip end" disabled={busy} type="range" min="0" max={size.duration} step="0.1" value={trim.end} onChange={event => setTrim(adjustCoverTrim(size.duration, trim, "end", Number(event.target.value)))} />
      </div>
      <p>From {trimTime(trim.start)} to {trimTime(trim.end)} - {(trim.end - trim.start).toFixed(1)}s selected</p>
      <div className="world-cover-trim-actions"><button type="button" disabled={busy} onClick={() => setTrim(adjustCoverTrim(size.duration, trim, "move", trim.start - 5))}>Previous 5s</button><button type="button" disabled={busy} onClick={() => setTrim(adjustCoverTrim(size.duration, trim, "move", trim.start + 5))}>Next 5s</button></div>
    </section> : null}
    {video ? <button type="button" disabled={busy} onClick={() => setMuted(value => !value)}>{muted ? "Unmute preview" : "Mute preview"}</button> : null}
    {error ? <p className="world-cover-crop-error" role="alert">{error}</p> : null}
    <button className="world-cover-crop-save" type="button" disabled={!ready || busy} onClick={save}>{busy ? "Saving cover…" : "Use cover"}</button>
  </dialog>, document.body);
}
