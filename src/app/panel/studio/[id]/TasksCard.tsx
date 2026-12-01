"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type T = { id: string; text: string; done: boolean; due?: string };
const rid = () => Math.random().toString(36).slice(2, 10);

// Lista zadań przy zleceniu: odhaczanie, terminy, typowe zadania jednym kliknięciem
export default function TasksCard({ id, initial, defaults }: { id: string; initial: T[]; defaults: string[] }) {
  const router = useRouter();
  const [tasks, setTasks] = useState<T[]>(initial);
  const [text, setText] = useState("");
  const [state, setState] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = (next: T[], now = false) => {
    setTasks(next);
    if (timer.current) clearTimeout(timer.current);
    const go = async () => {
      setState("Zapisuję…");
      const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "tasks", id, tasks: next }) }).catch(() => null);
      setState(res?.ok ? "" : "Nie udało się zapisać");
      if (res?.ok) router.refresh();
    };
    if (now) go();
    else timer.current = setTimeout(go, 700);
  };
  const open = tasks.filter((t) => !t.done).length;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });

  return (
    <div className="st-card st-tasks">
      <div className="st-survey-head">
        <h2>Zadania</h2>
        <span className={open ? "st-pill st-wait" : tasks.length ? "st-pill st-ok" : "st-pill st-mute"}>{tasks.length ? (open ? `Do zrobienia: ${open}` : "Wszystko zrobione ✓") : "Brak zadań"}</span>
      </div>
      {tasks.length > 0 && (
        <ul className="tk-list">
          {tasks.map((t) => (
            <li key={t.id} className={t.done ? "done" : t.due && t.due < today ? "late" : ""}>
              <label>
                <input type="checkbox" checked={t.done} onChange={(e) => save(tasks.map((x) => (x.id === t.id ? { ...x, done: e.target.checked } : x)), true)} />
                <span>{t.text}</span>
              </label>
              <input type="date" value={t.due ?? ""} onChange={(e) => save(tasks.map((x) => (x.id === t.id ? { ...x, due: e.target.value || undefined } : x)))} aria-label="Termin" />
              <button type="button" className="st-x" aria-label="Usuń zadanie" onClick={() => save(tasks.filter((x) => x.id !== t.id), true)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="tk-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          save([...tasks, { id: rid(), text: text.trim(), done: false }], true);
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Nowe zadanie, np. zamówić album" maxLength={200} />
        <button type="submit" className="st-btn ghost st-btn-sm">
          Dodaj
        </button>
      </form>
      {tasks.length === 0 && (
        <button type="button" className="st-text" onClick={() => save(defaults.map((x) => ({ id: rid(), text: x, done: false })), true)}>
          + Dodaj typowe zadania dla tego zlecenia
        </button>
      )}
      {state && <p className="st-msg">{state}</p>}
    </div>
  );
}
