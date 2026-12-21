"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSiteModal } from "@/hooks/useSiteModal";
import Swal from "sweetalert2";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  BadgeCheck,
  Building2,
  Camera,
  Home,
  ImagePlus,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  Ruler,
  Send,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import {
  FieldShell,
  siteInputClass,
  sitePrimaryButtonClass,
  tint,
} from "@/components/portal/site-ui";
import {
  GUEST_AMENITY_OPTIONS,
  GUEST_AREA_UNITS,
  GUEST_FACING_OPTIONS,
  GUEST_FURNISHING_OPTIONS,
  GUEST_MAX_IMAGES,
  GUEST_POSSESSION_OPTIONS,
  GUEST_PROPERTY_CATEGORIES,
  GUEST_PROPERTY_TYPES,
  guestCategoryHasRooms,
} from "@/lib/guestProperty";

interface RegisterPropertyCTAProps {
  adminId?: string;
  agencySlug?: string;
  agencyName?: string;
  /** "modern" for Template 2 / Default, "classic" for Template 1 */
  variant?: "modern" | "classic";
  /** Custom wording (Signature Showcase → Home page); empty keeps the default. */
  copy?: { title?: string; text?: string; button?: string; badge?: string; points?: string[]; note?: string };
}

type FormState = {
  propertyCategory: string;
  propertyType: string;
  transactionType: "Sale" | "Rent" | "Lease";
  title: string;
  price: string;
  monthlyRent: string;
  securityDeposit: string;
  isNegotiable: boolean;
  area: string;
  areaUnit: string;
  bedrooms: string;
  bathrooms: string;
  furnishing: string;
  floorNumber: string;
  totalFloors: string;
  facing: string;
  parking: string;
  ageOfProperty: string;
  possessionStatus: string;
  amenities: string[];
  description: string;
  address: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  ownerWhatsApp: string;
  ownerType: "Owner" | "Builder" | "Agent";
  website: string; // honeypot
};

const EMPTY_FORM: FormState = {
  propertyCategory: "Residential",
  propertyType: "apartment",
  transactionType: "Sale",
  title: "",
  price: "",
  monthlyRent: "",
  securityDeposit: "",
  isNegotiable: false,
  area: "",
  areaUnit: "Sq. Ft.",
  bedrooms: "",
  bathrooms: "",
  furnishing: "",
  floorNumber: "",
  totalFloors: "",
  facing: "",
  parking: "",
  ageOfProperty: "",
  possessionStatus: "",
  amenities: [],
  description: "",
  address: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  ownerName: "",
  ownerPhone: "",
  ownerEmail: "",
  ownerWhatsApp: "",
  ownerType: "Owner",
  website: "",
};

const STEPS = ["Property", "Location & Photos", "Your Details"] as const;

// site-ui imports this file indirectly (SiteShell → FloatingContactDock →
// RegisterPropertyBubble), so its exports must only be read at render time,
// never at module load — otherwise they are still uninitialised.
const getSelectClass = () => `${siteInputClass} cursor-pointer appearance-none`;

export function RegisterPropertyCTA({
  adminId,
  agencySlug,
  agencyName,
  variant = "modern",
  copy,
}: RegisterPropertyCTAProps) {
  const [open, setOpen] = useState(false);
  const isClassic = variant === "classic";

  return (
    <>
      <section className={`relative pt-8 pb-2 sm:py-20 ${isClassic ? "bg-paper" : ""}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`relative overflow-hidden px-6 py-10 sm:px-12 sm:py-14 text-white ${
              isClassic ? "rounded-md border-2 border-brass" : "rounded-[36px]"
            }`}
            style={{
              background:
                "radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
            }}
          >
            <div className="pointer-events-none absolute -right-16 -bottom-16 size-72 rounded-full opacity-20"
              style={{ background: "var(--brass)", filter: "blur(80px)" }} />
            <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] backdrop-blur-md">
                  <BadgeCheck className="size-3.5" /> {copy?.badge || "100% Free Listing"}
                </span>
                <h2 className="mt-4 text-3xl sm:text-4xl font-semibold tracking-tight">
                  {copy?.title || "Own a property? Register it for free."}
                </h2>
                <p className="mt-3 max-w-xl text-sm sm:text-base text-white/75 whitespace-pre-line">
                  {copy?.text || (
                    <>
                      Share your property details and photos{agencyName ? ` with ${agencyName}` : ""}.
                      Our team verifies every listing and connects you with genuine buyers and tenants —
                      no listing charges.
                    </>
                  )}
                </p>
                <ul className="mt-5 grid gap-2 text-sm text-white/85 sm:grid-cols-3">
                  {(copy?.points || ["Takes 2 minutes", "Verified buyers & tenants", "No hidden charges"]).filter(Boolean).map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <ShieldCheck className="size-4 shrink-0" style={{ color: "var(--brass)" }} /> {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col items-start gap-3 lg:items-end">
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="group inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 text-sm font-semibold text-slate-900 shadow-[0_20px_45px_-15px_rgba(0,0,0,0.5)] transition hover:-translate-y-0.5 cursor-pointer"
                >
                  <Home className="size-4" />
                  {copy?.button || "Register Your Property — Free"}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </button>
                {(copy?.note ?? "Sell or rent out — residential, commercial or land") && (
                  <span className="text-xs text-white/60">{copy?.note ?? "Sell or rent out — residential, commercial or land"}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <RegisterPropertyModal
        open={open}
        onClose={() => setOpen(false)}
        adminId={adminId}
        agencySlug={agencySlug}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Modal form                                                          */
/* ------------------------------------------------------------------ */

export function RegisterPropertyModal({
  open,
  onClose,
  adminId,
  agencySlug,
}: {
  open: boolean;
  onClose: () => void;
  adminId?: string;
  agencySlug?: string;
}) {
  // hide the floating chat buttons + lock page scroll while open
  useSiteModal(open);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // page-scroll lock is handled by useSiteModal above (a second lock here
    // used to restore "hidden" on close and freeze the page)
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, submitting]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const hasRooms = guestCategoryHasRooms(form.propertyCategory);
  const isSale = form.transactionType === "Sale";

  const warn = (text: string) =>
    Swal.fire({ icon: "warning", title: "Almost there", text, confirmButtonColor: "#0e3b2e" });

  const validateStep = (s: number): boolean => {
    if (s === 0) {
      if (form.title.trim().length < 3) return void warn("Please add a short title for your property."), false;
      if (!form.propertyType) return void warn("Please choose the property type."), false;
      if (isSale ? !Number(form.price) : !Number(form.monthlyRent)) {
        return void warn(isSale ? "Please enter the expected price." : "Please enter the monthly rent."), false;
      }
    }
    if (s === 1) {
      if (form.address.trim().length < 3) return void warn("Please enter the property address."), false;
      if (form.city.trim().length < 2) return void warn("Please enter the city."), false;
      if (uploading > 0) return void warn("Please wait for the photos to finish uploading."), false;
    }
    if (s === 2) {
      if (form.ownerName.trim().length < 2) return void warn("Please enter your name."), false;
      if (!/^[+\d][\d\s-]{6,18}$/.test(form.ownerPhone.trim())) return void warn("Please enter a valid mobile number."), false;
      if (form.ownerEmail.trim() && !/^\S+@\S+\.\S+$/.test(form.ownerEmail.trim())) {
        return void warn("Please enter a valid email or leave it empty."), false;
      }
    }
    return true;
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = GUEST_MAX_IMAGES - images.length;
    const list = Array.from(files).slice(0, Math.max(room, 0));
    if (list.length < files.length) {
      Swal.fire({ icon: "info", title: "Photo limit", text: `You can add up to ${GUEST_MAX_IMAGES} photos.`, confirmButtonColor: "#0e3b2e" });
    }
    for (const file of list) {
      setUploading((n) => n + 1);
      try {
        const fd = new FormData();
        fd.append("file", file);
        if (adminId) fd.append("adminId", adminId);
        if (agencySlug) fd.append("agencySlug", agencySlug);
        const res = await fetch("/api/public/guest-properties/upload", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Upload failed");
        setImages((prev) => (prev.length < GUEST_MAX_IMAGES ? [...prev, json.data.fileUrl] : prev));
      } catch (err: any) {
        Swal.fire({ icon: "error", title: "Photo not uploaded", text: `${file.name}: ${err.message}`, confirmButtonColor: "#0e3b2e" });
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = "";
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setImages([]);
    setStep(0);
  };

  const handleSubmit = async () => {
    if (![0, 1, 2].every((s) => validateStep(s))) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/guest-properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          adminId: adminId || undefined,
          agencySlug: agencySlug || undefined,
          price: isSale ? form.price : undefined,
          monthlyRent: isSale ? undefined : form.monthlyRent,
          securityDeposit: isSale ? undefined : form.securityDeposit,
          images,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Submission failed");

      onClose();
      reset();
      Swal.fire({
        icon: "success",
        title: "Property submitted!",
        html: `<div style="font-size:13px;color:#1d2a24">
          <p>Thank you! Your reference number is <strong>${json.data.referenceId}</strong>.</p>
          <p style="margin-top:8px;color:#6b6a60">Our team will review the details and contact you shortly.</p>
        </div>`,
        confirmButtonColor: "#0e3b2e",
      });
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Could not submit", text: err.message, confirmButtonColor: "#0e3b2e" });
    } finally {
      setSubmitting(false);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
      active ? "border-transparent text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
    }`;
  const chipStyle = (active: boolean) => (active ? { background: "var(--ink-green)" } : undefined);

  return (
    <AnimatePresence>
      {open && (
        <div className="site-modal-frame fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && onClose()}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="site-modal-panel relative z-10 flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[32px] bg-white shadow-[0_40px_100px_-30px_rgba(0,0,0,0.6)]"
            role="dialog"
            aria-modal="true"
            aria-label="Register your property"
          >
            {/* Header */}
            <div
              className="relative shrink-0 px-6 sm:px-7 pt-6 pb-5 text-white"
              style={{
                background:
                  "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 55%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">Free listing</span>
              <h3 className="mt-1 text-xl font-semibold tracking-tight">Register your property</h3>
              <div className="mt-4 flex items-center gap-2">
                {STEPS.map((label, i) => (
                  <div key={label} className="flex flex-1 flex-col gap-1.5">
                    <div className="h-1 rounded-full bg-white/20 overflow-hidden">
                      <div className="h-full rounded-full bg-white transition-all duration-300" style={{ width: i <= step ? "100%" : "0%" }} />
                    </div>
                    <span className={`text-[10px] font-semibold ${i === step ? "text-white" : "text-white/55"}`}>
                      {i + 1}. {label}
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Close"
                className="absolute right-5 top-5 grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/30 transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 sm:p-7 space-y-4">
              {/* Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              {step === 0 && (
                <>
                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-500">I want to</p>
                    <div className="flex flex-wrap gap-2">
                      {(["Sale", "Rent", "Lease"] as const).map((t) => (
                        <button key={t} type="button" onClick={() => set("transactionType", t)}
                          className={chip(form.transactionType === t)} style={chipStyle(form.transactionType === t)}>
                          {t === "Sale" ? "Sell" : t === "Rent" ? "Rent out" : "Lease out"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-500">Property category</p>
                    <div className="flex flex-wrap gap-2">
                      {GUEST_PROPERTY_CATEGORIES.map((c) => (
                        <button key={c} type="button"
                          onClick={() => setForm((f) => ({ ...f, propertyCategory: c, propertyType: GUEST_PROPERTY_TYPES[c][0].value }))}
                          className={chip(form.propertyCategory === c)} style={chipStyle(form.propertyCategory === c)}>
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FieldShell label="Property type" icon={<Building2 className="size-3.5" />} required>
                      <select value={form.propertyType} onChange={(e) => set("propertyType", e.target.value)} className={getSelectClass()}>
                        {GUEST_PROPERTY_TYPES[form.propertyCategory].map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </FieldShell>
                    <FieldShell label="Title" icon={<Home className="size-3.5" />} required>
                      <input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={150}
                        placeholder="e.g. 2 BHK flat near Metro" className={siteInputClass} />
                    </FieldShell>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {isSale ? (
                      <FieldShell label="Expected price (₹)" icon={<IndianRupee className="size-3.5" />} required>
                        <input type="number" min={0} inputMode="numeric" value={form.price}
                          onChange={(e) => set("price", e.target.value)} placeholder="e.g. 4500000" className={siteInputClass} />
                      </FieldShell>
                    ) : (
                      <>
                        <FieldShell label="Monthly rent (₹)" icon={<IndianRupee className="size-3.5" />} required>
                          <input type="number" min={0} inputMode="numeric" value={form.monthlyRent}
                            onChange={(e) => set("monthlyRent", e.target.value)} placeholder="e.g. 18000" className={siteInputClass} />
                        </FieldShell>
                        <FieldShell label="Security deposit (₹)" icon={<IndianRupee className="size-3.5" />}>
                          <input type="number" min={0} inputMode="numeric" value={form.securityDeposit}
                            onChange={(e) => set("securityDeposit", e.target.value)} placeholder="Optional" className={siteInputClass} />
                        </FieldShell>
                      </>
                    )}
                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      <FieldShell label="Area" icon={<Ruler className="size-3.5" />}>
                        <input type="number" min={0} inputMode="decimal" value={form.area}
                          onChange={(e) => set("area", e.target.value)} placeholder="e.g. 1150" className={siteInputClass} />
                      </FieldShell>
                      <FieldShell label="Unit">
                        <select value={form.areaUnit} onChange={(e) => set("areaUnit", e.target.value)} className={getSelectClass()}>
                          {GUEST_AREA_UNITS.map((u) => <option key={u}>{u}</option>)}
                        </select>
                      </FieldShell>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                    <input type="checkbox" checked={form.isNegotiable} onChange={(e) => set("isNegotiable", e.target.checked)}
                      className="size-4 rounded" style={{ accentColor: "var(--ink-green)" }} />
                    Price is negotiable
                  </label>

                  {hasRooms && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <FieldShell label="Bedrooms (BHK)">
                          <select value={form.bedrooms} onChange={(e) => set("bedrooms", e.target.value)} className={getSelectClass()}>
                            <option value="">Select</option>
                            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}{n === 6 ? "+" : ""}</option>)}
                          </select>
                        </FieldShell>
                        <FieldShell label="Bathrooms">
                          <select value={form.bathrooms} onChange={(e) => set("bathrooms", e.target.value)} className={getSelectClass()}>
                            <option value="">Select</option>
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}{n === 5 ? "+" : ""}</option>)}
                          </select>
                        </FieldShell>
                        <FieldShell label="Furnishing" className="col-span-2 sm:col-span-1">
                          <select value={form.furnishing} onChange={(e) => set("furnishing", e.target.value)} className={getSelectClass()}>
                            <option value="">Select</option>
                            {GUEST_FURNISHING_OPTIONS.map((o) => <option key={o}>{o}</option>)}
                          </select>
                        </FieldShell>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <FieldShell label="Floor no.">
                          <input type="number" min={0} value={form.floorNumber} onChange={(e) => set("floorNumber", e.target.value)} className={siteInputClass} />
                        </FieldShell>
                        <FieldShell label="Total floors">
                          <input type="number" min={0} value={form.totalFloors} onChange={(e) => set("totalFloors", e.target.value)} className={siteInputClass} />
                        </FieldShell>
                        <FieldShell label="Facing">
                          <select value={form.facing} onChange={(e) => set("facing", e.target.value)} className={getSelectClass()}>
                            <option value="">Select</option>
                            {GUEST_FACING_OPTIONS.map((o) => <option key={o}>{o}</option>)}
                          </select>
                        </FieldShell>
                        <FieldShell label="Possession">
                          <select value={form.possessionStatus} onChange={(e) => set("possessionStatus", e.target.value)} className={getSelectClass()}>
                            <option value="">Select</option>
                            {GUEST_POSSESSION_OPTIONS.map((o) => <option key={o}>{o}</option>)}
                          </select>
                        </FieldShell>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FieldShell label="Parking">
                          <input value={form.parking} onChange={(e) => set("parking", e.target.value)} maxLength={60}
                            placeholder="e.g. 1 Covered" className={siteInputClass} />
                        </FieldShell>
                        <FieldShell label="Age of property">
                          <input value={form.ageOfProperty} onChange={(e) => set("ageOfProperty", e.target.value)} maxLength={40}
                            placeholder="e.g. 3 years" className={siteInputClass} />
                        </FieldShell>
                      </div>
                      <div>
                        <p className="mb-2 text-xs font-semibold text-slate-500">Amenities</p>
                        <div className="flex flex-wrap gap-2">
                          {GUEST_AMENITY_OPTIONS.map((a) => {
                            const active = form.amenities.includes(a);
                            return (
                              <button key={a} type="button"
                                onClick={() => set("amenities", active ? form.amenities.filter((x) => x !== a) : [...form.amenities, a])}
                                className={chip(active)} style={chipStyle(active)}>
                                {a}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  <FieldShell label="Description">
                    <textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={3000}
                      placeholder="Highlights, nearby schools/markets, condition of the property…" className={`${siteInputClass} resize-none`} />
                  </FieldShell>
                </>
              )}

              {step === 1 && (
                <>
                  <FieldShell label="Full address" icon={<MapPin className="size-3.5" />} required>
                    <input value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={300}
                      placeholder="House / building, street, locality" className={siteInputClass} />
                  </FieldShell>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FieldShell label="Locality / Landmark">
                      <input value={form.landmark} onChange={(e) => set("landmark", e.target.value)} maxLength={150} className={siteInputClass} />
                    </FieldShell>
                    <FieldShell label="City" required>
                      <input value={form.city} onChange={(e) => set("city", e.target.value)} maxLength={80} className={siteInputClass} />
                    </FieldShell>
                    <FieldShell label="State">
                      <input value={form.state} onChange={(e) => set("state", e.target.value)} maxLength={80} className={siteInputClass} />
                    </FieldShell>
                    <FieldShell label="Pincode">
                      <input value={form.pincode} onChange={(e) => set("pincode", e.target.value)} maxLength={12} inputMode="numeric" className={siteInputClass} />
                    </FieldShell>
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <Camera className="size-3.5" /> Photos ({images.length}/{GUEST_MAX_IMAGES}) — properties with photos get more responses
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {images.map((src, i) => (
                        <div key={src} className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={`Property photo ${i + 1}`} className="size-full object-cover" />
                          {i === 0 && (
                            <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">Cover</span>
                          )}
                          <button type="button" onClick={() => setImages((prev) => prev.filter((x) => x !== src))}
                            aria-label="Remove photo"
                            className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer">
                            <X className="size-3" />
                          </button>
                        </div>
                      ))}
                      {Array.from({ length: uploading }).map((_, i) => (
                        <div key={`up-${i}`} className="grid aspect-square place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                          <Loader2 className="size-5 animate-spin text-slate-400" />
                        </div>
                      ))}
                      {images.length + uploading < GUEST_MAX_IMAGES && (
                        <button type="button" onClick={() => fileInput.current?.click()}
                          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed text-[11px] font-semibold transition hover:bg-slate-50 cursor-pointer"
                          style={{ borderColor: tint(40, "var(--ink-green)"), color: "var(--ink-green)" }}>
                          <ImagePlus className="size-5" /> Add photos
                        </button>
                      )}
                    </div>
                    <input ref={fileInput} type="file" accept="image/*" multiple className="hidden"
                      onChange={(e) => handleFiles(e.target.files)} />
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-500">I am the</p>
                    <div className="flex flex-wrap gap-2">
                      {(["Owner", "Builder", "Agent"] as const).map((t) => (
                        <button key={t} type="button" onClick={() => set("ownerType", t)}
                          className={chip(form.ownerType === t)} style={chipStyle(form.ownerType === t)}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <FieldShell label="Your name" icon={<User className="size-3.5" />} required>
                    <input value={form.ownerName} onChange={(e) => set("ownerName", e.target.value)} autoComplete="name" maxLength={120} className={siteInputClass} />
                  </FieldShell>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FieldShell label="Mobile" icon={<Phone className="size-3.5" />} required>
                      <input type="tel" inputMode="tel" autoComplete="tel" value={form.ownerPhone}
                        onChange={(e) => set("ownerPhone", e.target.value)} placeholder="10-digit number" className={siteInputClass} />
                    </FieldShell>
                    <FieldShell label="WhatsApp (if different)" icon={<Phone className="size-3.5" />}>
                      <input type="tel" inputMode="tel" value={form.ownerWhatsApp}
                        onChange={(e) => set("ownerWhatsApp", e.target.value)} className={siteInputClass} />
                    </FieldShell>
                  </div>
                  <FieldShell label="Email" icon={<AtSign className="size-3.5" />}>
                    <input type="email" autoComplete="email" value={form.ownerEmail}
                      onChange={(e) => set("ownerEmail", e.target.value)} placeholder="you@example.com" className={siteInputClass} />
                  </FieldShell>
                  <p className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-[11px] text-slate-500">
                    <ShieldCheck className="size-4 shrink-0" style={{ color: "var(--ink-green)" }} />
                    Your contact details are shared only with the agency team to verify your listing. They are not
                    shown publicly on the website.
                  </p>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-6 py-4 sm:px-7">
              {step > 0 ? (
                <button type="button" onClick={() => setStep((s) => s - 1)} disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors cursor-pointer">
                  <ArrowLeft className="size-4" /> Back
                </button>
              ) : (
                <button type="button" onClick={onClose}
                  className="rounded-full border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors cursor-pointer">
                  Cancel
                </button>
              )}
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={() => validateStep(step) && setStep((s) => s + 1)}
                  className={`${sitePrimaryButtonClass} flex-1`}>
                  Continue <ArrowRight className="size-4" />
                </button>
              ) : (
                <button type="button" onClick={handleSubmit} disabled={submitting || uploading > 0}
                  className={`${sitePrimaryButtonClass} flex-1`}>
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  {submitting ? "Submitting…" : "Submit Property"}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
