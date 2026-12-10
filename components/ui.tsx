"use client";

import { useState, type ReactNode } from "react";
import type { FormatTag } from "@/lib/types";

export function Segmented<T extends string>(props: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={props.label}
      className={`flex rounded-md border border-line p-0.5 text-xs ${props.disabled ? "opacity-40" : ""}`}
    >
      {props.options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={props.value === o.value}
          disabled={props.disabled}
          onClick={() => props.onChange(o.value)}
          className={`rounded px-2 py-1 transition-colors ${
            props.value === o.value ? "bg-ink/10 text-ink" : "text-mute hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "ghost";
  className?: string;
  title?: string;
}) {
  const base = "rounded-md px-3 py-1.5 text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed";
  const style =
    props.variant === "primary"
      ? "bg-ink text-canvas hover:bg-ink/90"
      : "border border-line text-mute hover:text-ink hover:border-ink/25";
  return (
    <button title={props.title} onClick={props.onClick} disabled={props.disabled} className={`${base} ${style} ${props.className ?? ""}`}>
      {props.children}
    </button>
  );
}

export function Panel(props: { title: string; step?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`flex min-h-0 flex-col rounded-xl border border-line bg-surface ${props.className ?? ""}`}>
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="text-sm font-medium">
          {props.step && <span className="mr-2 font-mono text-xs text-faint">{props.step}</span>}
          {props.title}
        </h2>
        {props.action}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{props.children}</div>
    </section>
  );
}

const FORMAT_COLORS: Record<FormatTag, string> = {
  "Short-Form": "bg-sage/15 text-sage",
  Carousel: "bg-purple/15 text-purple",
  "Long-Form": "bg-terracotta/15 text-terracotta",
};

export function FormatChip({ format }: { format: FormatTag }) {
  return <span className={`rounded px-1.5 py-0.5 text-[11px] ${FORMAT_COLORS[format]}`}>{format}</span>;
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded border border-line px-1.5 py-0.5 text-[11px] text-mute">{children}</span>;
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      className="text-xs text-faint hover:text-ink"
    >
      {done ? "copied" : "copy"}
    </button>
  );
}

export function Spinner({ label }: { label: string }) {
  return <p className="animate-pulse text-sm text-mute">{label}</p>;
}

export function ErrorNote({ message }: { message: string }) {
  return <p className="rounded-md border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-sm text-terracotta">{message}</p>;
}
