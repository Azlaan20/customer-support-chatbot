import { useEffect, useRef, useState } from "react";
const config = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};
export function useDevice() {
  const [state, change] = useState("checking"),
    [progress, show] = useState("");
  const task = useRef(null);
  useEffect(() => {
    let mounted = true;
    async function detect() {
      try {
        const result = await globalThis.LanguageModel.availability(config);
        if (mounted) change(result);
      } catch {
        if (mounted) change("unavailable");
      }
    }
    detect();
    const cancel = () => task.current?.abort();
    window.addEventListener("pagehide", cancel);
    return () => {
      mounted = false;
      cancel();
      window.removeEventListener("pagehide", cancel);
    };
  }, []);
  async function start(work) {
    if (task.current) throw Error("Already running.");
    const control = new AbortController();
    task.current = control;
    const signal = control.signal;
    let session;
    const timeout = setTimeout(
      () => control.abort(),
      state === "available" ? 60000 : 600000,
    );
    try {
      show("Starting device AI…");
      session = await globalThis.LanguageModel.create({
        ...config,
        signal,
        monitor(m) {
          m.addEventListener("downloadprogress", (e) =>
            show("Downloading model " + Math.round(e.loaded * 100) + "%"),
          );
        },
      });
      signal.throwIfAborted();
      change("available");
      show("Thinking on this device…");
      const result = await work(session, signal);
      signal.throwIfAborted();
      return result;
    } catch {
      throw Error(
        signal.aborted
          ? "Device AI stopped."
          : "Device AI could not finish. Try shorter English text or use the standard mode.",
      );
    } finally {
      clearTimeout(timeout);
      task.current = null;
      show("");
      session?.destroy();
    }
  }
  return {
    start,
    cancel: () => task.current?.abort(),
    progress,
    ready: state === "available",
    supported: ["available", "downloadable", "downloading"].includes(state),
    hint:
      state === "checking"
        ? "Checking device AI…"
        : state === "available"
          ? "English · Runs on this device"
          : state === "downloadable" || state === "downloading"
            ? "First use downloads a large browser model. Use Wi-Fi."
            : "Device AI unavailable here. Try a supported desktop Chrome browser.",
  };
}
