"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Optional anonymous per-browser checklist. Only known public course unit keys
 * are stored, never names, identity, submissions or competency decisions.
 * No network calls or server writes. Clearing browser data removes progress.
 */
const PREFIX = "uda-learn-device-checkpoints-v1:";
const EMPTY = "[]";
const DISABLED = "__storage_unavailable__";
const allowed = new Set(["web-development", "python-programming", "data-analysis"]);
const safeUnit = (s: string) => /^[a-z][a-z0-9-]{2,79}$/.test(s);
const serverSnapshot = () => EMPTY;

type Props = { pathway: string; unitSlugs: string[]; currentUnit?: string };

export default function DeviceCourseCheckpoints({ pathway, unitSlugs, currentUnit }: Props) {
  const key = PREFIX + pathway;
  const unitKeys = ["intro", ...unitSlugs];
  const valid = allowed.has(pathway) && unitSlugs.length === 3 &&
    unitKeys.every(safeUnit) && new Set(unitKeys).size === unitKeys.length &&
    (!currentUnit || unitKeys.includes(currentUnit));

  const subscribe = useCallback((onStoreChange: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) onStoreChange();
    };
    const onLocal = (event: Event) => {
      if ((event as CustomEvent<string>).detail === key) onStoreChange();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("uda-checkpoints-updated", onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("uda-checkpoints-updated", onLocal);
    };
  }, [key]);
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(key) ?? EMPTY;
    } catch {
      return DISABLED;
    }
  }, [key]);

  const raw = useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);
  let done: string[] = [];
  let available = raw !== DISABLED;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) available = false;
    else done = [...new Set(parsed.filter((s): s is string =>
      typeof s === "string" && unitKeys.includes(s)))];
  } catch {
    available = false;
  }
  const toggle = (unit: string, marked: boolean) => {
    if (!valid || !available || !unitKeys.includes(unit)) return;
    const next = unitKeys.filter(s => marked ? (done.includes(s) || s === unit) :
      (done.includes(s) && s !== unit));
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent("uda-checkpoints-updated", { detail: key }));
    } catch {
      window.dispatchEvent(new CustomEvent("uda-checkpoints-updated", { detail: key }));
    }
  };
  if (!valid) return null;

  return (
    <section aria-label="Device-only learning checkpoints">
      <h2>Your progress on this device</h2>
      <p>This is an optional personal checklist saved in this browser only. It is not an account, project assessment, certificate or verified competency. Clearing browser storage removes it.</p>
      {!available ? <p role="status">This browser cannot save your checkpoints. You can still read all lessons and complete projects.</p> :
        <>
          <p role="status">{done.length} of {unitKeys.length} units marked complete on this device.</p>
          {currentUnit ? (
            <button type="button" className="button" onClick={() => toggle(currentUnit, !done.includes(currentUnit))} aria-pressed={done.includes(currentUnit)}>
              {done.includes(currentUnit) ? "Undo completion on this device" : "Mark this unit complete on this device"}
            </button>
          ) : (
            <ul>{unitKeys.map((unit, index) => (
              <li key={unit}>
                <label>
                  <input type="checkbox" checked={done.includes(unit)} onChange={e => toggle(unit, e.target.checked)} />
                  {" "}Unit {index + 1}{unit === "intro" ? " — Start from zero" : " — " + unit.replaceAll("-", " ")}
                </label>
              </li>
            ))}</ul>
          )}
        </>}
    </section>
  );
}
