import { getLocale as __uiLocale } from "../i18n/runtime.js";
import { systemMessage as __systemMessage } from "../i18n/runtime.js";
/* i18n-source-migrated */
import { msg as __msg } from "../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../hooks/useLanguage.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiClock, FiLock, FiMic, FiMicOff, FiPhone, FiVideo, FiVideoOff, FiX, FiZap } from "react-icons/fi";
import FanAvatar from "../components/fanWeb/shared/FanAvatar";
import { getMessageSocket } from "../services/messageSocket";
import { callService } from "../services/callService";
import { CallContext } from "./callContextBase";

export function CallProvider({ children }) {
  __useUiLanguage();
  const [call, setCall] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [callTopic, setCallTopic] = useState("");
  const [priority, setPriority] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);
  const [callReminder, setCallReminder] = useState(null);
  const [reminderPosition, setReminderPosition] = useState({});
  const dismissedReminderIdsRef = useRef(new Set());
  const [offerPosition, setOfferPosition] = useState({});
  const callRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const iceServersRef = useRef([]);
  const connectedReportedRef = useRef(false);

  const updateCall = useCallback((next) => {
    setCall((current) => {
      const value = typeof next === "function" ? next(current) : next;
      callRef.current = value;
      return value;
    });
  }, []);

  const stopMedia = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    pendingCandidatesRef.current = [];
    remoteStreamRef.current = null;
    connectedReportedRef.current = false;
  }, []);

  const closeCall = useCallback((finalState = null) => {
    stopMedia();
    setMuted(false); setCameraOff(false); setElapsed(0); setCallTopic(""); setPriority(false); setRequestBusy(false);
    if (finalState) {
      updateCall((current) => current ? { ...current, state: finalState } : null);
      window.setTimeout(() => { if (callRef.current?.state === finalState) updateCall(null); }, 1800);
    } else updateCall(null);
  }, [stopMedia, updateCall]);

  const ensureMedia = useCallback(async (type) => {
    if (localStreamRef.current) return localStreamRef.current;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === "VIDEO" ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false });
    localStreamRef.current = stream;
    return stream;
  }, []);

  const createPeer = useCallback(async () => {
    if (peerRef.current) return peerRef.current;
    const socket = getMessageSocket();
    const peer = new RTCPeerConnection({ iceServers: iceServersRef.current });
    peerRef.current = peer;
    localStreamRef.current?.getTracks().forEach((track) => peer.addTrack(track, localStreamRef.current));
    peer.onicecandidate = ({ candidate }) => { if (candidate && callRef.current?.id) socket?.emit("call:signal", { callId: callRef.current.id, candidate }); };
    peer.ontrack = ({ streams }) => {
      const stream = streams[0];
      remoteStreamRef.current = stream;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = stream;
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = stream;
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") updateCall((current) => current ? { ...current, state: "ACTIVE", connectedAt: current.connectedAt || Date.now() } : current);
      if (peer.connectionState === "connected" && !connectedReportedRef.current && callRef.current?.id) { connectedReportedRef.current = true; socket?.emit("call:connected", { callId: callRef.current.id }); }
      if (["failed", "closed"].includes(peer.connectionState) && callRef.current && !["ENDED", "DECLINED", "MISSED"].includes(callRef.current.state)) {
        socket?.emit("call:end", { callId: callRef.current.id, reason: "CONNECTION_FAILED" });
        closeCall("FAILED");
      }
    };
    return peer;
  }, [closeCall, updateCall]);

  useEffect(() => {
    callService.getConfiguration().then((response) => { iceServersRef.current = response.data.data.iceServers || []; }).catch(() => { iceServersRef.current = []; });
    return () => {
      if (callRef.current?.id) getMessageSocket()?.emit("call:end", { callId: callRef.current.id, reason: "NAVIGATION" });
      stopMedia();
    };
  }, [stopMedia]);

  useEffect(() => {
    let active = true;
    const syncScheduledReminder = async () => {
      try {
        const calls = await callService.getHistory().then((response) => response.data.data.calls || []);
        const currentCall = callRef.current;
        const waitingForScheduledCall = currentCall?.direction === "OUTGOING" && currentCall?.state === "REQUESTED";
        if (!active || (currentCall && !waitingForScheduledCall)) return;
        const now = Date.now();
        const ready = calls.find((item) => item.paid && item.status === "REQUESTED" && item.settlementStatus === "HELD" && item.scheduledFor && !item.endedAt && new Date(item.scheduledFor).getTime() <= now);
        if (ready) {
          const person = ready.direction === "OUTGOING" ? ready.recipient : ready.caller;
          updateCall({ id: ready.id, type: ready.type, direction: ready.direction, state: "REQUESTED", person, paid: true, topic: ready.topic || "", priority: Boolean(ready.priority), priceStars: ready.priceStars || 0, durationLimitSeconds: ready.durationLimitSeconds || 0, settlementStatus: ready.settlementStatus || "HELD", scheduledFor: ready.scheduledFor });
          setCallReminder(null);
          return;
        }
        const due = calls.find((item) => item.paid && item.scheduledFor && !item.endedAt && new Date(item.scheduledFor).getTime() > now && new Date(item.scheduledFor).getTime() <= now + (10 * 60 * 1000) && !dismissedReminderIdsRef.current.has(item.id));
        if (!due) return;
        const person = due.direction === "OUTGOING" ? due.recipient : due.caller;
        setCallReminder({ callId: due.id, scheduledFor: due.scheduledFor, person });
      } catch {
        // The socket reminder remains the primary path; polling retries quietly.
      }
    };
    syncScheduledReminder();
    const interval = window.setInterval(syncScheduledReminder, 30000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    if (!callReminder) { setReminderPosition({}); return undefined; }
    const centerColumn = document.querySelector(".social-center-scroll");
    const updatePosition = () => {
      if (!centerColumn) return setReminderPosition({});
      const bounds = centerColumn.getBoundingClientRect();
      setReminderPosition({ "--call-reminder-center-x": `${bounds.left + (bounds.width / 2)}px` });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    const observer = typeof ResizeObserver === "undefined" || !centerColumn ? null : new ResizeObserver(updatePosition);
    observer?.observe(centerColumn);
    return () => { window.removeEventListener("resize", updatePosition); observer?.disconnect(); };
  }, [callReminder]);

  const dismissReminder = () => {
    if (callReminder?.callId) dismissedReminderIdsRef.current.add(callReminder.callId);
    setCallReminder(null);
  };

  useEffect(() => {
    const socket = getMessageSocket();
    if (!socket) return undefined;
    const incoming = (payload) => {
      setCallReminder(null);
      if (callRef.current && callRef.current.id !== payload.callId) { socket.emit("call:decline", { callId: payload.callId }); return; }
      updateCall({ id: payload.callId, type: payload.type, direction: "INCOMING", state: payload.requested ? "REQUESTED" : "RINGING", person: payload.caller, paid: Boolean(payload.paid), topic: payload.topic || "", priority: Boolean(payload.priority), priceStars: payload.priceStars || 0, durationLimitSeconds: payload.durationLimitSeconds || 0, settlementStatus: payload.paid ? "HELD" : "FREE" });
    };
    const scheduledOutgoing = (payload) => {
      setCallReminder(null);
      if (callRef.current && callRef.current.id !== payload.callId) return;
      updateCall({ id: payload.callId, type: payload.type, direction: "OUTGOING", state: "REQUESTED", person: payload.person, paid: true, topic: payload.topic || "", priority: Boolean(payload.priority), priceStars: payload.priceStars || 0, durationLimitSeconds: payload.durationLimitSeconds || 0, settlementStatus: "HELD" });
    };
    const reminder = (payload) => setCallReminder(payload);
    const accepted = async ({ callId, joinRequired }) => {
      if (callRef.current?.id !== callId) return;
      if (joinRequired) { updateCall((current) => current ? { ...current, state: "JOIN_READY" } : current); return; }
      try {
        const peer = await createPeer();
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        socket.emit("call:signal", { callId, description: peer.localDescription });
        updateCall((current) => current ? { ...current, state: "CONNECTING" } : current);
      } catch (requestError) { setError(requestError.message || __msg("system.copy.6023ff6edc8a")); closeCall("FAILED"); }
    };
    const joinReady = ({ callId }) => { if (callRef.current?.id === callId) updateCall((current) => current ? { ...current, state: "CONNECTING" } : current); };
    const signal = async ({ callId, description, candidate }) => {
      if (callRef.current?.id !== callId) return;
      try {
        const peer = await createPeer();
        if (description) {
          await peer.setRemoteDescription(description);
          for (const queued of pendingCandidatesRef.current.splice(0)) await peer.addIceCandidate(queued);
          if (description.type === "offer") {
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            socket.emit("call:signal", { callId, description: peer.localDescription });
          }
        } else if (candidate) {
          if (peer.remoteDescription) await peer.addIceCandidate(candidate);
          else pendingCandidatesRef.current.push(candidate);
        }
      } catch (requestError) { setError(requestError.message || __msg("system.copy.6023ff6edc8a")); }
    };
    const ended = ({ callId, status }) => {
      if (callRef.current?.id !== callId) return;
      if (callRef.current.direction === "OUTGOING" && callRef.current.state === "REQUESTED") { closeCall(); return; }
      closeCall(status === "DECLINED" ? "DECLINED" : status === "MISSED" ? "MISSED" : "ENDED");
    };
    const settlement = (payload) => {
      if (callRef.current?.id !== payload.id) return;
      if (payload.settlementStatus === "REFUNDED" && callRef.current.state === "REQUESTED") { closeCall(); return; }
      if (payload.settlementStatus === "REFUNDED" && ["JOIN_READY", "WAITING_FOR_JOIN"].includes(callRef.current.state)) { closeCall("MISSED"); return; }
      updateCall((current) => current ? { ...current, settlementStatus: payload.settlementStatus } : current);
    };
    socket.on("call:incoming", incoming); socket.on("call:scheduled-outgoing", scheduledOutgoing); socket.on("call:reminder", reminder); socket.on("call:accepted", accepted); socket.on("call:join-ready", joinReady); socket.on("call:signal", signal); socket.on("call:ended", ended); socket.on("call:settlement", settlement);
    return () => { socket.off("call:incoming", incoming); socket.off("call:scheduled-outgoing", scheduledOutgoing); socket.off("call:reminder", reminder); socket.off("call:accepted", accepted); socket.off("call:join-ready", joinReady); socket.off("call:signal", signal); socket.off("call:ended", ended); socket.off("call:settlement", settlement); };
  }, [closeCall, createPeer, updateCall]);

  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStreamRef.current;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStreamRef.current;
  }, [call?.state]);

  useEffect(() => {
    if (call?.state !== "ACTIVE") return undefined;
    const started = call.connectedAt || Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [call?.connectedAt, call?.state]);

  const startCall = useCallback(async (person, type = "AUDIO") => {
    if (!person?.id || callRef.current) return;
    setError("");
    setCallTopic("");
    setPriority(false);
    updateCall({ id: null, type, direction: "OUTGOING", state: "OFFER", person, paid: false, offerLoading: true, priceStars: 0, priorityPriceStars: 200, durationMinutes: 0, walletBalance: 0 });
    try {
      const offer = await callService.getPaidOffer(person.id).then((response) => response.data.data);
      if (!offer.enabled) throw new Error("This creator is not accepting calls right now.");
      updateCall((current) => current ? { ...current, paid: true, offerLoading: false, ...offer } : current);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || __msg("system.copy.35a3f857d107"));
      updateCall((current) => current ? { ...current, offerLoading: false, offerUnavailable: true } : current);
    }
  }, [updateCall]);

  const confirmPaidCall = async () => {
    const current = callRef.current;
    if (!current?.paid || current.offerLoading || current.offerUnavailable || current.state !== "OFFER" || requestBusy) return;
    setError("");
    if (!callTopic.trim()) {
      setError(__msg("context.addOneLineAboutWhatYouWantToDiscuss"));
      return;
    }
    setRequestBusy(true);
    try {
      const key = globalThis.crypto?.randomUUID?.() || `paid-call-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const result = await callService.requestPaidCall(current.person.id, current.type, key, callTopic.trim(), priority).then((response) => response.data.data);
      updateCall((value) => ({ ...value, id: result.call.id, state: "REQUESTED", topic: callTopic.trim(), priority, priceStars: result.call.priceStars, settlementStatus: result.call.settlementStatus, durationLimitSeconds: result.call.durationLimitSeconds }));
    } catch (requestError) {
      setError(requestError.response?.data?.code === "INSUFFICIENT_STARS" ? __msg("system.copy.67d811337879") : requestError.response?.data?.message || requestError.message || __msg("system.copy.e50057942981"));
      updateCall((value) => value ? { ...value, state: "OFFER" } : value);
    } finally {
      setRequestBusy(false);
    }
  };

  const joinPaidCall = async () => {
    const current = callRef.current;
    if (!current?.paid || current.state !== "JOIN_READY") return;
    setError("");
    try {
      await ensureMedia(current.type);
      const peer = await createPeer();
      getMessageSocket()?.emit("call:join", { callId: current.id }, async (response) => {
        if (!response?.ok) { setError(response?.message || __msg("system.copy.b1cbf1011bb4")); closeCall("MISSED"); return; }
        try {
          const offer = await peer.createOffer();
          await peer.setLocalDescription(offer);
          getMessageSocket()?.emit("call:signal", { callId: current.id, description: peer.localDescription });
          updateCall((value) => value ? { ...value, state: "CONNECTING" } : value);
        } catch (requestError) { setError(requestError.message || __msg("system.copy.6023ff6edc8a")); closeCall("FAILED"); }
      });
    } catch (requestError) { setError(requestError.name === "NotAllowedError" ? __msg("system.copy.f5d1e12f7236") : __msg("system.copy.27f618b572fc")); closeCall("FAILED"); }
  };

  const acceptCall = async () => {
    try {
      await ensureMedia(callRef.current.type);
      await createPeer();
      getMessageSocket()?.emit("call:accept", { callId: callRef.current.id }, (response) => response?.ok ? updateCall((current) => ({ ...current, state: response.waitingForJoin ? "WAITING_FOR_JOIN" : "CONNECTING" })) : closeCall("MISSED"));
    } catch (requestError) { setError(requestError.name === "NotAllowedError" ? __msg("system.copy.2245b89e86c3") : __msg("system.copy.ff95d26477fe")); getMessageSocket()?.emit("call:decline", { callId: callRef.current.id }); closeCall("FAILED"); }
  };
  const declineCall = () => { if (callRef.current?.direction === "INCOMING") getMessageSocket()?.emit("call:decline", { callId: callRef.current.id }); else getMessageSocket()?.emit("call:end", { callId: callRef.current?.id, reason: "CANCELED" }); closeCall(); };
  const endCall = () => { getMessageSocket()?.emit("call:end", { callId: callRef.current?.id, reason: "HANGUP" }); closeCall(); };
  const toggleMute = () => { const next = !muted; localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; }); setMuted(next); };
  const toggleCamera = () => { const next = !cameraOff; localStreamRef.current?.getVideoTracks().forEach((track) => { track.enabled = !next; }); setCameraOff(next); };
  const final = ["ENDED", "DECLINED", "MISSED", "FAILED"].includes(call?.state);
  const shownSeconds = call?.paid && call?.durationLimitSeconds ? Math.max(0, call.durationLimitSeconds - elapsed) : elapsed;
  const time = `${String(Math.floor(shownSeconds / 60)).padStart(2, "0")}:${String(shownSeconds % 60).padStart(2, "0")}`;
  const priorityPrice = Number(call?.priorityPriceStars || 200);
  const totalPrice = Number(call?.priceStars || 0) + (priority ? priorityPrice : 0);
  const canShowReminder = !call || (call.direction === "OUTGOING" && call.state === "REQUESTED");

  useEffect(() => {
    if (call?.state !== "OFFER") {
      setOfferPosition({});
      return undefined;
    }
    const centerColumn = document.querySelector(".social-center-scroll");
    const updatePosition = () => {
      if (!centerColumn) return setOfferPosition({});
      const bounds = centerColumn.getBoundingClientRect();
      setOfferPosition({ "--call-offer-center-x": `${bounds.left + (bounds.width / 2)}px` });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    const observer = typeof ResizeObserver === "undefined" || !centerColumn ? null : new ResizeObserver(updatePosition);
    observer?.observe(centerColumn);
    return () => {
      window.removeEventListener("resize", updatePosition);
      observer?.disconnect();
    };
  }, [call?.state]);

  return <CallContext.Provider value={{ activeCall: call, startCall }}>
    {children}
    {callReminder && canShowReminder ? createPortal(<div className="call-reminder-backdrop fixed inset-0 z-[9998] bg-black/70 backdrop-blur-[3px]" role="presentation" style={reminderPosition}>
      <section aria-labelledby="call-reminder-title" aria-modal="true" className="call-reminder-sheet fixed top-1/2 w-[calc(100vw-2rem)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] border border-[#2c745b] bg-[#111923] px-6 pb-6 pt-7 text-center text-white shadow-[0_22px_80px_rgba(0,0,0,.65)]" role="dialog">
        <button aria-label={__msg("context.closeCallReminder")} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-white/45 hover:bg-white/5 hover:text-white" onClick={dismissReminder} type="button"><FiX /></button>
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#193b39] text-[24px] text-[#59d89b]"><FiClock /></span>
        <p className="mt-5 text-[10px] font-black uppercase tracking-[.18em] text-[#59d89b]">{__msg("context.callReminder")}</p>
        <h2 className="mt-2 text-xl font-black" id="call-reminder-title">{__msg("profile.callWith")} {callReminder.person?.displayName || __msg("context.yourContact")} {__msg("context.in10Minutes")}</h2>
        <p className="mt-2 text-xs text-[#7898bd]">{new Date(callReminder.scheduledFor).toLocaleTimeString(__uiLocale(), { hour: "2-digit", minute: "2-digit" })} {__msg("context.openSeenAndBeReadyToConnect")}</p>
        <div className="mt-5 rounded-xl border border-[#2c745b]/60 bg-[#193b39]/35 px-4 py-3 text-[10px] leading-4 text-[#9ab5c5]">{__msg("context.bothOfYouWillReceiveTheCallPromptAutomatically")}</div>
        <button className="mt-5 w-full rounded-xl bg-[#8fc5ff] py-3 text-sm font-black text-[#07101a]" onClick={dismissReminder} type="button">{__msg("context.gotIt")}</button>
      </section>
    </div>, document.body) : null}
    {call && !(call.direction === "OUTGOING" && call.state === "REQUESTED") && createPortal(<div className={`fixed inset-0 z-[9999] flex text-white ${call.state === "OFFER" ? "call-offer-backdrop items-end justify-center bg-black/70 backdrop-blur-[2px]" : "items-center justify-center bg-[#06080c]"}`} style={call.state === "OFFER" ? offerPosition : undefined}>
      {call.type === "VIDEO" && !final ? <video autoPlay className="absolute inset-0 h-full w-full object-cover" playsInline ref={remoteVideoRef} /> : null}
      <audio autoPlay ref={remoteAudioRef} />
      {call.state !== "OFFER" ? <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/75" /> : null}
      {call.type === "VIDEO" && localStreamRef.current ? <video autoPlay className="absolute right-4 top-4 z-10 h-36 w-24 rounded-2xl border border-white/20 bg-black object-cover shadow-2xl" muted playsInline ref={localVideoRef} /> : null}
      <div className={`relative z-10 flex w-full flex-col items-center text-center ${call.state === "OFFER" ? "call-offer-sheet max-h-[88vh] max-w-[440px] justify-start rounded-t-[24px] border border-b-0 border-[#26374a] bg-[#080b0f] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl" : "h-full max-w-md justify-between px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-16"}`}>
        {call.state === "OFFER" ? <div className="mb-4 h-1 w-8 rounded-full bg-white/30" /> : null}
        {call.state === "OFFER" ? <div className="relative w-full"><button aria-label={__msg("context.closeCallOffer")} className="absolute right-0 top-0 grid h-9 w-9 place-items-center rounded-full text-white/50 hover:bg-white/5 hover:text-white" disabled={requestBusy} onClick={() => closeCall()} type="button"><FiX /></button><FanAvatar name={call.person?.displayName || "Call"} size="h-16 w-16" src={call.person?.avatarUrl} /><h2 className="mt-5 text-lg font-black">{__msg("profile.callWith")} {call.person?.displayName?.split(" ")[0] || __msg("financial.creator")}</h2><p className="mt-1 text-xs text-[#c7e2ff]">{__msg("context.aRealVoiceOneOnOneJustYouAnd")} {call.person?.displayName?.split(" ")[0] || __msg("context.them")}.</p><p className="mt-5 text-xl font-black"><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] object-contain align-[-0.12em]" src="/brand/goldcoin.png" /> {call.priceStars} <span className="text-[11px] font-medium text-white/40">· {call.durationMinutes} {__msg("messages.min")}</span></p></div> : <div><FanAvatar name={call.person?.displayName || "Call"} size="h-24 w-24" src={call.person?.avatarUrl} /><h2 className="mt-5 text-2xl font-black">{call.person?.displayName || __msg("context.call")}</h2><p className="mt-2 text-sm text-white/65">{final ? call.state === "DECLINED" ? __msg("context.callDeclined") : call.state === "MISSED" ? __msg("context.noAnswerStarsRefunded") : call.state === "FAILED" ? __msg("context.callFailed") : __msg("context.callEnded") : call.state === "ACTIVE" ? time : call.state === "REQUESTED" ? call.direction === "INCOMING" ? __msg("context.paidCallRequest", { value0: call.priceStars }) : __msg("context.callRequestedWaitingForCreator") : call.state === "JOIN_READY" ? __msg("context.acceptedYourCall", { value0: call.person?.displayName?.split(" ")[0] || "Creator" }) : call.state === "WAITING_FOR_JOIN" ? __msg("context.acceptedWaitingForFanToJoin") : call.direction === "INCOMING" && call.state === "RINGING" ? __msg("context.incoming", { value0: call.paid ? __msg("CallContext.paidCallValue0", { value0: call.priceStars }) : __msg(call.type === "VIDEO" ? "context.videoCall" : "context.audioCall") }) : call.state === "CONNECTING" ? __msg("context.connecting") : __msg("context.ringing")}</p>{call.topic ? <p className="mx-auto mt-3 max-w-xs text-xs italic text-white/55">“{call.topic}”</p> : null}{call.priority ? <p className="mt-2 text-[10px] font-black uppercase tracking-widest text-[#9CCBFF]">{__msg("context.priorityRequest")}</p> : null}{call.paid ? <p className="mt-2 text-[11px] font-bold text-[#9CCBFF]"><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{call.priceStars} · {call.settlementStatus === "HELD" ? __msg("context.heldUntilConnected") : call.settlementStatus === "CAPTURED" ? __msg("context.callDelivered") : call.settlementStatus === "REFUNDED" ? __msg("context.refunded") : ""}</p> : null}{error ? <p className="mt-3 text-xs text-red-300">{__systemMessage(error)}</p> : null}</div>}
        {!final ? call.state === "OFFER" ? <div className="mt-5 w-full text-start"><label className="text-[10px] font-black uppercase tracking-[.18em] text-white/45" htmlFor="paid-call-topic">{__msg("context.whatIsTheCallAbout")}</label><input autoFocus className="mt-3 h-12 w-full rounded-xl border border-white/10 bg-white/[0.025] px-4 text-sm outline-none placeholder:text-white/35 focus:border-[#9CCBFF]/60" disabled={requestBusy} id="paid-call-topic" maxLength={160} onChange={(event) => { setCallTopic(event.target.value); if (error) setError(""); }} placeholder={__msg("context.oneLineReadsItAndDecides", { value0: call.person?.displayName?.split(" ")[0] || "the creator" })} value={callTopic} /><button aria-pressed={priority} className={`mt-3 flex w-full items-center gap-3 rounded-xl border p-3 text-start ${priority ? "border-[#9CCBFF]/60 bg-[#9CCBFF]/10" : "border-white/10 bg-white/[0.035]"}`} disabled={requestBusy} onClick={() => setPriority((value) => !value)} type="button"><FiZap className="text-[#9CCBFF]" /><span className="min-w-0 flex-1"><b className="block text-sm">{__msg("context.priority")}<img alt={__msg("profile.coins")} className="mx-1 inline-block h-[1em] w-[1em] object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{priorityPrice}</b><small className="block text-[9px] text-white/40">{__msg("context.yourRequestIsFirstIn")} {call.person?.displayName?.split(" ")[0] || __msg("context.theCreator")}{__msg("context.sQueue")}</small></span><span className={`relative h-6 w-10 rounded-full ${priority ? "bg-[#8fc5ff]" : "bg-white/15"}`}><i className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${priority ? "left-5" : "left-1"}`} /></span></button><p className="mt-3 text-[9px] leading-4 text-white/40">{call.person?.displayName?.split(" ")[0] || __msg("context.theCreator_b2ecc4")} {__msg("context.readsYourTopicAndDecidesStarsAreHeldNow")}</p><div className="mt-3 flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.035] p-3 text-[9px] leading-4 text-white/60"><FiLock className="mt-0.5 shrink-0 text-emerald-400" /><span>{__msg("context.theCallHappensInsideSeenNumbersAndContactsAre")}</span></div>{error ? <p className="mt-3 text-center text-xs text-red-300">{__systemMessage(error)}</p> : null}<button className="mt-3 w-full rounded-xl bg-[#84b6fb] py-3.5 text-sm font-black text-[#080b0f] shadow-[0_8px_24px_rgba(132,182,251,.2)] disabled:opacity-40" disabled={requestBusy || !callTopic.trim() || Number(call.walletBalance) < totalPrice} onClick={confirmPaidCall} type="button">{requestBusy ? __msg("context.requesting") : __msg("context.requestTheCall", { value0: totalPrice })}</button>{Number(call.walletBalance) < totalPrice ? <p className="mt-2 text-center text-[10px] text-red-300">{__msg("context.notEnoughStarsBalance")} {call.walletBalance}</p> : <p className="mt-2 text-center text-[9px] text-white/30">{__msg("context.reminderBeforeTheCallTimeWithin48h")}</p>}</div> : call.state === "JOIN_READY" ? <div className="w-full"><p className="mb-4 text-sm text-white/65">{Math.round((call.durationLimitSeconds || 0) / 60)} {__msg("profile.minGuaranteedOrRefunded")}</p><button className="w-full rounded-full bg-[#9CCBFF] py-3 text-sm font-black text-[#0A0C0F]" onClick={joinPaidCall} type="button">{__msg("context.joinTheCall")}</button></div> : <div className="flex items-center gap-5">{call.direction === "INCOMING" && ["REQUESTED", "RINGING"].includes(call.state) ? <><button aria-label={__msg("context.declineCall")} className="grid h-16 w-16 place-items-center rounded-full bg-red-500 text-2xl shadow-xl" onClick={declineCall} type="button"><FiPhone className="rotate-[135deg]" /></button><button aria-label={__msg("context.acceptCall")} className="grid h-16 w-16 place-items-center rounded-full bg-emerald-500 text-2xl shadow-xl" onClick={acceptCall} type="button"><FiPhone /></button></> : call.state === "REQUESTED" ? <button className="rounded-full border border-white/20 px-6 py-3 text-sm font-bold text-white/65" onClick={declineCall} type="button">{__msg("context.cancelRequest")}</button> : <><button aria-label={muted ? __msg("profile.unmute") : __msg("profile.mute")} className={`grid h-[52px] w-[52px] place-items-center rounded-full text-xl ${muted ? "bg-white text-black" : "bg-white/15"}`} onClick={toggleMute} type="button">{muted ? <FiMicOff /> : <FiMic />}</button>{call.type === "VIDEO" ? <button aria-label={cameraOff ? __msg("context.turnCameraOn") : __msg("context.turnCameraOff")} className={`grid h-[52px] w-[52px] place-items-center rounded-full text-xl ${cameraOff ? "bg-white text-black" : "bg-white/15"}`} onClick={toggleCamera} type="button">{cameraOff ? <FiVideoOff /> : <FiVideo />}</button> : null}<button aria-label={__msg("context.endCall")} className="grid h-16 w-16 place-items-center rounded-full bg-red-500 text-2xl shadow-xl" onClick={endCall} type="button"><FiPhone className="rotate-[135deg]" /></button></>}</div> : <div />}
      </div>
    </div>, document.body)}
  </CallContext.Provider>;
}
