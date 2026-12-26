"use client";

import React, { useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useSiteModal } from "@/hooks/useSiteModal";

export interface ViewerImage {
  url: string;
  caption: string;
}

/** Full-screen picture viewer: arrow keys / buttons to move, Escape to close. */
export function ImageViewer({
  images,
  index,
  onIndex,
  onClose,
}: {
  images: ViewerImage[];
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const open = index !== null && Boolean(images[index]);
  useSiteModal(open);

  useEffect(() => {
    if (!open || index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex((index + 1) % images.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, images.length, onIndex]);

  if (!open || index === null) return null;
  const image = images[index];
  const button =
    "grid size-11 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/30 cursor-pointer";
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Content
        aria-describedby={undefined}
        className="fixed inset-0 z-[80] flex flex-col bg-slate-950 text-white focus:outline-none"
      >
        <div className="flex items-center justify-between gap-3 p-3 sm:p-4">
          <Dialog.Title className="min-w-0 truncate text-sm font-medium">
            {image.caption} <span className="text-white/60">({index + 1}/{images.length})</span>
          </Dialog.Title>
          <Dialog.Close aria-label="Close" className={button}>
            <X className="size-5" />
          </Dialog.Close>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center px-3">
          <img src={image.url} alt={image.caption} className="max-h-full max-w-full object-contain" />
        </div>
        {images.length > 1 && (
          <div className="flex justify-center gap-3 p-3 sm:p-4">
            <button
              type="button"
              aria-label="Previous picture"
              className={button}
              onClick={() => onIndex((index - 1 + images.length) % images.length)}
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Next picture"
              className={button}
              onClick={() => onIndex((index + 1) % images.length)}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}
