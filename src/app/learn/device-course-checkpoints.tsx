"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Anonymous, optional per-device learning checkpoints.
 * This stores only pathway/unit slugs and completion booleans in localStorage.
 * No identity, answers, submissions, uploads, accounts or network requests.
 * NEVER treat these self-marked checkpoints as verified competence.
 */
const PREFIX = "uda-learn-device-checkpoints-v1:";
const allowedPathways = new Set(["web-development", "python-programming", "data-analysis"]);
const safeUnit = (s: string) => /^[a-z][a-z0-9-]{2,79}$/.test(s);

type Props = {
  pathway: string;
  unitSlugs: string[];
  currentUnit?: string;
};

export default function DeviceCourseCheckpoints({ pathway, unitSlugs, currentUnit }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [available, setAvailable] = useState(true);
  const [done, setDone] = useState<string[]>([]);
  const expected = ["intro", ...unitSlugs];
  const valid = allowedPathways.has(pathway) &&
    unitSlugs.length === 3 && expected.every(safeUnit) &&
    new Set(expected).size === expected.length &&
    (!currentUnit || expected.includes(currentUnit));
  const key = PREFIX + pathway;

  const read = useCallback(() => {
    if (!valid) return;
    try {
      const raw = localStorage.getItem(key);
      const value: unknown = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(value)) { setDone([]); setAvailable(false); return; }
      setDone([...new Set(value.filter((s): s is string =>
        typeof s === "string" && expected.includes(s)))]);
      setAvailable(true);
    } catch {
      setDone([]);
      setAvailable(false);
    }
  }, [key, valid, unitSlugs.join("|")]);

  useEffect(() => {
    if (!valid) return;
    read();
    setLoaded(true);
    const onChange = (event: StorageEvent) => {
      if (event.key === key || event.key === null) read();
    };
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
  }, [key, read, valid]);

  const setUnit = (unit: string, completed: boolean) => {
    if (!valid || !available || !expected.includes(unit)) return;
    try {
      const next = expected.filter(s => completed ? (done.includes(s) || s === unit) :
        (done.includes(s) && s !== unit));
      localStorage.setItem(key, JSON.stringify(next));
      setDone(next);
    } catch {
      setAvailable(false);
    }
  };
  if (!valid || !loaded) return null;

  return (
    <section aria-label="Device-only learning checkpoints">
      <h2>Your progress on this device</h2>
      <p>This is an optional personal checklist saved in this browser only. It is not an account, project assessment, certificate or verified competency. Clearing browser storage removes it.</p>
      {!available ? <p role="status">This browser cannot save your checkpoints. You can still read all lessons and complete projects.</p> :
        <>
          <p role="status">{done.length} of {expected.length} units marked complete on this device.</p>
          {currentUnit ? (
            <button type="button" className="button" onClick={() => setUnit(currentUnit, !done.includes(currentUnit))} aria-pressed={done.includes(currentUnit)}>
              {done.includes(currentUnit) ? "Undo completion on this device" : "Mark this unit complete on this device"}
            </button>
          ) : (
            <ul>{expected.map((unit, index) => (
              <li key={unit}>
                <label>
                  <input type="checkbox" checked={done.includes(unit)} onChange={e => setUnit(unit, e.target.checked)} />
                  {" "}Unit {index + 1}{unit === "intro" ? " — Start from zero" : " — " + unit.replaceAll("-", " ")}
                </label>
              </li>
            ))}</ul>
          )}
        </>}
    </section>
  );
}
