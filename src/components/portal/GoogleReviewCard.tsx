"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ExternalLink, QrCode, Star } from "lucide-react";

interface GoogleReviewCardProps {
  qrImageUrl?: string;
  reviewUrl?: string;
  companyName?: string;
  heading?: string;
  description?: string;
}

export function GoogleReviewCard({
  qrImageUrl,
  reviewUrl,
  companyName,
  heading,
  description,
}: GoogleReviewCardProps) {
  const reduceMotion = useReducedMotion();
  const qr = qrImageUrl?.trim();
  const link = reviewUrl?.trim();
  if (!qr && !link) return null;

  const displayHeading =
    heading?.trim() ||
    `Share your experience${companyName ? ` with ${companyName}` : ""}`;
  const displayDescription =
    description?.trim() ||
    (qr && link
      ? "Scan the QR code with your phone camera or click below to leave us a review on Google."
      : qr
        ? "Scan the QR code with your phone camera to leave us a review on Google."
        : "Click below to read our Google reviews or share your feedback.");

  return (
    <div className="rounded-[28px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-800">
            <span className="flex items-center gap-0.5 text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="inline-flex"
                  animate={
                    reduceMotion
                      ? undefined
                      : {
                          scale: [1, 1.28, 1],
                          rotate: [0, -10, 10, 0],
                          y: [0, -2, 0],
                        }
                  }
                  transition={
                    reduceMotion
                      ? undefined
                      : {
                          duration: 1.6,
                          repeat: Infinity,
                          repeatDelay: 1.2,
                          delay: i * 0.14,
                          ease: "easeInOut",
                        }
                  }
                >
                  <Star className="size-3.5 fill-amber-400 text-amber-400" />
                </motion.span>
              ))}
            </span>
            <span>Google Reviews</span>
          </div>

          <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            {displayHeading}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {displayDescription}
          </p>

          {link && (
            <div className="pt-1">
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                <span>Write a Google Review</span>
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          )}
        </div>

        {qr && (
          <div className="flex flex-col items-center gap-2 shrink-0 self-start sm:self-center">
            <div className="size-36 sm:size-40 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm flex items-center justify-center">
              <img
                src={qr}
                alt="Google Review QR Code"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <QrCode className="size-3.5" />
              Scan to review on Google
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
