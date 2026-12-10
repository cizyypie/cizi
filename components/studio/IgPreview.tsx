"use client";

import { useState, type ReactNode } from "react";
import { Icon, IgIcon } from "./shared";

/**
 * A phone-sized, Instagram-style frame for previewing a post. It's a lookalike drawn here
 * (no Instagram logo or assets) and it has no download controls on purpose.
 */

function Avatar({ handle, size = 32 }: { handle: string; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple to-terracotta p-[2px]"
      style={{ width: size, height: size }}
    >
      <span className="flex h-full w-full items-center justify-center rounded-full bg-[#111] text-xs font-semibold uppercase text-ink">
        {handle.slice(0, 1)}
      </span>
    </span>
  );
}

function Caption({ handle, caption, question }: { handle: string; caption: string; question: string }) {
  const [open, setOpen] = useState(false);
  const full = [caption, question].filter(Boolean).join("\n\n");
  const short = full.split("\n")[0];
  return (
    <p className="whitespace-pre-line text-[13px] leading-[18px]">
      <span className="mr-1.5 font-semibold">{handle}</span>
      {open ? full : short}
      {!open && full !== short && (
        <button onClick={() => setOpen(true)} className="ml-1 text-[#a8a8a8]">
          … more
        </button>
      )}
    </p>
  );
}

/** Feed post with swipeable slides. `slides` are already-scaled slide elements, `width` px wide. */
export function IgCarouselPreview(props: { handle: string; slides: ReactNode[]; width: number; caption: string; question: string }) {
  const [i, setI] = useState(0);
  const n = props.slides.length;
  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-black text-[#f5f5f5]" style={{ width: props.width }} onContextMenu={(e) => e.preventDefault()}>
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar handle={props.handle} />
        <span className="text-[13px] font-semibold">{props.handle}</span>
        <span className="ml-auto text-[#f5f5f5]">
          <Icon size={20}>{IgIcon.more}</Icon>
        </span>
      </div>

      <div className="relative" style={{ width: props.width, aspectRatio: "4 / 5" }}>
        <div className="flex h-full transition-transform duration-300" style={{ transform: `translateX(-${i * props.width}px)` }}>
          {props.slides.map((s, k) => (
            <div key={k} className="shrink-0" style={{ width: props.width }}>
              {s}
            </div>
          ))}
        </div>
        <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px]">
          {i + 1}/{n}
        </span>
        {i > 0 && (
          <button onClick={() => setI(i - 1)} className="absolute left-2 top-1/2 h-7 w-7 -translate-y-1/2 rounded-full bg-white/85 text-black">
            ‹
          </button>
        )}
        {i < n - 1 && (
          <button onClick={() => setI(i + 1)} className="absolute right-2 top-1/2 h-7 w-7 -translate-y-1/2 rounded-full bg-white/85 text-black">
            ›
          </button>
        )}
      </div>

      <div className="relative flex items-center gap-4 px-3 pb-1 pt-2.5">
        <Icon>{IgIcon.heart}</Icon>
        <Icon>{IgIcon.comment}</Icon>
        <Icon>{IgIcon.send}</Icon>
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 gap-1">
          {props.slides.map((_, k) => (
            <span key={k} className={`h-1.5 w-1.5 rounded-full ${k === i ? "bg-[#4f9cf9]" : "bg-[#555]"}`} />
          ))}
        </div>
        <span className="ml-auto">
          <Icon>{IgIcon.save}</Icon>
        </span>
      </div>
      <div className="space-y-1 px-3 pb-4 pt-1.5">
        <Caption handle={props.handle} caption={props.caption} question={props.question} />
        <p className="text-[11px] uppercase tracking-wide text-[#a8a8a8]">just now</p>
      </div>
    </div>
  );
}

/** Reels-style full-screen frame around a 9:16 video preview. */
export function IgReelPreview(props: { handle: string; width: number; children: ReactNode; caption: string }) {
  const h = (props.width * 16) / 9;
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-line bg-black text-[#f5f5f5]" style={{ width: props.width, height: h }} onContextMenu={(e) => e.preventDefault()}>
      <div className="absolute inset-0">{props.children}</div>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3 text-[15px] font-semibold">
        <span>Reels</span>
      </div>
      <div className="pointer-events-none absolute bottom-24 right-3 flex flex-col items-center gap-5 text-[11px]">
        {[IgIcon.heart, IgIcon.comment, IgIcon.send, IgIcon.more].map((ic, k) => (
          <span key={k} className="flex flex-col items-center gap-1 drop-shadow">
            <Icon size={26}>{ic}</Icon>
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/70 to-transparent px-3 pb-4 pt-10">
        <div className="flex items-center gap-2">
          <Avatar handle={props.handle} size={28} />
          <span className="text-[13px] font-semibold">{props.handle}</span>
          <span className="rounded-md border border-white/60 px-2 py-0.5 text-[11px] font-semibold">Follow</span>
        </div>
        <p className="line-clamp-1 pr-12 text-[13px]">{props.caption}</p>
        <p className="text-[11px] text-[#d0d0d0]">♪ Original audio</p>
      </div>
    </div>
  );
}
