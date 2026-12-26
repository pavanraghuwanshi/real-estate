"use client";

import { RERA_VERIFICATION_SITE } from "@/lib/regulatory";
import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Save,
  Building,
  Palette,
  Phone,
  Globe,
  ShieldCheck,
  Layout,
  Upload,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
  Search,
  MapPin,
  FileText,
  Home,
  Newspaper,
  Plus,
  Trash2,
  Eye,
  Quote,
  SlidersHorizontal,
  Sparkles,
  RotateCcw,
  Type,
  Loader,
  LayoutList,
  Wrench,
  Handshake,
  Users,
  PanelTop,
  PanelBottom,
  UserRound,
  Contact,
  Files,
  ChevronsLeft,
  ChevronsRight,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { HERO_COVER_RATIO_OPTIONS } from "@/lib/websiteHero";
import { PROJECT_TEMPLATES, type ProjectTemplateId } from "@/lib/projectTemplates";
import { SITE_TEXT_DEFAULTS, getSiteText, standardSiteMenu } from "@/lib/siteText";
import { SITE_LIMITS, menuHasLink, removeMenuLink, sitePagePath, slugify } from "@/lib/siteContent";
import { LiveSitePreview } from "@/components/website-management/LiveSitePreview";
import {
  HistoryFullChooser,
  SiteHistoryPanel,
  type SiteHistoryInfo,
} from "@/components/website-management/SiteHistoryPanel";
import Swal from "sweetalert2";
import { HeroBannerAdjuster } from "@/components/website-management/HeroBannerAdjuster";
import { HomeSectionsEditor, type EditorKey } from "@/components/website-management/HomeSectionsEditor";
import { BlogManager } from "@/components/website-management/BlogManager";
import { LegalPagesManager } from "@/components/website-management/LegalPagesManager";
import {
  NavbarMenuBuilder,
  SignatureContentEditor,
  confirmPopup,
  type SignatureEditorSection,
} from "@/components/website-management/SignatureContentEditor";
import {
  ProjectDesignPreviewModal,
  ProjectTemplateThumb,
} from "@/components/website-management/ProjectDesignPreviewModal";
import {
  DEFAULT_LEAD_POPUP,
  LEAD_POPUP_ICONS,
  LEAD_POPUP_MAX_BENEFITS,
} from "@/lib/leadPopup";
import {
  DEFAULT_PAGE_LOADER,
  PAGE_LOADER_TEXT_MAX,
  getPageLoaderHtmlProps,
  resolvePageLoaderColors,
} from "@/lib/pageLoader";
import { CustomDomainLoader } from "@/components/ui/CustomDomainLoader";
import {
  TEMPLATE_TEXT_GROUPS,
  TEMPLATE_TEXT_MAX_CHARS,
  type HomeTemplateId,
} from "@/lib/templateContent";
import {
  MAX_OFFICE_BRANCHES,
  OFFICE_BRANCH_ADDRESS_MAX,
  OFFICE_BRANCH_NAME_MAX,
  type OfficeBranch,
} from "@/lib/officeBranches";

const LEAD_POPUP_ICON_LABELS: Record<string, string> = {
  calendar: "Calendar",
  badge: "Badge / tick",
  phone: "Phone",
  home: "Home",
  key: "Key",
  shield: "Shield",
  wallet: "Wallet / price",
  star: "Star",
};

interface WebmasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminId: string;
  agencySlug: string;
  initialSettings: any;
  onSaved?: () => void;
  /** "modal" (default) covers the screen; "page" renders inline inside a dashboard page. */
  variant?: "modal" | "page";
}

const MAX_TESTIMONIALS = 10;

const MAX_HERO_TEXT_CHARS = 30;
const MAX_TRUST_BADGES = 3;

function clampToMaxChars(text: string, maxChars: number): string {
  if (!text) return "";
  return text.length > maxChars ? text.slice(0, maxChars) : text;
}

/**
 * Settings as saved; nothing is pre-filled (no sample text or testimonials).
 * Opens from the saved draft when there is one (see services/siteDraftService).
 */
function initialFormSettings(settings: any) {
  const { settingsDraft, ...live } = settings || {};
  return settingsDraft?.fields ? { ...live, ...settingsDraft.fields } : live;
}

/** History data from the draft API, with safe defaults. */
function toHistoryInfo(data: any): SiteHistoryInfo {
  return {
    history: Array.isArray(data?.history) ? data.history : [],
    live: data?.live || { label: "Website", template: "", since: null },
    draftBase: data?.draftBase?.id ? data.draftBase : { id: "", label: data?.live?.label || "Website" },
    max: typeof data?.max === "number" ? data.max : 5,
  };
}

/** The live settings (without the draft). */
function liveFormSettings(settings: any) {
  const { settingsDraft: _draft, ...live } = settings || {};
  void _draft;
  return live;
}


/** Navbar Control: each menu section with the names it uses (first = main name). */
/** Navbar Control items that stay when the admin builds their own menu (header buttons, call names). */
const NAVBAR_BUTTON_KEYS = ["contact", "listProperty", "postRequirement"];

/** Navbar items that stay hidden until switched on (all others are shown unless switched off). */
const NAVBAR_OPT_IN_KEYS = ["blog"];
const isNavOn = (vis: Record<string, any> | undefined, key: string) =>
  NAVBAR_OPT_IN_KEYS.includes(key) ? vis?.[key] === true : vis?.[key] !== false;

/** Names of the admin's own menu for the preview strip, or null when the standard menu is used. */
function ownMenuPreview(formData: any): string[] | null {
  if ((formData?.homeTemplate || "template2") !== "template2") return null;
  const menu: any[] = Array.isArray(formData?.siteContent?.header?.menu) ? formData.siteContent.header.menu : [];
  if (menu.length === 0) return null;
  return menu.map((m) => {
    const label = (m?.label || "").trim() || "(no name)";
    return Array.isArray(m?.children) && m.children.length > 0 ? `${label} ▾` : label;
  });
}

/** Page banners edited in Navbar Control (next to the menu item), so not in Template Text. */
const navHeadingKeys = (): Set<string> =>
  new Set(NAVBAR_ITEMS.flatMap((item) => (item.pages || []).map((pg) => pg.key)));

const NAVBAR_ITEMS: Array<{
  key: string;
  label: string;
  desc: string;
  texts: Array<{ key: string; label: string; hint?: string }>;
  /** Heading of the page(s) this item opens: same text as in Template Text (Signature only). */
  pages?: Array<{ key: string; label: string; multiline?: boolean }>;
}> = [
  { key: "home", label: "Home", desc: "Main agency portal landing page", texts: [{ key: "pw_nav_home", label: "Menu name" }] },
  {
    key: "buy",
    label: "Buy (Dropdown)",
    desc: "For Sale, New Projects & Commercial Buy links",
    texts: [
      { key: "pw_nav_buy", label: "Menu name" },
      { key: "pw_nav_buy_homes", label: "Dropdown: homes for sale" },
      { key: "pw_nav_buy_projects", label: "Dropdown: new projects" },
      { key: "pw_nav_buy_commercial", label: "Dropdown: commercial for sale" },
      { key: "pw_m_buy", label: "Phone menu name" },
      { key: "pw_m_commercial", label: "Phone menu: commercial" },
    ],
    pages: [
      { key: "pw_l_title_sale", label: "Homes for sale page: heading" },
      { key: "pw_l_sub_sale", label: "Homes for sale page: text", multiline: true },
      { key: "pw_l_title_com_sale", label: "Commercial for sale page: heading" },
      { key: "pw_l_sub_com_sale", label: "Commercial for sale page: text", multiline: true },
    ],
  },
  {
    key: "rent",
    label: "Rent (Dropdown)",
    desc: "Rental Homes, Villas & Commercial Lease links",
    texts: [
      { key: "pw_nav_rent", label: "Menu name" },
      { key: "pw_nav_rent_homes", label: "Dropdown: rental homes" },
      { key: "pw_nav_rent_commercial", label: "Dropdown: commercial lease" },
      { key: "pw_m_rent", label: "Phone menu name" },
    ],
    pages: [
      { key: "pw_l_title_rent", label: "Rental homes page: heading" },
      { key: "pw_l_sub_rent", label: "Rental homes page: text", multiline: true },
      { key: "pw_l_title_com_lease", label: "Commercial lease page: heading" },
      { key: "pw_l_sub_com_lease", label: "Commercial lease page: text", multiline: true },
    ],
  },
  {
    key: "properties",
    label: "Properties",
    desc: "Full curated property listings directory",
    texts: [
      { key: "pw_nav_properties", label: "Menu name" },
      { key: "pw_m_all", label: "Phone menu name" },
    ],
    pages: [
      { key: "pw_l_title_all", label: "Properties page: heading" },
      { key: "pw_l_subtitle", label: "Properties page: text (also used by the pages above when their text is empty)", multiline: true },
    ],
  },
  {
    key: "projects",
    label: "Projects",
    desc: "New launches & township developments",
    texts: [
      { key: "pw_nav_projects", label: "Menu name" },
      { key: "pw_m_projects", label: "Phone menu name" },
    ],
    pages: [
      { key: "pw_pp_title", label: "Projects page: heading (bold part)" },
      { key: "pw_pp_title_light", label: "Projects page: heading (light part)" },
      { key: "pw_pp_title_end", label: "Projects page: heading (last part)" },
      { key: "pw_pp_subtitle", label: "Projects page: text", multiline: true },
    ],
  },
  {
    key: "about",
    label: "About Us",
    desc: "Agency story, mission, vision & credentials",
    texts: [
      { key: "pw_nav_about", label: "Menu name" },
      { key: "pw_m_about", label: "Phone menu name" },
    ],
    pages: [{ key: "pw_about_title", label: "About page: heading (when the About Us headline is empty)" }],
  },
  {
    key: "testimonials",
    label: "Testimonials",
    desc: "Client reviews, YouTube & Instagram success stories",
    texts: [
      { key: "pw_nav_reviews", label: "Menu name" },
      { key: "pw_m_testimonials", label: "Phone menu name" },
    ],
    pages: [
      { key: "pw_r_title", label: "Reviews page: heading (bold part)" },
      { key: "pw_r_title_light", label: "Reviews page: heading (light part)" },
      { key: "pw_r_subtitle", label: "Reviews page: text", multiline: true },
    ],
  },
  {
    key: "blog",
    label: "Blog",
    desc: "Articles and guides written in the Blog tab (off until you switch it on)",
    texts: [
      { key: "pw_nav_blog", label: "Menu name" },
      { key: "pw_m_blog", label: "Phone menu name" },
    ],
  },
  {
    key: "contact",
    label: "Contact",
    desc: "Contact page link in the phone menu (the header always shows Call us now when an office phone is set)",
    texts: [
      { key: "pw_m_contact", label: "Phone menu name" },
      { key: "pw_call_label", label: "Label above the phone number" },
      { key: "pw_m_call", label: "Phone menu call button", hint: "{phone} is replaced with the office number." },
    ],
    pages: [
      { key: "pw_c_title", label: "Contact page: heading (bold part)" },
      { key: "pw_c_title_light", label: "Contact page: heading (light part)" },
      { key: "pw_c_subtitle", label: "Contact page: text", multiline: true },
    ],
  },
  {
    key: "postRequirement",
    label: "Post Your Requirement",
    desc: "Header button with a short form; requirements go to CRM → Requirements and Leads",
    texts: [{ key: "pw_post_req", label: "Button name" }],
  },
  {
    key: "listProperty",
    label: "List Property",
    desc: "Free property registration button (requires Property Registration enabled)",
    texts: [
      { key: "pw_list_property", label: "Button name" },
      { key: "pw_free_badge", label: "“Free” badge", hint: "Write - to hide the badge." },
    ],
  },
];

export function WebmasterModal({
  isOpen,
  onClose,
  adminId,
  agencySlug,
  initialSettings,
  onSaved,
  variant = "modal",
}: WebmasterModalProps) {
  const isPage = variant === "page";
  const [activeTab, setActiveTab] = useState<
    | "templates"
    | "hs_latestProperties"
    | "hs_services"
    | "hs_verticals"
    | "hs_collaborations"
    | "hs_presence"
    | "hs_clients"
    | "sig_header"
    | "sig_home"
    | "sig_about"
    | "sig_contact"
    | "sig_footer"
    | "sig_pages"
    | "navbar"
    | "branding"
    | "hero"
    | "about"
    | "testimonials"
    | "theme"
    | "contact"
    | "social"
    | "regulatory"
    | "footer"
    | "news"
    | "blog"
    | "legal"
    | "seo"
    | "popup"
    | "texts"
    | "loader"
  >("templates");
  // Navbar Control: "My own menu" picked but every item removed (stays open until Standard is picked).
  const [ownMenuMode, setOwnMenuMode] = useState(false);
  // Draft workflow: saves go to a draft; "Go live" publishes it after the admin confirms.
  const [hasDraft, setHasDraft] = useState(() => Boolean(initialSettings?.settingsDraft));
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(() => initialSettings?.settingsDraft?.updatedAt || null);
  // Opened with an unpublished draft: ask first whether to continue it or start fresh
  // from the live website. Only one draft is ever kept, so "start fresh" replaces it.
  const [askDraftChoice, setAskDraftChoice] = useState(() => Boolean(initialSettings?.settingsDraft));
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialFormSettings(initialSettings)));
  const [liveBase, setLiveBase] = useState<any>(() => liveFormSettings(initialSettings));
  const [draftBusy, setDraftBusy] = useState<"" | "save" | "publish" | "discard">("");
  // Side-by-side preview: width of the editor (%), and which side is folded away.
  const [previewReload, setPreviewReload] = useState(0);
  const [previewGoTo, setPreviewGoTo] = useState<{ path: string; n: number } | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [collapsed, setCollapsed] = useState<"none" | "editor" | "preview">(() =>
    typeof window !== "undefined" && window.innerWidth < 1024 ? "preview" : "none",
  );
  const [dragging, setDragging] = useState(false);
  const splitRef = useRef<HTMLDivElement>(null);
  // History of earlier live versions (max 5) and the "history is full" chooser before Go live.
  const [historyInfo, setHistoryInfo] = useState<SiteHistoryInfo | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyBusyId, setHistoryBusyId] = useState("");
  const [fullChooser, setFullChooser] = useState<{ keepCopy: boolean } | null>(null);
  // A new template was picked: after the next draft save the preview opens the home page.
  const showHomeAfterSave = useRef(false);
  const lastTemplate = useRef<string | undefined>(undefined);
  const [textTemplate, setTextTemplate] = useState<HomeTemplateId | null>(null);
  const [textFilter, setTextFilter] = useState("");

  const [formData, setFormData] = useState<any>(() =>
    initialFormSettings(initialSettings),
  );
  const [projectPreview, setProjectPreview] = useState<{
    url: string | null;
    name?: string;
    template: ProjectTemplateId;
  } | null>(null);

  // Live preview of a project page design inside the CRM (uses the first published project)
  const openProjectDesignPreview = async (template: ProjectTemplateId) => {
    try {
      const res = await fetch(`/api/public/projects?agency=${encodeURIComponent(agencySlug)}&limit=1`);
      const json = await res.json();
      const first = Array.isArray(json?.data) ? json.data[0] : null;
      setProjectPreview({
        url: first
          ? `/portal-projects/${first.slug || first.id}?agency=${encodeURIComponent(agencySlug)}`
          : null,
        name: first?.name,
        template,
      });
    } catch {
      toast.error("Could not open the preview.");
    }
  };
  const [errorMsg, setErrorMsg] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingFooterLogo, setUploadingFooterLogo] = useState(false);
  const [uploadingAboutBanner, setUploadingAboutBanner] = useState(false);
  const [uploadingOgImage, setUploadingOgImage] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [uploadingGoogleReviewQr, setUploadingGoogleReviewQr] = useState(false);
  const [uploadingTestimonialIdx, setUploadingTestimonialIdx] = useState<number | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [geoResults, setGeoResults] = useState<any[]>([]);
  const [geoError, setGeoError] = useState("");
  const [previewTemplateModal, setPreviewTemplateModal] = useState<
    "template1" | "template2" | "default" | null
  >(null);

  const MAPTILER_KEY = "CWVeoDxzhkO07kO693u0";

  const handleSearchLocation = async () => {
    const query = formData.contact?.address;
    if (!query || !query.trim()) {
      setGeoError("Please enter an office address or locality first to search.");
      return;
    }

    setGeocoding(true);
    setGeoError("");
    setGeoResults([]);

    try {
      const res = await fetch(
        `https://api.maptiler.com/geocoding/${encodeURIComponent(query.trim())}.json?key=${MAPTILER_KEY}&limit=5`
      );
      const json = await res.json();
      if (!res.ok || !json.features || json.features.length === 0) {
        setGeoError("No exact match found for this query. Try adding city/state.");
        return;
      }

      setGeoResults(json.features);
    } catch (err: any) {
      setGeoError("Failed to connect to location search service.");
    } finally {
      setGeocoding(false);
    }
  };

  const handleSelectLocation = (feature: any) => {
    const [lng, lat] = feature.center || [undefined, undefined];
    if (lat !== undefined && lng !== undefined) {
      setFormData((prev: any) => ({
        ...prev,
        contact: {
          ...(prev.contact || {}),
          latitude: parseFloat(lat.toFixed(6)),
          longitude: parseFloat(lng.toFixed(6)),
          city:
            feature.context?.find((c: any) => c.id?.startsWith("place"))?.text ||
            prev.contact?.city ||
            "",
        },
      }));
    }
    setGeoResults([]);
  };

  // Sync formData whenever initialSettings changes or modal opens
  useEffect(() => {
    const initial = initialFormSettings(initialSettings);
    setFormData(initial);
    setSavedSnapshot(JSON.stringify(initial));
    setLiveBase(liveFormSettings(initialSettings));
    setHasDraft(Boolean(initialSettings?.settingsDraft));
    setDraftSavedAt(initialSettings?.settingsDraft?.updatedAt || null);
    setAskDraftChoice(Boolean(initialSettings?.settingsDraft));
  }, [initialSettings]);

  /* ---------- Draft → preview → go live ---------- */
  const draftApi = `/api/website-management/draft?adminId=${encodeURIComponent(adminId)}`;
  const formJson = JSON.stringify(formData);
  const unsaved = formJson !== savedSnapshot;

  const callDraftApi = async (method: string, body?: string) => {
    const res = await fetch(draftApi, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.error || "Request failed");
    return json;
  };

  /** Saves the whole form as the draft (not live) and refreshes the preview. */
  const saveDraft = async (quiet = false): Promise<boolean> => {
    const body = formJson;
    setDraftBusy("save");
    setErrorMsg("");
    try {
      const json = await callDraftApi("PUT", body);
      setSavedSnapshot(body);
      setHasDraft(true);
      setDraftSavedAt(json.data?.updatedAt || new Date().toISOString());
      if (showHomeAfterSave.current) {
        showHomeAfterSave.current = false;
        setPreviewGoTo({ path: "/portal-properties", n: Date.now() });
      } else {
        setPreviewReload((n) => n + 1);
      }
      if (!quiet) toast.success(json.message || "Draft saved");
      return true;
    } catch (err: any) {
      const msg = err?.message || "Could not save the draft";
      setErrorMsg(msg);
      toast.error(msg);
      return false;
    } finally {
      setDraftBusy("");
    }
  };

  const loadHistory = async () => {
    try {
      const json = await callDraftApi("GET");
      setHistoryInfo(toHistoryInfo(json.data));
    } catch (err: any) {
      toast.error(err?.message || "Could not load history");
    }
  };

  /** After the live website changed: reload the live settings (and the form when there is no draft). */
  const refreshLive = async (draftLeft: boolean) => {
    try {
      const res = await fetch(`/api/website-management/settings?adminId=${encodeURIComponent(adminId)}`, {
        cache: "no-store",
        credentials: "include",
      });
      const json = await res.json();
      if (!json?.success || !json.data) return;
      const live = liveFormSettings(json.data);
      setLiveBase(live);
      if (!draftLeft) {
        setFormData(live);
        setSavedSnapshot(JSON.stringify(live));
      }
    } catch {
      /* the website is live; the form refreshes next time */
    }
  };

  const applyDraftResponse = (json: any) => {
    setHasDraft(Boolean(json.data.hasDraft));
    setDraftSavedAt(json.data.updatedAt || null);
    setHistoryInfo(toHistoryInfo(json.data));
  };

  /** POST publish; a full history opens the chooser instead. */
  const publish = async (keepCopy: boolean, removeIds: string[] = []) => {
    setDraftBusy("publish");
    try {
      const res = await fetch(draftApi, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", keepCopy, removeIds }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409 && json.code === "HISTORY_FULL") {
        setHistoryInfo(toHistoryInfo(json.data));
        setFullChooser({ keepCopy });
        return;
      }
      if (!res.ok || !json.success) throw new Error(json.error || "Could not go live");
      setFullChooser(null);
      applyDraftResponse(json);
      setLiveBase(JSON.parse(formJson));
      setPreviewReload((n) => n + 1);
      toast.success(json.message || "Your changes are live");
      if (onSaved) onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Could not go live");
    } finally {
      setDraftBusy("");
    }
  };

  const goLive = async () => {
    // Fresh state: which version the draft is an edit of decides what going live does.
    let info = historyInfo;
    try {
      info = toHistoryInfo((await callDraftApi("GET")).data);
      setHistoryInfo(info);
    } catch {
      /* use what we have */
    }
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const liveName = info?.live.label || "Website";
    const fromHistory = info?.draftBase?.id ? info.draftBase : null;
    const intro = fromHistory
      ? `<b>“${esc(fromHistory.label)}”</b> (from History) goes live with your changes. The website live now, <b>“${esc(
          liveName,
        )}”</b>, takes its place in History.`
      : `Your changes update the live website <b>“${esc(liveName)}”</b>. No copy is made.`;
    const res = await Swal.fire({
      icon: "question",
      title: "Make your changes live?",
      html: `<p style="font-size:13px;margin:0 0 10px">${intro}${
        unsaved ? " Your latest changes will be saved first." : ""
      } Did you check the preview?</p>${
        fromHistory
          ? ""
          : `<label style="display:flex;gap:8px;align-items:flex-start;justify-content:center;font-size:12px;color:#475569;cursor:pointer"><input id="golive-keep-copy" type="checkbox" style="margin-top:2px" /> Also keep the website as it is now in History (as a backup)</label>`
      }`,
      preConfirm: () => ({
        keepCopy: Boolean((document.getElementById("golive-keep-copy") as HTMLInputElement | null)?.checked),
      }),
      showCancelButton: true,
      confirmButtonText: "Yes, go live",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#059669",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
    });
    if (!res.isConfirmed) return;
    if (unsaved && !(await saveDraft(true))) return;
    await publish(Boolean(res.value?.keepCopy));
  };

  const restoreVersion = async (id: string) => {
    const label = historyInfo?.history?.find((h) => h.id === id)?.label || "this version";
    const ok = await confirmPopup({
      title: `Make “${label}” live?`,
      text: "Visitors will see this version right away. The website that is live now takes its place in History (they swap, nothing is copied). Your draft is not changed.",
      confirmText: "Yes, make it live",
    });
    if (!ok) return;
    setHistoryBusyId(id);
    try {
      const json = await callDraftApi("POST", JSON.stringify({ action: "restore", id }));
      applyDraftResponse(json);
      await refreshLive(Boolean(json.data.hasDraft) || unsaved);
      setPreviewReload((n) => n + 1);
      toast.success(json.message || "Version is live");
      if (onSaved) onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Could not make it live");
    } finally {
      setHistoryBusyId("");
    }
  };

  const openVersionAsDraft = async (id: string) => {
    if (hasDraft || unsaved) {
      const ok = await confirmPopup({
        title: "Replace your current draft?",
        text: "The version from History will replace the draft you are working on. The live website is not changed until you press Go live.",
        confirmText: "Yes, open it",
        danger: true,
      });
      if (!ok) return;
    }
    setHistoryBusyId(id);
    try {
      const json = await callDraftApi("POST", JSON.stringify({ action: "openDraft", id }));
      applyDraftResponse(json);
      const next = { ...liveBase, ...(json.data.draftFields || {}) };
      setFormData(next);
      setSavedSnapshot(JSON.stringify(next));
      setOwnMenuMode(false);
      setHistoryOpen(false);
      setCollapsed((c) => (c === "preview" ? "none" : c));
      setPreviewGoTo({ path: "/portal-properties", n: Date.now() });
      toast.success(json.message || "Opened as draft");
    } catch (err: any) {
      toast.error(err?.message || "Could not open the version");
    } finally {
      setHistoryBusyId("");
    }
  };

  /** Renames the live website (id "") or a history version. */
  const renameVersion = async (id: string) => {
    const current = id ? historyInfo?.history?.find((h) => h.id === id)?.label : historyInfo?.live.label;
    const res = await Swal.fire({
      title: "Rename",
      input: "text",
      inputValue: current || "",
      inputAttributes: { maxlength: "60" },
      inputValidator: (v) => (!String(v || "").trim() ? "Please enter a name" : null),
      showCancelButton: true,
      confirmButtonText: "Save",
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
    });
    if (!res.isConfirmed) return;
    setHistoryBusyId(id || "live");
    try {
      const json = await callDraftApi("POST", JSON.stringify({ action: "rename", id, name: res.value }));
      applyDraftResponse(json);
      toast.success(json.message || "Name saved");
    } catch (err: any) {
      toast.error(err?.message || "Could not rename");
    } finally {
      setHistoryBusyId("");
    }
  };

  /** Edit the live website: the draft becomes changes to it (a draft from History is replaced, after asking). */
  const editLive = async () => {
    if (historyInfo?.draftBase?.id && (hasDraft || unsaved)) {
      const ok = await confirmPopup({
        title: "Replace your current draft?",
        text: `Your draft has changes to “${historyInfo.draftBase.label}” from History. They will be removed and you start editing the live website.`,
        confirmText: "Yes, edit live",
        danger: true,
      });
      if (!ok) return;
      if (!(await clearDraft("Now editing the live website"))) return;
    }
    setHistoryOpen(false);
  };

  const deleteVersion = async (id: string) => {
    const label = historyInfo?.history?.find((h) => h.id === id)?.label || "this version";
    const ok = await confirmPopup({
      title: "Remove from History?",
      text: `“${label}” will be deleted for good. The live website is not changed.`,
      confirmText: "Yes, remove",
      danger: true,
    });
    if (!ok) return;
    setHistoryBusyId(id);
    try {
      const json = await callDraftApi("POST", JSON.stringify({ action: "deleteHistory", id }));
      applyDraftResponse(json);
      toast.success(json.message || "Removed");
    } catch (err: any) {
      toast.error(err?.message || "Could not remove it");
    } finally {
      setHistoryBusyId("");
    }
  };

  const discardDraft = async () => {
    const ok = await confirmPopup({
      title: "Discard the draft?",
      text: "All changes that are not live yet will be removed and the customizer goes back to the live website.",
      confirmText: "Yes, discard",
      danger: true,
    });
    if (!ok) return;
    await clearDraft();
  };

  /** Removes the draft and puts the live website back in the form. */
  const clearDraft = async (successText?: string): Promise<boolean> => {
    setDraftBusy("discard");
    try {
      const json = await callDraftApi("DELETE");
      setFormData(liveBase);
      setSavedSnapshot(JSON.stringify(liveBase));
      setHasDraft(false);
      setDraftSavedAt(null);
      setHistoryInfo((h) => (h ? { ...h, draftBase: { id: "", label: h.live.label } } : h));
      setOwnMenuMode(false);
      setPreviewReload((n) => n + 1);
      toast.success(successText || json.message || "Draft discarded");
      return true;
    } catch (err: any) {
      toast.error(err?.message || "Could not discard the draft");
      return false;
    } finally {
      setDraftBusy("");
    }
  };

  /** Opening choice: start a new draft from the live website (the old draft is removed). */
  const startFreshFromLive = async () => {
    if (await clearDraft("Started a new draft from the live website")) setAskDraftChoice(false);
  };

  /** Shows a website page in the preview (saving pending changes first). */
  const showInPreview = async (path: string) => {
    if (unsaved && !(await saveDraft(true))) return;
    setCollapsed((c) => (c === "preview" ? "none" : c));
    setPreviewGoTo({ path, n: Date.now() });
  };

  const closeCustomizer = async () => {
    if (unsaved && !(await saveDraft(true))) return;
    onClose();
  };

  // Picking another template: show the home page in the preview after it is saved.
  useEffect(() => {
    const t = formData?.homeTemplate;
    if (lastTemplate.current !== undefined && t !== lastTemplate.current) showHomeAfterSave.current = true;
    lastTemplate.current = t;
  }, [formData?.homeTemplate]);

  // History count for the footer button.
  useEffect(() => {
    if (!isOpen || !adminId) return;
    let alive = true;
    fetch(`/api/website-management/draft?adminId=${encodeURIComponent(adminId)}`, { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (alive && json?.success) setHistoryInfo(toHistoryInfo(json.data));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isOpen, adminId]);

  // The preview changes only when the admin applies (saves) the draft: no reload on every keystroke.

  // Dragging the divider between the editor and the preview.
  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      const box = splitRef.current?.getBoundingClientRect();
      if (!box || box.width === 0) return;
      setSplitPct(Math.min(80, Math.max(20, ((e.clientX - box.left) / box.width) * 100)));
    };
    const up = () => setDragging(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [dragging]);

  if (!isOpen) return null;

  const handleChange = (section: string, key: string, value: any) => {
    setFormData((prev: any) => ({
      ...prev,
      [section]: {
        ...(prev[section] || {}),
        [key]: value,
      },
    }));
  };

  const branches: OfficeBranch[] = Array.isArray(formData.contact?.branches)
    ? formData.contact.branches
    : [];

  const setBranches = (next: OfficeBranch[]) => handleChange("contact", "branches", next);

  const addBranch = () => {
    if (branches.length >= MAX_OFFICE_BRANCHES) return;
    setBranches([...branches, { name: "", address: "", phone: "", mapUrl: "" }]);
  };

  const updateBranch = (idx: number, key: keyof OfficeBranch, value: string) => {
    setBranches(branches.map((b, i) => (i === idx ? { ...b, [key]: value } : b)));
  };

  const removeBranch = (idx: number) => {
    setBranches(branches.filter((_, i) => i !== idx));
  };

  const moveBranch = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= branches.length) return;
    const next = [...branches];
    [next[idx], next[target]] = [next[target], next[idx]];
    setBranches(next);
  };

  const handleSeoPageChange = (key: string, value: string) => {
    setFormData((prev: any) => ({
      ...prev,
      seo: {
        ...(prev.seo || {}),
        pages: {
          ...(prev.seo?.pages || {}),
          [key]: value,
        },
      },
    }));
  };

  const adjustBrightness = (hex: string, percent: number) => {
    try {
      const num = parseInt(hex.replace("#", ""), 16);
      const r = Math.max(0, Math.min(255, ((num >> 16) + Math.round(255 * (percent / 100)))));
      const g = Math.max(0, Math.min(255, (((num >> 8) & 0x00ff) + Math.round(255 * (percent / 100)))));
      const b = Math.max(0, Math.min(255, ((num & 0x0000ff) + Math.round(255 * (percent / 100)))));
      return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
    } catch {
      return hex;
    }
  };

  const handlePrimaryColorChange = (newPrimary: string) => {
    // Automatically derive a complementary deepColor so footers, blueprint headers, and darker cards match flawlessly
    const derivedDeep = adjustBrightness(newPrimary, -25);
    setFormData((prev: any) => ({
      ...prev,
      theme: {
        ...(prev.theme || {}),
        primaryColor: newPrimary,
        deepColor: derivedDeep,
      },
    }));
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "logo" | "footerLogo" | "cover" | "aboutBanner" | "ogImage" | "favicon" | "googleReviewQr",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    if (type === "logo") setUploadingLogo(true);
    if (type === "cover") setUploadingCover(true);
    if (type === "footerLogo") setUploadingFooterLogo(true);
    if (type === "aboutBanner") setUploadingAboutBanner(true);
    if (type === "ogImage") setUploadingOgImage(true);
    if (type === "favicon") setUploadingFavicon(true);
    if (type === "googleReviewQr") setUploadingGoogleReviewQr(true);

    try {
      const data = new FormData();
      data.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: data,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to upload image file to server");
      }

      const fileUrl = json.data?.fileUrl || json.fileUrl;
      if (!fileUrl) {
        throw new Error("Server did not return a valid file URL");
      }

      if (type === "logo") {
        handleChange("branding", "logoUrl", fileUrl);
      } else if (type === "footerLogo") {
        handleChange("footer", "logoUrl", fileUrl);
      } else if (type === "cover") {
        handleChange("hero", "coverImageUrl", fileUrl);
      } else if (type === "aboutBanner") {
        handleChange("aboutUs", "bannerImageUrl", fileUrl);
      } else if (type === "ogImage") {
        handleChange("seo", "ogImageUrl", fileUrl);
      } else if (type === "favicon") {
        handleChange("seo", "faviconUrl", fileUrl);
      } else if (type === "googleReviewQr") {
        handleChange("googleReview", "qrImageUrl", fileUrl);
      }
      toast.success("Image uploaded successfully");
    } catch (err: any) {
      const msg = err.message || "Failed to upload file";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      e.target.value = "";
      if (type === "logo") setUploadingLogo(false);
      if (type === "cover") setUploadingCover(false);
      if (type === "footerLogo") setUploadingFooterLogo(false);
      if (type === "aboutBanner") setUploadingAboutBanner(false);
      if (type === "ogImage") setUploadingOgImage(false);
      if (type === "favicon") setUploadingFavicon(false);
      if (type === "googleReviewQr") setUploadingGoogleReviewQr(false);
    }
  };

  const handleTestimonialImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    idx: number,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    setUploadingTestimonialIdx(idx);
    try {
      const data = new FormData();
      data.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: data,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to upload image file to server");
      }
      const fileUrl = json.data?.fileUrl || json.fileUrl;
      if (!fileUrl) {
        throw new Error("Server did not return a valid file URL");
      }

      setFormData((prev: any) => {
        const next = [...(Array.isArray(prev.testimonials) ? prev.testimonials : [])];
        next[idx] = { ...(next[idx] || {}), imageUrl: fileUrl };
        return { ...prev, testimonials: next };
      });
      toast.success("Testimonial photo uploaded");
    } catch (err: any) {
      const msg = err.message || "Failed to upload testimonial photo";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      e.target.value = "";
      setUploadingTestimonialIdx(null);
    }
  };

  const handleSave = () => saveDraft(false);

  const themePresets = [
    {
      name: "Classic Emerald & Brass",
      primary: "#0e3b2e",
      deep: "#0b2d22",
      accent: "#b5822c",
      paper: "#f6f2ea",
    },
    {
      name: "Royal Navy & Gold",
      primary: "#0f233a",
      deep: "#0a1726",
      accent: "#c59b27",
      paper: "#f5f6f8",
    },
    {
      name: "Slate & Terracotta",
      primary: "#1f2421",
      deep: "#141715",
      accent: "#c85a32",
      paper: "#f7f5f2",
    },
    {
      name: "Rich Burgundy & Gold",
      primary: "#3b111a",
      deep: "#260b11",
      accent: "#d4a359",
      paper: "#fcf8f6",
    },
  ];

  return (
    <div
      className={
        isPage
          ? "flex w-full h-[calc(100vh-8.5rem)] min-h-[600px]"
          : "fixed inset-0 z-50 flex bg-black/60 backdrop-blur-xs p-2 sm:p-3"
      }
    >
      <div
        className={`bg-white w-full h-full rounded-2xl border border-slate-200 flex flex-col overflow-hidden ${
          isPage ? "shadow-sm" : "shadow-2xl"
        }`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                Webmaster Customizer
              </span>
              <span className="text-xs text-slate-500 font-mono">
                /portal-properties?agency={agencySlug}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Customize Agency Public Website
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/portal-properties?agency=${agencySlug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 border border-blue-200 rounded-lg shadow-2xs hover:bg-blue-100 transition"
              title="Open Website Home Section"
            >
              <Home className="size-3.5" />
              <span>Home Section</span>
              <ExternalLink className="size-3" />
            </a>
            <button
              onClick={() => void closeCustomizer()}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition"
              title="Close (unsaved changes are saved as a draft)"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Editor (left) | divider | draft preview of the website (right) */}
        <div ref={splitRef} className="relative flex min-h-0 flex-1">
        <div
          className={`${collapsed === "editor" ? "hidden" : "flex"} min-h-0 min-w-0 flex-col`}
          style={{ width: collapsed === "none" ? `${splitPct}%` : "100%" }}
        >
        {/* Tab Row (wraps cleanly without horizontal scrollbar clipping) */}
        <div className="flex flex-wrap items-center gap-1.5 px-6 py-2.5 border-b border-slate-200 bg-white shrink-0 text-xs font-medium">
          {[
            { id: "templates", label: "Template Design", Icon: Layout },
            { id: "texts", label: "Template Text", Icon: Type },
            { id: "loader", label: "Page Loader", Icon: Loader },
            { id: "navbar", label: "Navbar Control", Icon: SlidersHorizontal },
            { id: "branding", label: "Logo & Brand", Icon: Building },
            { id: "hero", label: "Hero & Banners", Icon: Layout },
            { id: "about", label: "About Us", Icon: FileText },
            { id: "hs_latestProperties", label: "Latest Properties", Icon: LayoutList },
            { id: "hs_services", label: "Our Services", Icon: Wrench },
            { id: "hs_verticals", label: "Business Verticals", Icon: Sparkles },
            { id: "hs_collaborations", label: "Collaborations", Icon: Handshake },
            { id: "hs_presence", label: "Our Presence", Icon: Globe },
            { id: "hs_clients", label: "Clients & Partners", Icon: Users },
            { id: "testimonials", label: "Testimonials", Icon: Quote },
            { id: "theme", label: "Theme Colors", Icon: Palette },
            { id: "contact", label: "Contact & Map", Icon: Phone },
            { id: "social", label: "Social Platforms", Icon: Globe },
            { id: "regulatory", label: "RERA Badge", Icon: ShieldCheck },
            { id: "footer", label: "Footer Section", Icon: Layout },
            { id: "news", label: "News (60s)", Icon: Newspaper },
            { id: "blog", label: "Blog", Icon: FileText },
            { id: "legal", label: "Legal Pages", Icon: ShieldCheck },
            { id: "seo", label: "SEO & Metadata", Icon: Search },
            { id: "popup", label: "Pop-ups & Greeting", Icon: Sparkles },
            // Signature Showcase (3D Ready) only: shown while that template is selected
            ...((formData.homeTemplate || "template2") === "template2"
              ? [
                  { id: "sig_header", label: "Header & Menu", Icon: PanelTop, sig: true },
                  { id: "sig_home", label: "Home Extras", Icon: Home, sig: true },
                  { id: "sig_about", label: "About Extras", Icon: UserRound, sig: true },
                  { id: "sig_contact", label: "Contact Extras", Icon: Contact, sig: true },
                  { id: "sig_footer", label: "Footer Links", Icon: PanelBottom, sig: true },
                  { id: "sig_pages", label: "Custom Pages", Icon: Files, sig: true },
                ]
              : []),
          ].map(({ id, label, Icon, sig }: { id: string; label: string; Icon: any; sig?: boolean }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id as typeof activeTab)}
                title={sig ? "Signature Showcase (3D Ready) template" : undefined}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer border ${
                  isActive
                    ? "bg-blue-50 text-blue-700 border-blue-200 font-bold"
                    : sig
                      ? "bg-violet-50/60 text-violet-700 border-violet-100 hover:bg-violet-50"
                      : "bg-white text-slate-600 border-transparent hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 space-y-6">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}


          {/* Navbar Control Tab */}
          {activeTab === "navbar" && (
            <div className="space-y-4">
              {(() => {
                // Signature Showcase only: build your own menu instead of the standard one.
                if ((formData.homeTemplate || "template2") !== "template2") return null;
                const ownMenu: any[] = Array.isArray(formData.siteContent?.header?.menu) ? formData.siteContent.header.menu : [];
                const setMenu = (menu: any[]) =>
                  setFormData((prev: any) => ({
                    ...prev,
                    siteContent: {
                      ...(prev.siteContent || {}),
                      header: { ...(prev.siteContent?.header || {}), menu },
                    },
                  }));
                const own = ownMenu.length > 0 || ownMenuMode;
                const modeBtn = (active: boolean) =>
                  `flex-1 min-w-[200px] text-left rounded-xl border p-3 transition cursor-pointer ${
                    active ? "border-blue-400 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:bg-slate-50"
                  }`;
                return (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Menu type</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Keep the standard menu, or build your own: choose the items, their names, which ones are
                        dropdowns and which pages go in each dropdown.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        className={modeBtn(!own)}
                        onClick={async () => {
                          if (
                            ownMenu.length > 0 &&
                            !(await confirmPopup({
                              title: "Use the standard menu?",
                              text: "Your own menu will be removed from the draft and the standard menu used again. The live website changes only when you press Go live.",
                              confirmText: "Yes, use standard",
                              danger: true,
                            }))
                          )
                            return;
                          setMenu([]);
                          setOwnMenuMode(false);
                        }}
                      >
                        <div className="text-xs font-bold text-slate-900">Standard menu</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">Home, Buy ▾, Rent ▾, Properties… switch items on/off and rename them below.</div>
                      </button>
                      <button
                        type="button"
                        className={modeBtn(own)}
                        onClick={() => {
                          if (!own) setMenu(standardSiteMenu({ ...formData, siteContent: undefined }));
                          setOwnMenuMode(true);
                        }}
                      >
                        <div className="text-xs font-bold text-slate-900">My own menu</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">Starts from the standard items; add, remove, rename, reorder and make dropdowns.</div>
                      </button>
                    </div>
                    {own && <NavbarMenuBuilder settings={formData} onChange={setMenu} />}
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Website Navbar Section Control
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Check only the navigation sections you want visible on your client-side website header.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev: any) => ({
                        ...prev,
                        navbarVisibility: {
                          home: true,
                          buy: true,
                          rent: true,
                          properties: true,
                          projects: true,
                          about: true,
                          testimonials: true,
                          blog: true,
                          contact: true,
                          listProperty: true,
                          postRequirement: true,
                        },
                      }))
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev: any) => ({
                        ...prev,
                        navbarVisibility: {
                          home: true,
                          buy: false,
                          rent: false,
                          properties: false,
                          projects: false,
                          about: false,
                          testimonials: false,
                          blog: false,
                          contact: false,
                          listProperty: false,
                          postRequirement: false,
                        },
                      }))
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition cursor-pointer"
                  >
                    Only Home
                  </button>
                </div>
              </div>

              {(() => {
                // Menu names: the box shows the name used now; text equal to
                // the default is not saved, so the default keeps applying.
                const saved: Record<string, string> = formData.templateContent || {};
                const navText = (key: string) => saved[key] ?? SITE_TEXT_DEFAULTS[key] ?? "";
                const setNavText = (key: string, value: string | undefined) =>
                  setFormData((prev: any) => {
                    const next = { ...(prev.templateContent || {}) };
                    if (value === undefined || value.trim() === (SITE_TEXT_DEFAULTS[key] || "").trim()) delete next[key];
                    else next[key] = value.slice(0, TEMPLATE_TEXT_MAX_CHARS);
                    return { ...prev, templateContent: next };
                  });
                const renderNavText = (txt: { key: string; label: string; hint?: string }) => (
                  <div key={txt.key}>
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">{txt.label}</span>
                      {saved[txt.key] !== undefined && (
                        <button
                          type="button"
                          onClick={() => setNavText(txt.key, undefined)}
                          className="text-[10px] font-semibold text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Bring the default name back"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={navText(txt.key)}
                      placeholder={`Empty — default: ${SITE_TEXT_DEFAULTS[txt.key] || ""}`}
                      onChange={(e) => setNavText(txt.key, e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-900 bg-white focus:outline-none focus:border-blue-400"
                    />
                    {txt.hint && <p className="mt-0.5 text-[10px] text-slate-400">{txt.hint}</p>}
                  </div>
                );
                // Page headings (Signature only, like all page wording): the box holds
                // only what the admin wrote; the placeholder shows what the page uses now.
                const signatureSite = (formData.homeTemplate || "template2") === "template2";
                const renderPageText = (txt: { key: string; label: string; multiline?: boolean }) => {
                  const rest = { ...saved };
                  delete rest[txt.key];
                  const now = getSiteText({ ...formData, templateContent: rest })(txt.key);
                  const props = {
                    value: saved[txt.key] || "",
                    placeholder: `Empty: ${now || "(no line)"}`,
                    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                      setNavText(txt.key, e.target.value),
                    className:
                      "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-900 bg-white focus:outline-none focus:border-blue-400",
                  };
                  return (
                    <div key={txt.key}>
                      <span className="mb-0.5 block text-[10px] font-semibold text-slate-500">{txt.label}</span>
                      {txt.multiline ? <textarea rows={2} {...props} className={`${props.className} resize-y`} /> : <input type="text" {...props} />}
                    </div>
                  );
                };
                const customMenuOn =
                  (formData.homeTemplate || "template2") === "template2" &&
                  ((Array.isArray(formData.siteContent?.header?.menu) &&
                    formData.siteContent.header.menu.length > 0) ||
                    ownMenuMode);
                return (
                  <>
                    <p className="text-[11px] text-slate-500">
                      {customMenuOn
                        ? "Header buttons: your own menu above replaces the menu links (computer and phone). These buttons still show next to it."
                        : "Change any name in the boxes (the current names are the default). Reset brings the default back."}
                    </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 items-start gap-3">
                {NAVBAR_ITEMS.filter((item) => !customMenuOn || NAVBAR_BUTTON_KEYS.includes(item.key)).map((item) => {
                  const navState = formData.navbarVisibility || {};
                  const checked = isNavOn(navState, item.key);
                  const [main, ...more] = item.texts;
                  return (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-xl border transition ${
                        checked
                          ? "border-blue-300 bg-blue-50/50"
                          : "border-slate-200 bg-slate-50/60 opacity-75 hover:opacity-100"
                      }`}
                    >
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const isChecked = e.target.checked;
                          setFormData((prev: any) => ({
                            ...prev,
                            navbarVisibility: {
                              home: true,
                              buy: true,
                              rent: true,
                              properties: true,
                              projects: true,
                              about: true,
                              testimonials: true,
                              contact: true,
                              listProperty: true,
                              postRequirement: true,
                              ...(prev.navbarVisibility || {}),
                              [item.key]: isChecked,
                            },
                          }));
                        }}
                        className="mt-0.5 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {item.desc}
                        </div>
                      </div>
                    </label>
                    <div className="mt-2.5 pl-7 space-y-2">
                      {item.key === "listProperty" && checked && formData.enableGuestPropertyListing !== true && (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                          Not shown on the website yet: turn on &quot;Allow owners to Register your
                          property for free&quot; in the Template Design tab.
                        </p>
                      )}
                      {renderNavText(main)}
                      {more.length > 0 && (
                        <details className="group">
                          <summary className="cursor-pointer select-none text-[10px] font-semibold text-blue-700">
                            More names ({more.length})
                          </summary>
                          <div className="mt-2 space-y-2">
                            {more.map(renderNavText)}
                          </div>
                        </details>
                      )}
                      {signatureSite && item.pages && item.pages.length > 0 && (
                        <details className="group">
                          <summary className="cursor-pointer select-none text-[10px] font-semibold text-blue-700">
                            Page heading ({item.pages.length})
                          </summary>
                          <div className="mt-2 space-y-2">
                            <p className="text-[10px] text-slate-400">
                              The banner on the page this link opens. Empty = the text shown in grey. Write - to hide a text line.
                            </p>
                            {item.pages.map(renderPageText)}
                          </div>
                        </details>
                      )}
                    </div>
                    </div>
                  );
                })}
              </div>
                  </>
                );
              })()}

              {/* Live Navbar Preview Strip */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Live Navbar Preview
                </div>
                <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-800">
                  {ownMenuPreview(formData)?.map((label, i) => (
                    <span key={`own-${i}`} className="px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                      {label}
                    </span>
                  ))}
                  {NAVBAR_ITEMS.filter((item) => !ownMenuPreview(formData) || NAVBAR_BUTTON_KEYS.includes(item.key)).map((item) => {
                    const key = item.texts[0].key;
                    const name = (formData.templateContent || {})[key]?.trim() || SITE_TEXT_DEFAULTS[key] || item.label;
                    return { key: item.key, label: item.key === "buy" || item.key === "rent" ? `${name} ▾` : name };
                  })
                    .filter((n) => isNavOn(formData.navbarVisibility, n.key))
                    .map((n) => (
                      <span
                        key={n.key}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-800"
                      >
                        {n.label}
                      </span>
                    ))}
                  {[
                    "home",
                    "buy",
                    "rent",
                    "properties",
                    "projects",
                    "about",
                    "testimonials",
                    "blog",
                    "contact",
                    "listProperty",
                    "postRequirement",
                  ].every((k) => !isNavOn(formData.navbarVisibility, k)) && (
                    <span className="text-slate-400 italic">
                      No navbar links selected
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 1. Branding Tab */}
          {activeTab === "branding" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Company Identity</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company / Agency Name
                  </label>
                  <input
                    type="text"
                    value={formData.branding?.companyName || ""}
                    onChange={(e) => handleChange("branding", "companyName", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tagline / Subtext
                  </label>
                  <input
                    type="text"
                    value={formData.branding?.tagline || ""}
                    onChange={(e) => handleChange("branding", "tagline", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Logo (Server Upload)
                </label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs transition">
                    <Upload className="size-4 text-blue-600" />
                    <span>{uploadingLogo ? "Uploading file..." : "Upload Logo Image"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      disabled={uploadingLogo}
                      onChange={(e) => handleFileUpload(e, "logo")}
                      className="hidden"
                    />
                  </label>

                  {formData.branding?.logoUrl ? (
                    <div className="flex items-center gap-2">
                      <div className="h-10 px-2 border border-slate-200 rounded flex items-center justify-center bg-slate-50">
                        <img
                          src={formData.branding.logoUrl}
                          alt="Logo Preview"
                          className="max-h-8 max-w-[120px] object-contain"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleChange("branding", "logoUrl", "")}
                        className="text-xs text-rose-600 hover:underline font-semibold"
                      >
                        Remove Logo
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      No custom logo uploaded. System will use monogram icon.
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Supported formats: PNG, JPG, WEBP, SVG. Files are stored on server and served via persistent URL.
                </p>
              </div>
            </div>
          )}

          {/* 2. Hero & Banner Tab */}
          {activeTab === "hero" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Hero Section Banners &amp; Titles</h3>
                <a
                  href={`/portal-properties?agency=${agencySlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition shrink-0"
                >
                  <Home className="size-3.5" />
                  <span>Preview Home Section</span>
                  <ExternalLink className="size-3.5" />
                </a>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Eyebrow Text (Small Uppercase Label)
                  </label>
                  <span
                    className={`text-[10px] font-bold ${
                      (formData.hero?.eyebrowText || "").length >= MAX_HERO_TEXT_CHARS
                        ? "text-amber-600"
                        : "text-slate-500"
                    }`}
                  >
                    {(formData.hero?.eyebrowText || "").length} / {MAX_HERO_TEXT_CHARS} chars
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={MAX_HERO_TEXT_CHARS}
                  value={clampToMaxChars(formData.hero?.eyebrowText || "", MAX_HERO_TEXT_CHARS)}
                  onChange={(e) =>
                    handleChange(
                      "hero",
                      "eyebrowText",
                      clampToMaxChars(e.target.value, MAX_HERO_TEXT_CHARS),
                    )
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Hero Big Headline
                  </label>
                  <span
                    className={`text-[10px] font-bold ${
                      (formData.hero?.headline || "").length >= MAX_HERO_TEXT_CHARS
                        ? "text-amber-600"
                        : "text-slate-500"
                    }`}
                  >
                    {(formData.hero?.headline || "").length} / {MAX_HERO_TEXT_CHARS} chars
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={MAX_HERO_TEXT_CHARS}
                  value={clampToMaxChars(formData.hero?.headline || "", MAX_HERO_TEXT_CHARS)}
                  onChange={(e) =>
                    handleChange(
                      "hero",
                      "headline",
                      clampToMaxChars(e.target.value, MAX_HERO_TEXT_CHARS),
                    )
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Hero Description / Subheading
                  </label>
                  <span
                    className={`text-[10px] font-bold ${
                      (formData.hero?.subheadline || "").length >= MAX_HERO_TEXT_CHARS
                        ? "text-amber-600"
                        : "text-slate-500"
                    }`}
                  >
                    {(formData.hero?.subheadline || "").length} / {MAX_HERO_TEXT_CHARS} chars (Center Aligned)
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={MAX_HERO_TEXT_CHARS}
                  value={clampToMaxChars(formData.hero?.subheadline || "", MAX_HERO_TEXT_CHARS)}
                  onChange={(e) =>
                    handleChange(
                      "hero",
                      "subheadline",
                      clampToMaxChars(e.target.value, MAX_HERO_TEXT_CHARS),
                    )
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Trust badges: shown on the website only when ticked */}
              {(() => {
                const badges: Array<{ label?: string; show?: boolean }> = Array.isArray(
                  formData.hero?.trustBadges,
                )
                  ? formData.hero.trustBadges
                  : [];
                const setBadges = (next: Array<{ label?: string; show?: boolean }>) =>
                  handleChange("hero", "trustBadges", next);
                return (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-900">
                          Hero Trust Badges
                        </label>
                        <p className="text-[11px] text-slate-500">
                          Small badges under the hero headline (Template Design 2). A badge
                          appears on your website only when &ldquo;Show on website&rdquo; is
                          ticked. Up to {MAX_TRUST_BADGES}.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={badges.length >= MAX_TRUST_BADGES}
                        onClick={() => setBadges([...badges, { label: "", show: false }])}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition cursor-pointer"
                      >
                        <Plus className="size-3.5" /> Add Badge
                      </button>
                    </div>
                    {badges.length === 0 && (
                      <p className="text-[11px] text-slate-400">No trust badges.</p>
                    )}
                    {badges.map((badge, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={badge.label || ""}
                          onChange={(e) =>
                            setBadges(
                              badges.map((b, i) => (i === idx ? { ...b, label: e.target.value } : b)),
                            )
                          }
                          className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        />
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap cursor-pointer">
                          <input
                            type="checkbox"
                            checked={badge.show === true}
                            onChange={(e) =>
                              setBadges(
                                badges.map((b, i) => (i === idx ? { ...b, show: e.target.checked } : b)),
                              )
                            }
                            className="size-4 accent-blue-600 cursor-pointer"
                          />
                          Show on website
                        </label>
                        <button
                          type="button"
                          onClick={() => setBadges(badges.filter((_, i) => i !== idx))}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                          aria-label="Remove badge"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-900">
                      Hero Background Cover Banner (Full-Width Green Plate)
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Replaces the solid green hero background behind your headline with a custom cover image &amp; chosen aspect ratio.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs transition">
                      <Upload className="size-4 text-blue-600" />
                      <span>
                        {uploadingCover
                          ? "Uploading cover..."
                          : formData.hero?.coverImageUrl
                            ? "Change Cover Banner"
                            : "Upload Cover Banner"}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingCover}
                        onChange={(e) => handleFileUpload(e, "cover")}
                        className="hidden"
                      />
                    </label>

                    {formData.hero?.coverImageUrl && (
                      <button
                        type="button"
                        onClick={() => handleChange("hero", "coverImageUrl", "")}
                        className="px-2.5 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition"
                      >
                        Remove Cover
                      </button>
                    )}
                  </div>
                </div>

                {/* Cover Banner Aspect Ratio Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {HERO_COVER_RATIO_OPTIONS.map((opt) => {
                    const selected =
                      (formData.hero?.coverAspectRatio || "auto") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          handleChange("hero", "coverAspectRatio", opt.value)
                        }
                        className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                          selected
                            ? "border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600/20"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.shortLabel}</div>
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Banner framing: drag / sliders / fit / darkness / text toggle */}
                {formData.hero?.coverImageUrl ? (
                  <HeroBannerAdjuster
                    hero={formData.hero || {}}
                    accentColor={formData.theme?.accentColor}
                    onChange={(field, value) => handleChange("hero", field, value)}
                  />
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-center text-[11px] text-slate-500">
                    Upload a cover banner to adjust its position, zoom and darkness here.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* About Us Tab */}
          {activeTab === "about" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    About Us Page Customizer
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Configure your public About Us page story, mission, vision, stats, and agency pillars.
                  </p>
                </div>
                <a
                  href={`/portal-about?agency=${agencySlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition shrink-0"
                >
                  <span>Preview About Page</span>
                  <ExternalLink className="size-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Page Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.eyebrowText || ""}
                    onChange={(e) => handleChange("aboutUs", "eyebrowText", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    About Page Headline
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.headline || ""}
                    onChange={(e) => handleChange("aboutUs", "headline", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  About Us Image / Office Photo (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs transition">
                    <Upload className="size-4 text-blue-600" />
                    <span>{uploadingAboutBanner ? "Uploading photo..." : "Upload About Photo"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={uploadingAboutBanner}
                      onChange={(e) => handleFileUpload(e, "aboutBanner")}
                      className="hidden"
                    />
                  </label>

                  {formData.aboutUs?.bannerImageUrl && (
                    <div className="flex items-center gap-2">
                      <div className="h-10 w-16 rounded border border-slate-200 overflow-hidden bg-slate-50">
                        <img
                          src={formData.aboutUs.bannerImageUrl}
                          alt="About Photo Preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleChange("aboutUs", "bannerImageUrl", "")}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove Photo
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Agency Story &amp; Overview
                </label>
                <textarea
                  rows={4}
                  value={formData.aboutUs?.story || ""}
                  onChange={(e) => handleChange("aboutUs", "story", e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Years Experience
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.yearsExperience || ""}
                    onChange={(e) => handleChange("aboutUs", "yearsExperience", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Properties Delivered
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.propertiesSoldCount || ""}
                    onChange={(e) => handleChange("aboutUs", "propertiesSoldCount", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Happy Clients
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.happyClientsCount || ""}
                    onChange={(e) => handleChange("aboutUs", "happyClientsCount", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Specialist Advisors
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.teamSizeCount || ""}
                    onChange={(e) => handleChange("aboutUs", "teamSizeCount", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-800">
                    Mission Card
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.missionTitle || ""}
                    onChange={(e) => handleChange("aboutUs", "missionTitle", e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <textarea
                    rows={2}
                    value={formData.aboutUs?.missionDescription || ""}
                    onChange={(e) => handleChange("aboutUs", "missionDescription", e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>

                <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-800">
                    Vision Card
                  </label>
                  <input
                    type="text"
                    value={formData.aboutUs?.visionTitle || ""}
                    onChange={(e) => handleChange("aboutUs", "visionTitle", e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <textarea
                    rows={2}
                    value={formData.aboutUs?.visionDescription || ""}
                    onChange={(e) => handleChange("aboutUs", "visionDescription", e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  Core Highlights / Why Choose Us (3 Pillars)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[0, 1, 2].map((idx) => {
                    const currentHighlights = Array.isArray(formData.aboutUs?.highlights)
                      ? formData.aboutUs.highlights
                      : [];
                    const item = currentHighlights[idx] || { title: "", description: "" };
                    const updateHighlight = (field: "title" | "description", val: string) => {
                      const next = [0, 1, 2].map((i) => ({
                        title: currentHighlights[i]?.title || "",
                        description: currentHighlights[i]?.description || "",
                      }));
                      next[idx][field] = val;
                      handleChange("aboutUs", "highlights", next);
                    };
                    return (
                      <div
                        key={idx}
                        className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5"
                      >
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateHighlight("title", e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                        />
                        <textarea
                          rows={2}
                          value={item.description}
                          onChange={(e) => updateHighlight("description", e.target.value)}
                          className="w-full px-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. Theme Colors Tab */}
          {activeTab === "theme" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Website Theme Palette</h3>
              <p className="text-xs text-slate-500">
                Choose a pre-matched editorial palette or customize primary and accent colors directly.
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {themePresets.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setFormData((prev: any) => ({
                        ...prev,
                        theme: {
                          primaryColor: preset.primary,
                          deepColor: preset.deep,
                          accentColor: preset.accent,
                          paperColor: preset.paper,
                        },
                      }));
                    }}
                    className={`p-3 text-left border rounded-xl hover:shadow-xs transition ${
                      formData.theme?.primaryColor === preset.primary
                        ? "border-blue-600 ring-2 ring-blue-500/20"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <div
                        className="size-5 rounded border"
                        style={{ backgroundColor: preset.primary }}
                      />
                      <div
                        className="size-5 rounded border"
                        style={{ backgroundColor: preset.accent }}
                      />
                      <div
                        className="size-5 rounded border"
                        style={{ backgroundColor: preset.paper }}
                      />
                    </div>
                    <div className="text-xs font-bold text-slate-800">{preset.name}</div>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Brand Color (Hero, Titles, Border)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.theme?.primaryColor || "#0e3b2e"}
                      onChange={(e) => handlePrimaryColorChange(e.target.value)}
                      className="size-9 rounded border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.theme?.primaryColor || "#0e3b2e"}
                      onChange={(e) => handlePrimaryColorChange(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Accent Color (Buttons, Badges, Labels)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.theme?.accentColor || "#b5822c"}
                      onChange={(e) => handleChange("theme", "accentColor", e.target.value)}
                      className="size-9 rounded border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.theme?.accentColor || "#b5822c"}
                      onChange={(e) => handleChange("theme", "accentColor", e.target.value)}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Background Color (Page Paper Canvas)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.theme?.paperColor || "#f6f2ea"}
                      onChange={(e) => handleChange("theme", "paperColor", e.target.value)}
                      className="size-9 rounded border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.theme?.paperColor || "#f6f2ea"}
                      onChange={(e) => handleChange("theme", "paperColor", e.target.value)}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Live Mini Preview Demo */}
              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Live Site Demo Preview (Auto-Updates with Color Picker)
                </div>
                <div
                  className="rounded-xl border border-slate-200 overflow-hidden shadow-sm"
                  style={{ backgroundColor: formData.theme?.paperColor || "#f6f2ea" }}
                >
                  {/* Demo Header */}
                  <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="size-6 flex items-center justify-center font-bold text-white text-[10px]"
                        style={{ backgroundColor: formData.theme?.primaryColor || "#0e3b2e" }}
                      >
                        {(formData.branding?.companyName || agencySlug || "A")
                          .trim()
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <span
                        className="font-serif font-bold text-xs"
                        style={{ color: formData.theme?.primaryColor || "#0e3b2e" }}
                      >
                        {formData.branding?.companyName?.trim() || agencySlug}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
                      <span>Buy</span>
                      <span>Rent</span>
                      <span>Projects</span>
                     
                    </div>
                  </div>

                  {/* Demo Hero & Banner Frame */}
                  <div
                    className="p-5 text-white flex flex-col md:flex-row items-center justify-between gap-4 border-b-2"
                    style={{
                      backgroundColor: formData.theme?.primaryColor || "#0e3b2e",
                      borderColor: formData.theme?.accentColor || "#b5822c",
                    }}
                  >
                    <div className="space-y-1.5 max-w-md min-h-[2.5rem]">
                      {formData.hero?.eyebrowText?.trim() && (
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider block"
                          style={{ color: formData.theme?.accentColor || "#b5822c" }}
                        >
                          {formData.hero.eyebrowText.trim()}
                        </span>
                      )}
                      {formData.hero?.headline?.trim() && (
                        <h4 className="font-serif text-base font-bold leading-tight">
                          {formData.hero.headline.trim()}
                        </h4>
                      )}
                      {formData.hero?.subheadline?.trim() && (
                        <p className="text-[11px] opacity-80 line-clamp-2">
                          {formData.hero.subheadline.trim()}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Mini Banner Frame Preview */}
                      <div
                        className="w-24 h-14 border-2 p-1 rounded flex items-center justify-center text-[9px] font-bold text-center"
                        style={{
                          backgroundColor:
                            formData.theme?.deepColor ||
                            adjustBrightness(formData.theme?.primaryColor || "#0e3b2e", -25),
                          borderColor: formData.theme?.accentColor || "#b5822c",
                          color: formData.theme?.accentColor || "#b5822c",
                        }}
                      >
                        Banner Frame
                      </div>
                      <button
                        type="button"
                        className="px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-sm"
                        style={{ backgroundColor: formData.theme?.accentColor || "#b5822c" }}
                      >
                        Search
                      </button>
                    </div>
                  </div>

                  {/* Demo 03 — Architectural Blueprint Header Preview */}
                  <div className="p-4 space-y-3">
                    <div
                      className="p-3 text-white flex items-center justify-between border-b"
                      style={{
                        backgroundColor:
                          formData.theme?.deepColor ||
                          adjustBrightness(formData.theme?.primaryColor || "#0e3b2e", -25),
                        borderColor: formData.theme?.primaryColor || "#0e3b2e",
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="size-6 border flex items-center justify-center text-[10px] font-bold"
                          style={{
                            backgroundColor: formData.theme?.primaryColor || "#0e3b2e",
                            borderColor: formData.theme?.accentColor || "#b5822c",
                            color: formData.theme?.accentColor || "#b5822c",
                          }}
                        >
                          03
                        </div>
                        <div>
                          <div
                            className="text-[9px] font-bold uppercase tracking-wider"
                            style={{ color: formData.theme?.accentColor || "#b5822c" }}
                          >
                            Architectural Blueprint
                          </div>
                          <div className="text-xs font-serif font-bold">
                            Interactive Floor Blueprint &amp; Inspection
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-[10px] px-2 py-0.5 font-bold uppercase"
                        style={{
                          backgroundColor: formData.theme?.accentColor || "#b5822c",
                          color: "#1d2a24",
                        }}
                      >
                        Verified
                      </span>
                    </div>

                    {/* Demo Card on Paper Background */}
                    <div className="flex items-center gap-3">
                      <div className="bg-white border p-3 rounded shadow-xs flex-1 border-slate-200">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span
                            className="font-bold text-sm"
                            style={{ color: formData.theme?.primaryColor || "#0e3b2e" }}
                          >
                            ₹ 75.00 L
                          </span>
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 border"
                            style={{
                              borderColor: formData.theme?.accentColor || "#b5822c",
                              color: formData.theme?.accentColor || "#b5822c",
                            }}
                          >
                            Verified
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-700 font-semibold">
                          Luxury 3 BHK Sanctioned Residence
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Wardha Road &bull; 1,450 Sq. Ft.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Demo Footer Section Preview */}
                  <div
                    className="p-4 text-xs border-t-2"
                    style={{
                      backgroundColor:
                        formData.theme?.deepColor ||
                        adjustBrightness(formData.theme?.primaryColor || "#0e3b2e", -25),
                      borderColor: formData.theme?.primaryColor || "#0e3b2e",
                      color: formData.theme?.paperColor || "#f6f2ea",
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-2 pb-2 border-b border-white/10">
                      <span className="font-serif font-bold">
                        {formData.branding?.companyName?.trim() || agencySlug}
                      </span>
                      {formData.regulatory?.badgeText?.trim() && (
                        <span
                          className="text-[10px] font-bold tracking-widest uppercase"
                          style={{ color: formData.theme?.accentColor || "#b5822c" }}
                        >
                          {formData.regulatory.badgeText.trim()}
                        </span>
                      )}
                    </div>
                    {(formData.footer?.copyrightText?.trim() ||
                      formData.regulatory?.registrationNumber?.trim()) && (
                      <div className="text-[10px] opacity-70 flex justify-between">
                        <span>{formData.footer?.copyrightText?.trim() || ""}</span>
                        {formData.regulatory?.registrationNumber?.trim() && (
                          <span style={{ color: formData.theme?.accentColor || "#b5822c" }}>
                            {formData.regulatory.registrationNumber.trim()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. Contact & Map Tab */}
          {activeTab === "contact" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Office Contact &amp; Google Map</h3>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Main Office (Head Office) Address
                  </label>
                  <button
                    type="button"
                    onClick={handleSearchLocation}
                    disabled={geocoding}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition"
                    title="Find exact GPS Coordinates (Lat & Long) using MapTiler search"
                  >
                    {geocoding ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Search className="size-3.5" />
                    )}
                    <span>{geocoding ? "Locating..." : "Auto-Locate Coordinates"}</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={formData.contact?.address || ""}
                  onChange={(e) => handleChange("contact", "address", e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />

                {geoError && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle className="size-3.5" />
                    {geoError}
                  </p>
                )}

                {geoResults.length > 0 && (
                  <div className="mt-2 p-2 bg-blue-50/60 border border-blue-200 rounded-lg space-y-1">
                    <span className="text-[10px] uppercase font-bold text-blue-900 tracking-wider block">
                      Select matching location to set pin coordinates:
                    </span>
                    {geoResults.map((feat: any, idx: number) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectLocation(feat)}
                        className="w-full text-left p-2 rounded bg-white hover:bg-blue-100/70 border border-slate-200 text-xs text-slate-800 flex items-start gap-2 transition"
                      >
                        <MapPin className="size-3.5 text-blue-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold">{feat.place_name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            Lat: {feat.center[1]?.toFixed(4)}, Long: {feat.center[0]?.toFixed(4)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={formData.contact?.city || ""}
                    onChange={(e) => handleChange("contact", "city", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Office Contact / Phone Number *
                  </label>
                  <input
                    type="text"
                    value={formData.contact?.phone || ""}
                    onChange={(e) => handleChange("contact", "phone", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Displayed in 01 — Unit Specifications and portal contact headers.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Office Landline / Alternate Number
                  </label>
                  <input
                    type="text"
                    value={formData.contact?.alternatePhone || ""}
                    onChange={(e) => handleChange("contact", "alternatePhone", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={formData.contact?.email || ""}
                    onChange={(e) => handleChange("contact", "email", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Chat Number (with country code)
                  </label>
                  <input
                    type="text"
                    value={formData.contact?.whatsappNumber || ""}
                    onChange={(e) => handleChange("contact", "whatsappNumber", e.target.value)}
                    placeholder="e.g. 919876543210"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Working Hours
                  </label>
                  <input
                    type="text"
                    value={formData.contact?.workingHours || ""}
                    onChange={(e) => handleChange("contact", "workingHours", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Latitude (e.g. 21.1278)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formData.contact?.latitude ?? ""}
                    onChange={(e) =>
                      handleChange(
                        "contact",
                        "latitude",
                        e.target.value ? parseFloat(e.target.value) : undefined
                      )
                    }
                    placeholder="e.g. 21.1278"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Longitude (e.g. 79.1396)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formData.contact?.longitude ?? ""}
                    onChange={(e) =>
                      handleChange(
                        "contact",
                        "longitude",
                        e.target.value ? parseFloat(e.target.value) : undefined
                      )
                    }
                    placeholder="e.g. 79.1396"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              {/* Live Location Map Marker Preview */}
              {(formData.contact?.latitude && formData.contact?.longitude) || formData.contact?.address ? (
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="size-4 text-rose-600" />
                      Live Map Pin Preview (Marker drops exactly on your office coordinates)
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {formData.contact?.latitude && formData.contact?.longitude
                        ? `${formData.contact.latitude}, ${formData.contact.longitude}`
                        : "Address Query"}
                    </span>
                  </div>
                  <div className="w-full h-44 rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
                    <iframe
                      src={`https://maps.google.com/maps?q=${
                        formData.contact?.latitude && formData.contact?.longitude
                          ? `${formData.contact.latitude},${formData.contact.longitude}`
                          : encodeURIComponent(formData.contact?.address || "")
                      }&z=16&output=embed`}
                      width="100%"
                      height="100%"
                      style={{ border: 0 }}
                      loading="lazy"
                      title="Customizer Live Map Pin Preview"
                    />
                  </div>
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Google Maps Custom Embed URL (Optional Override)
                </label>
                <input
                  type="text"
                  value={formData.contact?.googleMapsEmbedUrl || ""}
                  onChange={(e) => handleChange("contact", "googleMapsEmbedUrl", e.target.value)}
                  placeholder="https://www.google.com/maps/embed?pb=..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-[11px]"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  If Latitude &amp; Longitude are given, the map automatically places a precise red pin at your exact office location.
                </p>
              </div>

              {/* Branch offices */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Building className="size-4 text-blue-600" />
                      Branch Offices
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Add each branch by name. They appear on the Contact page, the About page and in the footer,
                      after the head office. Rows without an address are not saved.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addBranch}
                    disabled={branches.length >= MAX_OFFICE_BRANCHES}
                    className="inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition"
                  >
                    <Plus className="size-3.5" />
                    Add Branch
                  </button>
                </div>

                {branches.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                    No branch offices yet. Click <span className="font-semibold">Add Branch</span> to add one.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {branches.map((branch, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Branch {idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveBranch(idx, -1)}
                              disabled={idx === 0}
                              className="px-2 py-0.5 text-xs font-bold text-slate-600 border border-slate-200 bg-white rounded disabled:opacity-40"
                              title="Move up"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => moveBranch(idx, 1)}
                              disabled={idx === branches.length - 1}
                              className="px-2 py-0.5 text-xs font-bold text-slate-600 border border-slate-200 bg-white rounded disabled:opacity-40"
                              title="Move down"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => removeBranch(idx)}
                              className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-200 bg-white rounded"
                              title="Remove branch"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Branch Name *
                            </label>
                            <input
                              type="text"
                              value={branch.name || ""}
                              maxLength={OFFICE_BRANCH_NAME_MAX}
                              onChange={(e) => updateBranch(idx, "name", e.target.value)}
                              placeholder="e.g. Bhopal Branch"
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Branch Phone (optional)
                            </label>
                            <input
                              type="text"
                              value={branch.phone || ""}
                              onChange={(e) => updateBranch(idx, "phone", e.target.value)}
                              placeholder="e.g. +91 98765 43210"
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Full Address *
                          </label>
                          <textarea
                            rows={3}
                            value={branch.address || ""}
                            maxLength={OFFICE_BRANCH_ADDRESS_MAX}
                            onChange={(e) => updateBranch(idx, "address", e.target.value)}
                            placeholder={"e.g. Geet Bungalow, Phase 5,\nAyodhya Bypass Road,\nBhopal, Madhya Pradesh – 462041"}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Line breaks are kept on the website.
                          </p>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Google Maps Link (optional)
                          </label>
                          <input
                            type="text"
                            value={branch.mapUrl || ""}
                            onChange={(e) => updateBranch(idx, "mapUrl", e.target.value)}
                            placeholder="https://maps.app.goo.gl/... (leave empty to search the address)"
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 font-mono text-[11px]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-slate-400">
                  {branches.length} / {MAX_OFFICE_BRANCHES} branches
                </p>
              </div>
            </div>
          )}

          {/* 5. Social Media Tab */}
          {activeTab === "social" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Social Media Handles &amp; Links</h3>
              <p className="text-xs text-slate-500">
                These show in the public footer and on your dedicated contact page.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Facebook</label>
                  <input
                    type="text"
                    value={formData.socialLinks?.facebook || ""}
                    onChange={(e) => handleChange("socialLinks", "facebook", e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Instagram</label>
                  <input
                    type="text"
                    value={formData.socialLinks?.instagram || ""}
                    onChange={(e) => handleChange("socialLinks", "instagram", e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">LinkedIn</label>
                  <input
                    type="text"
                    value={formData.socialLinks?.linkedin || ""}
                    onChange={(e) => handleChange("socialLinks", "linkedin", e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">YouTube</label>
                  <input
                    type="text"
                    value={formData.socialLinks?.youtube || ""}
                    onChange={(e) => handleChange("socialLinks", "youtube", e.target.value)}
                    placeholder="https://youtube.com/@..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 6. Regulatory & RERA Tab */}
          {activeTab === "regulatory" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Regulatory &amp; RERA Customization</h3>
              <p className="text-xs text-slate-500">
                Your RERA badge and registration number appear in the website footer and on the Contact page. The footer also links to the official RERA website ({RERA_VERIFICATION_SITE.label}) so visitors can verify the number.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RERA Badge Title
                </label>
                <input
                  type="text"
                  value={formData.regulatory?.badgeText || ""}
                  onChange={(e) => handleChange("regulatory", "badgeText", e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RERA License / Registration Number
                </label>
                <input
                  type="text"
                  value={formData.regulatory?.registrationNumber || ""}
                  onChange={(e) => handleChange("regulatory", "registrationNumber", e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
                <span className="font-semibold text-slate-800">Footer preview: </span>
                {formData.regulatory?.badgeText || formData.regulatory?.registrationNumber ? (
                  <>
                    {formData.regulatory?.badgeText}
                    {formData.regulatory?.badgeText && formData.regulatory?.registrationNumber ? " · " : ""}
                    {formData.regulatory?.registrationNumber && (
                      <span className="font-mono">RERA No. {formData.regulatory.registrationNumber}</span>
                    )}
                    {formData.regulatory?.registrationNumber && (
                      <span className="text-blue-600"> · {RERA_VERIFICATION_SITE.label} ↗</span>
                    )}
                  </>
                ) : (
                  <span className="text-slate-400">nothing shown (fill the fields above)</span>
                )}
              </div>
            </div>
          )}

          {/* Property suggestion pop-up */}
          {activeTab === "popup" && (() => {
            const lp: any = { ...DEFAULT_LEAD_POPUP, ...(formData.leadPopup || {}) };
            const benefits: Array<{ label: string; icon: string }> = Array.isArray(lp.benefits)
              ? lp.benefits
              : DEFAULT_LEAD_POPUP.benefits;
            const setLp = (patch: Record<string, unknown>) =>
              setFormData((prev: any) => ({
                ...prev,
                leadPopup: { ...DEFAULT_LEAD_POPUP, ...(prev.leadPopup || {}), ...patch },
              }));
            const gb: any = formData.greetingBubble || {};
            const setGb = (patch: Record<string, unknown>) =>
              setFormData((prev: any) => ({
                ...prev,
                greetingBubble: { ...(prev.greetingBubble || {}), ...patch },
              }));
            const setBenefit = (index: number, patch: Record<string, string>) =>
              setLp({ benefits: benefits.map((b, i) => (i === index ? { ...b, ...patch } : b)) });
            const inputCls =
              "w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500";

            return (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Property Suggestion Pop-up</h3>
                    <p className="text-xs text-slate-500">
                      A card that slides in after a visitor stays on a page and recommends one of
                      your properties: the best match for their filters, a similar listing on a
                      property page, or a random listing. Clicking it opens that property.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLp({ badgeText: "", headline: "", highlightText: "", subtitle: "", benefits: [] })
                    }
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <X className="size-3.5" /> Clear texts
                  </button>
                </div>

                <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white px-4 py-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lp.enabled !== false}
                    onChange={(e) => setLp({ enabled: e.target.checked })}
                    className="mt-0.5 size-4 accent-emerald-600 cursor-pointer"
                  />
                  <span>
                    <span className="block text-xs font-bold text-emerald-900">
                      Show the property suggestion pop-up on my website
                    </span>
                    <span className="block text-[11px] text-emerald-700/80 leading-snug mt-0.5">
                      Appears once per page per visit and never while the visitor is typing.
                    </span>
                  </span>
                </label>

                <div className={`space-y-5 ${lp.enabled === false ? "opacity-50 pointer-events-none" : ""}`}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Slide in from
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {(["left", "right"] as const).map((side) => {
                          const active = (lp.position === "left" ? "left" : "right") === side;
                          return (
                            <button
                              key={side}
                              type="button"
                              onClick={() => setLp({ position: side })}
                              className={`rounded-xl border p-2 text-left transition ${
                                active
                                  ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/20"
                                  : "border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              <div className={`flex h-12 rounded-md bg-slate-100 p-1.5 ${side === "left" ? "justify-start" : "justify-end"}`}>
                                <div className={`h-full w-1/3 rounded ${active ? "bg-blue-500" : "bg-slate-300"}`} />
                              </div>
                              <span className="mt-1.5 block text-[11px] font-semibold capitalize text-slate-700">
                                {side} side
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Show after (seconds on a page)
                      </label>
                      <input
                        type="number"
                        min={3}
                        max={120}
                        value={lp.delaySeconds ?? 10}
                        onChange={(e) => setLp({ delaySeconds: e.target.value === "" ? "" : Number(e.target.value) })}
                        className={inputCls}
                      />
                      <p className="mt-1 text-[11px] text-slate-400">Between 3 and 120 seconds. Default 10.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Badge text</label>
                      <input
                        type="text"
                        maxLength={30}
                        value={lp.badgeText ?? ""}
                        onChange={(e) => setLp({ badgeText: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
                      <input
                        type="text"
                        maxLength={40}
                        value={lp.headline ?? ""}
                        onChange={(e) => setLp({ headline: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Highlighted words <span className="font-normal text-slate-400">(shown in gold)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={lp.highlightText ?? ""}
                        onChange={(e) => setLp({ highlightText: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Short message</label>
                      <input
                        type="text"
                        maxLength={120}
                        value={lp.subtitle ?? ""}
                        onChange={(e) => setLp({ subtitle: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="block text-xs font-semibold text-slate-700">
                        Benefits <span className="font-normal text-slate-400">(up to {LEAD_POPUP_MAX_BENEFITS}, leave empty to hide)</span>
                      </span>
                      {benefits.length < LEAD_POPUP_MAX_BENEFITS && (
                        <button
                          type="button"
                          onClick={() => setLp({ benefits: [...benefits, { label: "", icon: "star" }] })}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <Plus className="size-3.5" /> Add benefit
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {benefits.length === 0 && (
                        <p className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-center text-[11px] text-slate-400">
                          No benefits. The pop-up will show only the headline and the property.
                        </p>
                      )}
                      {benefits.map((b, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={28}
                            value={b.label}
                            onChange={(e) => setBenefit(i, { label: e.target.value })}
                            className={inputCls}
                          />
                          <select
                            value={b.icon}
                            onChange={(e) => setBenefit(i, { icon: e.target.value })}
                            className="w-36 shrink-0 px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {LEAD_POPUP_ICONS.map((icon) => (
                              <option key={icon} value={icon}>
                                {LEAD_POPUP_ICON_LABELS[icon] || icon}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setLp({ benefits: benefits.filter((_, j) => j !== i) })}
                            aria-label="Remove benefit"
                            className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* "Hi there" greeting bubble above the contact buttons */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">&quot;Hi there 👋&quot; Greeting Bubble</h3>
                    <p className="text-xs text-slate-500">
                      The small chat bubble that appears above the WhatsApp / Contact buttons a few
                      seconds after a page opens (computers only, never on phones). Its link opens
                      the quick contact form.
                    </p>
                  </div>
                  <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white px-4 py-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gb.enabled !== false}
                      onChange={(e) => setGb({ enabled: e.target.checked })}
                      className="mt-0.5 size-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>
                      <span className="block text-xs font-bold text-emerald-900">
                        Show the greeting bubble on my website
                      </span>
                      <span className="block text-[11px] text-emerald-700/80 leading-snug mt-0.5">
                        Turn off to hide it on every page. The WhatsApp and Contact buttons stay.
                      </span>
                    </span>
                  </label>
                  <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${gb.enabled === false ? "opacity-50 pointer-events-none" : ""}`}>
                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">Greeting</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={gb.title || ""}
                        onChange={(e) => setGb({ title: e.target.value })}
                        placeholder="Hi there 👋"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">Link text</span>
                      <input
                        type="text"
                        maxLength={60}
                        value={gb.button || ""}
                        onChange={(e) => setGb({ button: e.target.value })}
                        placeholder="Send us a message →"
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">Message</span>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={gb.text || ""}
                        onChange={(e) => setGb({ text: e.target.value })}
                        placeholder="Looking for a property? Ask us anything — we're happy to help."
                        className={`${inputCls} resize-y`}
                      />
                      <p className="mt-1 text-[10px] text-slate-400">Empty fields keep the standard wording shown in grey.</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 7. Footer Tab */}
          {activeTab === "footer" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Footer Text Customizer</h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Brand Logo (Server Upload)
                </label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs transition">
                    <Upload className="size-4 text-blue-600" />
                    <span>{uploadingFooterLogo ? "Uploading file..." : "Upload Footer Logo"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      disabled={uploadingFooterLogo}
                      onChange={(e) => handleFileUpload(e, "footerLogo")}
                      className="hidden"
                    />
                  </label>

                  {formData.footer?.logoUrl || formData.branding?.logoUrl ? (
                    <div className="flex items-center gap-2">
                      <div className="h-10 px-2 border border-slate-200 rounded flex items-center bg-slate-900">
                        <img
                          src={formData.footer?.logoUrl || formData.branding?.logoUrl}
                          alt="Footer Logo Preview"
                          className="max-h-8 max-w-[120px] object-contain"
                        />
                      </div>
                      {formData.footer?.logoUrl && (
                        <button
                          type="button"
                          onClick={() => handleChange("footer", "logoUrl", "")}
                          className="text-xs text-rose-600 hover:underline font-semibold"
                        >
                          Reset to Main Logo
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      If left empty, your main Brand Logo is automatically used in the footer.
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Custom footer logo (e.g. white or light variation for dark footers).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Brand Blurb (About the Agency)
                </label>
                <textarea
                  rows={3}
                  value={formData.footer?.aboutText || ""}
                  onChange={(e) => handleChange("footer", "aboutText", e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Copyright Text
                </label>
                <input
                  type="text"
                  value={formData.footer?.copyrightText || ""}
                  onChange={(e) => handleChange("footer", "copyrightText", e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* 8. SEO & Metadata Tab */}
          {activeTab === "seo" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">SEO &amp; Search Engine Metadata</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure how your public website appears in Google search results, social shares, and browser tabs.
                </p>
              </div>

              {/* Search Engine Indexing Toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50 transition">
                <input
                  type="checkbox"
                  checked={formData.seo?.robotsIndex ?? true}
                  onChange={(e) => handleChange("seo", "robotsIndex", e.target.checked)}
                  className="mt-0.5 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Allow search engines to index this website
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    When enabled, Google and other search engines can crawl and index your public pages and sitemap. Disable to set <span className="font-mono">noindex, nofollow</span>.
                  </div>
                </div>
              </label>

              {/* Default Meta Title & Description */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Default Meta Title
                  </label>
                  <input
                    type="text"
                    value={formData.seo?.metaTitle || ""}
                    onChange={(e) => handleChange("seo", "metaTitle", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Recommended: 50–60 characters. Falls back to your Company Name if left blank.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Default Meta Description
                  </label>
                  <textarea
                    rows={2}
                    value={formData.seo?.metaDescription || ""}
                    onChange={(e) => handleChange("seo", "metaDescription", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Recommended: 140–160 characters for optimal search result snippets.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Comma-separated Meta Keywords
                  </label>
                  <input
                    type="text"
                    value={formData.seo?.keywords || ""}
                    onChange={(e) => handleChange("seo", "keywords", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Social Share OG Image & Favicon */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Social Share / OG Image URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={formData.seo?.ogImageUrl || ""}
                      onChange={(e) => handleChange("seo", "ogImageUrl", e.target.value)}
                      placeholder="https://... or upload image"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs transition shrink-0">
                      <Upload className="size-3.5 text-blue-600" />
                      <span>{uploadingOgImage ? "..." : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingOgImage}
                        onChange={(e) => handleFileUpload(e, "ogImage")}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Shown when links are shared on WhatsApp, LinkedIn, or X (recommended 1200×630).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custom Favicon URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={formData.seo?.faviconUrl || ""}
                      onChange={(e) => handleChange("seo", "faviconUrl", e.target.value)}
                      placeholder="https://... or upload icon"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer shadow-2xs transition shrink-0">
                      <Upload className="size-3.5 text-blue-600" />
                      <span>{uploadingFavicon ? "..." : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/png,image/x-icon,image/svg+xml,image/webp"
                        disabled={uploadingFavicon}
                        onChange={(e) => handleFileUpload(e, "favicon")}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Square icon displayed in browser tabs (PNG, ICO, or SVG).
                  </p>
                </div>
              </div>

              {/* Google Search Console Verification */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Google Search Console Verification Code
                </label>
                <input
                  type="text"
                  value={formData.seo?.googleSiteVerification || ""}
                  onChange={(e) => handleChange("seo", "googleSiteVerification", e.target.value)}
                  placeholder="e.g. google-site-verification token value"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Outputs <span className="font-mono">&lt;meta name=&quot;google-site-verification&quot; content=&quot;...&quot; /&gt;</span> on your portal pages.
                </p>
              </div>

              {/* Per-Page SEO Overrides */}
              <div className="pt-3 border-t border-slate-200 space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Per-Page SEO Overrides (Optional)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Customize titles and descriptions for individual portal sections. Leave blank to use the defaults above.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 p-3.5 rounded-xl border border-blue-200 bg-blue-50/40">
                  <div className="text-xs font-bold text-slate-800">
                    Home Page (/ and /portal-properties)
                    <span className="ml-1.5 font-normal text-slate-500">
                      — the title shown in Google and on the browser tab for your main page
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        Home Page Title
                      </label>
                      <span className="text-[10px] text-slate-400">
                        {(formData.seo?.pages?.homeTitle || "").length} characters
                      </span>
                    </div>
                    <input
                      type="text"
                      value={formData.seo?.pages?.homeTitle || ""}
                      onChange={(e) => handleSeoPageChange("homeTitle", e.target.value)}
                      placeholder="e.g. 9PILLARS | Real Estate Advisory in Nagpur | Square Feet to Acres"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="mt-1 text-[10px] text-slate-400">
                      Used exactly as written. Empty: the Default Meta Title above, else your Company Name.
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        Home Page Meta Description
                      </label>
                      <span className="text-[10px] text-slate-400">
                        {(formData.seo?.pages?.homeDescription || "").length} characters
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={formData.seo?.pages?.homeDescription || ""}
                      onChange={(e) => handleSeoPageChange("homeDescription", e.target.value)}
                      placeholder="e.g. 9PILLARS, established 2005: residential, commercial, industrial and land advisory in Nagpur."
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="mt-1 text-[10px] text-slate-400">
                      Recommended 140–160 characters. Empty: the Default Meta Description above.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="md:col-span-2 text-xs font-bold text-slate-800">
                    Property Listings Page (/portal-listings)
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Properties Page Title
                    </label>
                    <input
                      type="text"
                      value={formData.seo?.pages?.propertiesTitle || ""}
                      onChange={(e) => handleSeoPageChange("propertiesTitle", e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Properties Page Description
                    </label>
                    <input
                      type="text"
                      value={formData.seo?.pages?.propertiesDescription || ""}
                      onChange={(e) => handleSeoPageChange("propertiesDescription", e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="md:col-span-2 text-xs font-bold text-slate-800">
                    Projects Listing Page (/portal-projects)
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Projects Page Title
                    </label>
                    <input
                      type="text"
                      value={formData.seo?.pages?.projectsTitle || ""}
                      onChange={(e) => handleSeoPageChange("projectsTitle", e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Projects Page Description
                    </label>
                    <input
                      type="text"
                      value={formData.seo?.pages?.projectsDescription || ""}
                      onChange={(e) => handleSeoPageChange("projectsDescription", e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="md:col-span-2 text-xs font-bold text-slate-800">
                    Contact Us Page (/portal-contact)
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Contact Page Title
                    </label>
                    <input
                      type="text"
                      value={formData.seo?.pages?.contactTitle || ""}
                      onChange={(e) => handleSeoPageChange("contactTitle", e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Contact Page Description
                    </label>
                    <input
                      type="text"
                      value={formData.seo?.pages?.contactDescription || ""}
                      onChange={(e) => handleSeoPageChange("contactDescription", e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 9. Real Estate News in 60 Seconds Tab */}
          {activeTab.startsWith("hs_") && (
            <HomeSectionsEditor
              key={activeTab}
              only={activeTab.slice(3) as EditorKey}
              value={formData.homeSections}
              onChange={(next) => setFormData((prev: any) => ({ ...prev, homeSections: next }))}
            />
          )}

          {activeTab.startsWith("sig_") && (
            (formData.homeTemplate || "template2") === "template2" ? (
              <div className="space-y-4">
                <SignatureContentEditor
                  key={activeTab}
                  section={activeTab.slice(4) as SignatureEditorSection}
                  value={formData.siteContent}
                  onChange={(next) => setFormData((prev: any) => ({ ...prev, siteContent: next }))}
                  onPreview={(path) => void showInPreview(path)}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                These options belong to the Signature Showcase (3D Ready) template. Select it in Template Design to edit them.
              </div>
            )
          )}

          {activeTab === "blog" &&
            (() => {
              // "My own menu" (Signature Showcase) replaces the standard menu: there the
              // switch adds / removes a Blog item in that menu instead.
              const ownMenu: any[] = Array.isArray(formData.siteContent?.header?.menu) ? formData.siteContent.header.menu : [];
              const usesOwnMenu =
                (formData.homeTemplate || "template2") === "template2" && (ownMenu.length > 0 || ownMenuMode);
              return (
                <BlogManager
                  adminId={adminId}
                  onPreview={(path) => void showInPreview(path)}
                  menuMode={usesOwnMenu ? "own" : "standard"}
                  page={formData.blogPage}
                  onPageChange={(next) => setFormData((prev: any) => ({ ...prev, blogPage: next }))}
                  navOn={usesOwnMenu ? menuHasLink(ownMenu, "/portal-blog") : formData.navbarVisibility?.blog === true}
                  onToggleNav={(on) => {
                    if (usesOwnMenu && on && !menuHasLink(ownMenu, "/portal-blog") && ownMenu.length >= SITE_LIMITS.menu) {
                      toast.error(`Your menu already has ${SITE_LIMITS.menu} items. Remove one, or add Blog inside a dropdown.`);
                      return;
                    }
                    setFormData((prev: any) => {
                      const menu: any[] = Array.isArray(prev.siteContent?.header?.menu) ? prev.siteContent.header.menu : [];
                      const nextMenu = !usesOwnMenu
                        ? menu
                        : on
                          ? menuHasLink(menu, "/portal-blog")
                            ? menu
                            : [...menu, { label: getSiteText(prev)("pw_nav_blog") || "Blog", href: "/portal-blog", children: [] }]
                          : removeMenuLink(menu, "/portal-blog");
                      return {
                        ...prev,
                        navbarVisibility: { ...(prev.navbarVisibility || {}), blog: on },
                        ...(usesOwnMenu
                          ? {
                              siteContent: {
                                ...(prev.siteContent || {}),
                                header: { ...(prev.siteContent?.header || {}), menu: nextMenu },
                              },
                            }
                          : {}),
                      };
                    });
                  }}
                />
              );
            })()}

          {activeTab === "legal" && (
            <LegalPagesManager adminId={adminId} settings={formData} onPreview={(path) => void showInPreview(path)} />
          )}

          {activeTab === "news" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Real Estate News in 60 Seconds (Top 5)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add or edit up to 5 short market update reels or videos using YouTube or Instagram links (
                    {Array.isArray(formData.newsItems) ? Math.min(formData.newsItems.length, 5) : 0}/5).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={
                    Array.isArray(formData.newsItems) &&
                    formData.newsItems.length >= 5
                  }
                  onClick={() => {
                    const current = Array.isArray(formData.newsItems)
                      ? formData.newsItems
                      : [];
                    if (current.length >= 5) return;
                    setFormData((prev: any) => ({
                      ...prev,
                      newsItems: [
                        ...current,
                        { title: "", category: "", url: "" },
                      ],
                    }));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  Add News Video
                </button>
              </div>

              {(!Array.isArray(formData.newsItems) ||
                formData.newsItems.length === 0) && (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                  No news videos added yet. Click &ldquo;Add News Video&rdquo; to add a YouTube or Instagram link.
                </div>
              )}

              <div className="space-y-3">
                {(Array.isArray(formData.newsItems) ? formData.newsItems : []).map(
                  (item: { title?: string; category?: string; url?: string }, idx: number) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          News Item #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (formData.newsItems || []).filter(
                              (_: any, i: number) => i !== idx
                            );
                            setFormData((prev: any) => ({
                              ...prev,
                              newsItems: next,
                            }));
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Headline / Title *
                          </label>
                          <input
                            type="text"
                            value={item.title || ""}
                            onChange={(e) => {
                              const next = [...(formData.newsItems || [])];
                              next[idx] = { ...next[idx], title: e.target.value };
                              setFormData((prev: any) => ({
                                ...prev,
                                newsItems: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Category Badge (Optional)
                          </label>
                          <input
                            type="text"
                            value={item.category || ""}
                            onChange={(e) => {
                              const next = [...(formData.newsItems || [])];
                              next[idx] = { ...next[idx], category: e.target.value };
                              setFormData((prev: any) => ({
                                ...prev,
                                newsItems: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            YouTube or Instagram Link *
                          </label>
                          <input
                            type="url"
                            value={item.url || ""}
                            onChange={(e) => {
                              const next = [...(formData.newsItems || [])];
                              next[idx] = { ...next[idx], url: e.target.value };
                              setFormData((prev: any) => ({
                                ...prev,
                                newsItems: next,
                              }));
                            }}
                            placeholder="https://www.youtube.com/watch?v=... or https://www.instagram.com/reel/..."
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* 10. Testimonials Tab */}
          {activeTab === "testimonials" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Client Testimonials &amp; Success Stories
                    </h3>
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {(Array.isArray(formData.testimonials)
                        ? formData.testimonials.length
                        : 0)} / {MAX_TESTIMONIALS}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add up to {MAX_TESTIMONIALS} client reviews with YouTube or Instagram links, description, name, designation, company, and property details. Preloaded examples can be edited or replaced anytime.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`/portal-testimonials?${
                      agencySlug
                        ? `agency=${encodeURIComponent(agencySlug)}`
                        : `adminId=${encodeURIComponent(adminId)}`
                    }`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition"
                  >
                    <ExternalLink className="size-3.5" />
                    Preview Page
                  </a>
                  <button
                    type="button"
                    disabled={
                      Array.isArray(formData.testimonials) &&
                      formData.testimonials.length >= MAX_TESTIMONIALS
                    }
                    onClick={() => {
                      const current = Array.isArray(formData.testimonials)
                        ? formData.testimonials
                        : [];
                      if (current.length >= MAX_TESTIMONIALS) return;
                      setFormData((prev: any) => ({
                        ...prev,
                        testimonials: [
                          ...current,
                          {
                            name: "",
                            designation: "",
                            company: "",
                            description: "",
                            details: "",
                            videoUrl: "",
                            imageUrl: "",
                            cardStyle: "auto",
                          },
                        ],
                      }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Testimonial
                  </button>
                </div>
              </div>

              {/* Google Review QR Code & Link */}
              <div className="p-4 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50/70 to-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Google Review QR Code &amp; Review Link
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Add your Google Business review QR code image and review link to display on the Testimonials section &amp; page.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-4 items-start">
                  {/* QR Image Upload + Preview */}
                  <div className="space-y-2">
                    <div className="w-36 h-36 rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-2">
                      {formData.googleReview?.qrImageUrl ? (
                        <img
                          src={formData.googleReview.qrImageUrl}
                          alt="Google Review QR Code"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400 text-center px-2">
                          No QR Code uploaded
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer transition">
                        {uploadingGoogleReviewQr ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Upload className="size-3.5" />
                        )}
                        <span>{uploadingGoogleReviewQr ? "Uploading..." : "Upload QR"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingGoogleReviewQr}
                          onChange={(e) => handleFileUpload(e, "googleReviewQr")}
                        />
                      </label>
                      {formData.googleReview?.qrImageUrl && (
                        <button
                          type="button"
                          onClick={() => handleChange("googleReview", "qrImageUrl", "")}
                          className="px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Review Link & Image URL */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Google Review Link
                      </label>
                      <input
                        type="url"
                        value={formData.googleReview?.reviewUrl || ""}
                        onChange={(e) => handleChange("googleReview", "reviewUrl", e.target.value)}
                        placeholder="https://g.page/r/your-business-id/review"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Or Paste QR Image URL
                      </label>
                      <input
                        type="url"
                        value={formData.googleReview?.qrImageUrl || ""}
                        onChange={(e) => handleChange("googleReview", "qrImageUrl", e.target.value)}
                        placeholder="https://.../google-review-qr.png"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Heading (optional — leave blank for default)
                      </label>
                      <input
                        type="text"
                        value={formData.googleReview?.heading || ""}
                        onChange={(e) => handleChange("googleReview", "heading", e.target.value)}
                        placeholder={`Share your experience${formData.branding?.companyName ? ` with ${formData.branding.companyName}` : ""}`}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Description (optional — leave blank for default)
                      </label>
                      <textarea
                        rows={2}
                        value={formData.googleReview?.description || ""}
                        onChange={(e) => handleChange("googleReview", "description", e.target.value)}
                        placeholder="Scan the QR code or click below to read our Google reviews or share your feedback."
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {(!Array.isArray(formData.testimonials) ||
                formData.testimonials.length === 0) && (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                  <p>No testimonials added yet. Click &ldquo;Add Testimonial&rdquo; to add one.</p>
                </div>
              )}

              <div className="space-y-4">
                {(Array.isArray(formData.testimonials)
                  ? formData.testimonials
                  : []
                ).map(
                  (
                    item: {
                      name?: string;
                      designation?: string;
                      company?: string;
                      description?: string;
                      details?: string;
                      videoUrl?: string;
                      imageUrl?: string;
                      cardStyle?: "auto" | "video" | "dark_quote" | "split_accent";
                    },
                    idx: number,
                  ) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Testimonial #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (formData.testimonials || []).filter(
                              (_: any, i: number) => i !== idx,
                            );
                            setFormData((prev: any) => ({
                              ...prev,
                              testimonials: next,
                            }));
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Client Name *
                          </label>
                          <input
                            type="text"
                            value={item.name || ""}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Designation
                          </label>
                          <input
                            type="text"
                            value={item.designation || ""}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = {
                                ...next[idx],
                                designation: e.target.value,
                              };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Company
                          </label>
                          <input
                            type="text"
                            value={item.company || ""}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = {
                                ...next[idx],
                                company: e.target.value,
                              };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            YouTube or Instagram Link (Video / Reel / Post)
                          </label>
                          <input
                            type="url"
                            value={item.videoUrl || ""}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = {
                                ...next[idx],
                                videoUrl: e.target.value,
                              };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            placeholder="https://www.youtube.com/watch?v=... or https://www.instagram.com/reel/..."
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Card Style
                          </label>
                          <select
                            value={item.cardStyle || "auto"}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = {
                                ...next[idx],
                                cardStyle: e.target.value as any,
                              };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="auto">Auto (Varied Showcase)</option>
                            <option value="video">Video / Media Spotlight</option>
                            <option value="dark_quote">Dark Editorial Quote</option>
                            <option value="split_accent">Split Photo &amp; Accent</option>
                          </select>
                        </div>

                        <div className="md:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Testimonial Description / Quote *
                          </label>
                          <textarea
                            rows={3}
                            value={item.description || ""}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = {
                                ...next[idx],
                                description: e.target.value,
                              };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Additional Details (Property / Project / City / Highlight)
                          </label>
                          <input
                            type="text"
                            value={item.details || ""}
                            onChange={(e) => {
                              const next = [...(formData.testimonials || [])];
                              next[idx] = {
                                ...next[idx],
                                details: e.target.value,
                              };
                              setFormData((prev: any) => ({
                                ...prev,
                                testimonials: next,
                              }));
                            }}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Client Photo / Cover Image (Optional)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={item.imageUrl || ""}
                              onChange={(e) => {
                                const next = [...(formData.testimonials || [])];
                                next[idx] = {
                                  ...next[idx],
                                  imageUrl: e.target.value,
                                };
                                setFormData((prev: any) => ({
                                  ...prev,
                                  testimonials: next,
                                }));
                              }}
                              placeholder="Image URL or upload"
                              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
                            />
                            <label className="shrink-0 inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                              {uploadingTestimonialIdx === idx ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Upload className="size-3.5" />
                              )}
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleTestimonialImageUpload(e, idx)}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          {/* 11. Home Template Design Tab */}
          {/* Template Text Tab — every line the home templates render */}
          {activeTab === "texts" && (() => {
            const editingTemplate: HomeTemplateId =
              textTemplate ?? ((formData.homeTemplate || "template2") as HomeTemplateId);
            const content: Record<string, string> = formData.templateContent || {};
            // lines with default wording show it in the box; text equal to the
            // default is not saved, so later default changes still apply
            const shownText = (fld: { key: string; defaultText?: string }) =>
              content[fld.key] ?? fld.defaultText ?? "";
            const isChanged = (fld: { key: string; defaultText?: string }) =>
              Boolean(content[fld.key]?.trim()) && content[fld.key].trim() !== (fld.defaultText || "").trim();
            const setText = (key: string, value: string | undefined, defaultText?: string) =>
              setFormData((prev: any) => {
                const next = { ...(prev.templateContent || {}) };
                if (value === undefined || (defaultText && value.trim() === defaultText.trim())) delete next[key];
                else next[key] = value.slice(0, TEMPLATE_TEXT_MAX_CHARS);
                return { ...prev, templateContent: next };
              });
            const query = textFilter.trim().toLowerCase();
            // "My own menu" (3D template only) replaces the standard menu: its names are
            // edited where the menu is built (Navbar Control). These boxes stay for the standard menu.
            const ownMenuInUse =
              editingTemplate === "template2" &&
              (formData.homeTemplate || "template2") === "template2" &&
              ((Array.isArray(formData.siteContent?.header?.menu) && formData.siteContent.header.menu.length > 0) ||
                ownMenuMode);
            // 3D template: page banners (heading + text) are set in Navbar Control, next to
            // the menu item that opens the page — same saved text, one place to edit it
            const headingKeys = editingTemplate === "template2" ? navHeadingKeys() : new Set<string>();
            const textGroups = TEMPLATE_TEXT_GROUPS[editingTemplate].map((group) => ({
              ...group,
              movedHeading: group.fields.some((fld) => headingKeys.has(fld.key)),
              fields: group.fields.filter((fld) => !headingKeys.has(fld.key)),
            }));
            const groups = textGroups
              .map((group) => ({
                ...group,
                fields: query
                  ? group.fields.filter((fld) =>
                      [fld.label, shownText(fld), group.title]
                        .join(" ")
                        .toLowerCase()
                        .includes(query),
                    )
                  : group.fields,
              }))
              .filter((group) => group.fields.length > 0);
            const allFields = textGroups.flatMap((g) => g.fields);
            const filledCount = allFields.filter(isChanged).length;
            const hasDefaults = allFields.some((fld) => fld.defaultText);

            return (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Template Text</h3>
                  <p className="text-xs text-slate-500">
                    {hasDefaults ? (
                      <>
                        Every heading, button and label of the website, section by section in the
                        order they appear on the Home page. Each box shows the wording used now:
                        change it to use your own, Reset brings the default back, and{" "}
                        <code className="px-1 rounded bg-slate-100">-</code> hides a line. Use{" "}
                      </>
                    ) : (
                      <>
                        Write every heading, button and label shown on your Home page. Nothing is
                        pre-written: a line appears on your website only after you fill it in, and
                        an empty line is hidden. Use{" "}
                      </>
                    )}
                    <code className="px-1 rounded bg-slate-100">{"{company}"}</code> to insert your
                    company name.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { id: "template2", label: "Template Design 2 (3D)" },
                    { id: "template1", label: "Template Design 1" },
                    { id: "default", label: "Editorial Blueprint" },
                  ] as const).map((opt) => {
                    const active = editingTemplate === opt.id;
                    const live = (formData.homeTemplate || "template2") === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTextTemplate(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                          active
                            ? "bg-blue-50 text-blue-700 border-blue-200 font-bold"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                        {live && (
                          <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Live
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <div className="relative ml-auto">
                    <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={textFilter}
                      onChange={(e) => setTextFilter(e.target.value)}
                      placeholder="Find a line…"
                      className="w-56 pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-400"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-500">
                  {filledCount} of {allFields.length} lines {hasDefaults ? "changed" : "filled in"}. Search dropdowns show only
                  the options you name; a dropdown with no named options is hidden.
                </p>

                {groups.length === 0 && (
                  <p className="text-xs text-slate-500">No lines match “{textFilter}”.</p>
                )}

                {groups.map((group) => (
                  <details
                    key={group.id}
                    open={Boolean(query) || undefined}
                    className="rounded-xl border border-slate-200 bg-white"
                  >
                    <summary className="cursor-pointer select-none px-4 py-3 text-xs font-bold text-slate-800">
                      {group.title}
                      <span className="ml-2 font-normal text-slate-400">
                        {group.fields.filter(isChanged).length} / {group.fields.length}{" "}
                        {group.fields.some((fld) => fld.defaultText) ? "changed" : "filled"}
                      </span>
                    </summary>
                    {group.description && (
                      <p className="px-4 -mt-1 pb-3 text-[11px] text-slate-500">{group.description}</p>
                    )}
                    {ownMenuInUse && group.id === "pw_header" && (
                      <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                        <span className="text-[11px] text-amber-800">
                          You use <b>your own menu</b>, so these standard menu names are not shown on the website
                          now. Your menu&apos;s names are edited where you build it.
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab("navbar")}
                          className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                        >
                          Open Navbar Control →
                        </button>
                      </div>
                    )}
                    {group.movedHeading && (
                      <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5">
                        <span className="text-[11px] text-blue-800">
                          This page&apos;s <b>banner heading and text</b> are set in Navbar Control, next to the menu
                          item that opens it (standard menu: the item&apos;s &quot;Page heading&quot;; your own menu:
                          under each link).
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab("navbar")}
                          className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                        >
                          Open Navbar Control →
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3 px-4 pb-4">
                      {group.fields.map((fld) => {
                        const value = shownText(fld);
                        const canReset = fld.defaultText ? isChanged(fld) || content[fld.key] !== undefined : Boolean(value);
                        const inputCls =
                          "w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-blue-400";
                        return (
                          <div key={fld.key} className={fld.multiline ? "md:col-span-2" : ""}>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <label className="text-[11px] font-semibold text-slate-600">
                                {fld.label}
                              </label>
                              {canReset && (
                                <button
                                  type="button"
                                  onClick={() => setText(fld.key, undefined)}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                                  title={fld.defaultText ? "Bring the default wording back" : "Clear this line (it will be hidden on the website)"}
                                >
                                  <X className="size-3" /> {fld.defaultText ? "Reset" : "Clear"}
                                </button>
                              )}
                            </div>
                            {fld.multiline ? (
                              <textarea
                                rows={2}
                                value={value}
                                placeholder={fld.defaultText ? `Empty — default: ${fld.defaultText}` : "Empty — hidden on the website"}
                                onChange={(e) => setText(fld.key, e.target.value, fld.defaultText)}
                                className={inputCls}
                              />
                            ) : (
                              <input
                                type="text"
                                value={value}
                                placeholder={fld.defaultText ? `Empty — default: ${fld.defaultText}` : "Empty — hidden on the website"}
                                onChange={(e) => setText(fld.key, e.target.value, fld.defaultText)}
                                className={inputCls}
                              />
                            )}
                            {fld.hint && (
                              <p className="mt-1 text-[10px] text-slate-400">{fld.hint}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </details>
                ))}
              </div>
            );
          })()}

          {/* Page Loader Tab */}
          {activeTab === "loader" && (() => {
            const pl = { ...DEFAULT_PAGE_LOADER, ...(formData.pageLoader || {}) };
            const setPl = (patch: Record<string, unknown>) =>
              setFormData((prev: any) => ({
                ...prev,
                pageLoader: { ...DEFAULT_PAGE_LOADER, ...(prev.pageLoader || {}), ...patch },
              }));
            const brandName = formData.branding?.companyName?.trim() || "";
            const preview = getPageLoaderHtmlProps({ ...formData, pageLoader: pl }, brandName);
            // <input type="color"> only accepts #rrggbb
            const toColorInput = (hex: string) => {
              const h = hex.replace("#", "");
              if (/^[0-9a-f]{3,4}$/i.test(h)) return `#${h.slice(0, 3).split("").map((c) => c + c).join("")}`;
              if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return `#${h.slice(0, 6)}`;
              return "#000000";
            };
            const effective = resolvePageLoaderColors({ ...formData, pageLoader: pl });
            const useTheme = pl.useThemeColors !== false;
            const colorFields = [
              { key: "primaryColor", label: "Main colour (house tile, name)", value: effective.primaryColor },
              { key: "accentColor", label: "Accent colour (ring, roof, label)", value: effective.accentColor },
              { key: "backgroundColor", label: "Background colour", value: effective.backgroundColor },
            ] as const;

            return (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Page Loader</h3>
                  <p className="text-xs text-slate-500">
                    The animation visitors see every time a page of your website loads. Match it
                    to your website by using your Theme Colors, or pick its own colours.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                  {/* Live preview */}
                  <div
                    className="relative h-72 overflow-hidden rounded-xl border border-slate-200"
                    style={preview.style}
                  >
                    <div className="absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50">
                      <CustomDomainLoader preview />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                      <div className="text-xs font-bold text-slate-800">Loader theme</div>
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="radio"
                          name="loader-theme"
                          checked={useTheme}
                          onChange={() => setPl({ useThemeColors: true })}
                          className="mt-0.5 size-4 accent-blue-600 cursor-pointer"
                        />
                        <span>
                          <span className="block text-xs font-semibold text-slate-800">
                            Use my website Theme Colors
                          </span>
                          <span className="block text-[11px] text-slate-500">
                            Follows the Theme Colors tab automatically.
                          </span>
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="radio"
                          name="loader-theme"
                          checked={!useTheme}
                          onChange={() =>
                            setPl({
                              useThemeColors: false,
                              primaryColor: pl.primaryColor || effective.primaryColor,
                              accentColor: pl.accentColor || effective.accentColor,
                              backgroundColor: pl.backgroundColor || effective.backgroundColor,
                            })
                          }
                          className="mt-0.5 size-4 accent-blue-600 cursor-pointer"
                        />
                        <span className="block text-xs font-semibold text-slate-800">
                          Custom loader colours
                        </span>
                      </label>

                      <div className={`grid grid-cols-1 gap-3 pt-1 ${useTheme ? "opacity-50 pointer-events-none" : ""}`}>
                        {colorFields.map(({ key, label, value }) => (
                          <div key={key}>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              {label}
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={toColorInput(value)}
                                disabled={useTheme}
                                onChange={(e) => setPl({ [key]: e.target.value })}
                                className="size-9 rounded border border-slate-300 p-0.5 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={useTheme ? value : pl[key] || ""}
                                disabled={useTheme}
                                onChange={(e) => setPl({ [key]: e.target.value })}
                                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                      <div className="text-xs font-bold text-slate-800">Loader text</div>
                      <p className="text-[11px] text-slate-500 -mt-2">
                        Nothing is pre-written: a text appears only after you fill it in; empty
                        texts are hidden. The name shown is your domain (or company name).
                      </p>
                      {([
                        { key: "eyebrow", label: "Small label above the name" },
                        { key: "message", label: "Loading message" },
                        { key: "tagline", label: "Tagline at the bottom" },
                      ] as const).map(({ key, label }) => (
                        <div key={key}>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {label}
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_LOADER_TEXT_MAX}
                            value={formData.pageLoader?.[key] ?? ""}
                            placeholder="Empty — hidden"
                            onChange={(e) => setPl({ [key]: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-blue-400"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === "templates" && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Public Website Home Template Design
                </h3>
                <p className="text-xs text-slate-500">
                  Choose which layout style your public website Home page displays to visitors.
                </p>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 to-white px-4 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.enable3dEffects !== false}
                  onChange={(e) =>
                    setFormData((prev: any) => ({
                      ...prev,
                      enable3dEffects: e.target.checked,
                    }))
                  }
                  className="mt-0.5 size-4 accent-violet-600 cursor-pointer"
                />
                <span>
                  <span className="block text-xs font-bold text-violet-900">
                    Enable 3D interactive effects across the whole website
                  </span>
                  <span className="block text-[11px] text-violet-700/80 leading-snug mt-0.5">
                    Depth-parallax banners, 3D tilt cards, flip-in sections and a rotating 3D
                    building on every public page (home, listings, property &amp; project
                    details, about, contact, testimonials). Automatically turned off for
                    visitors who prefer reduced motion.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white px-4 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.enableGuestPropertyListing === true}
                  onChange={(e) =>
                    setFormData((prev: any) => ({
                      ...prev,
                      enableGuestPropertyListing: e.target.checked,
                    }))
                  }
                  className="mt-0.5 size-4 accent-emerald-600 cursor-pointer"
                />
                <span>
                  <span className="block text-xs font-bold text-emerald-900">
                    Allow owners to &quot;Register your property for free&quot; on the website
                  </span>
                  <span className="block text-[11px] text-emerald-700/80 leading-snug mt-0.5">
                    Shows a &quot;List Property&quot; option in the navbar, a &quot;Register your
                    property free&quot; banner on the home page (all templates) and an optional
                    floating pop-up card on every page. Submitted properties appear in Properties
                    &amp; Inventory &rarr; Guest Property for you to review. When off, everything is
                    hidden and no submissions are accepted.
                  </span>
                </span>
              </label>

              {formData.enableGuestPropertyListing === true && (
                <div className="-mt-2 rounded-xl border border-emerald-100 bg-white px-4 py-3 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.enableGuestListingBanner !== false}
                      onChange={(e) =>
                        setFormData((prev: any) => ({
                          ...prev,
                          enableGuestListingBanner: e.target.checked,
                        }))
                      }
                      className="mt-0.5 size-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>
                      <span className="block text-xs font-bold text-slate-800">
                        Show &quot;Register your property free&quot; banner on the home page
                      </span>
                      <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                        Turn off to hide only the home page banner while keeping the navbar
                        &quot;List Property&quot; option (and the pop-up card, if on) working.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.enableGuestListingBubble !== false}
                      onChange={(e) =>
                        setFormData((prev: any) => ({
                          ...prev,
                          enableGuestListingBubble: e.target.checked,
                        }))
                      }
                      className="mt-0.5 size-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>
                      <span className="block text-xs font-bold text-slate-800">
                        Show floating &quot;Register My Property&quot; pop-up card on every page
                      </span>
                      <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                        Turn off to hide only the left-side pop-up card while keeping the navbar
                        &quot;List Property&quot; option and home page banner active.
                      </span>
                    </span>
                  </label>

                  {formData.enableGuestListingBubble !== false && (
                    <div className="pt-1 border-t border-slate-100">
                      <span className="block text-[11px] font-bold text-slate-700 mb-2">
                        Pop-up position (left side of the screen)
                      </span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: "top", label: "Top left" },
                        { id: "middle", label: "Middle left" },
                        { id: "bottom", label: "Bottom left" },
                      ] as const
                    ).map((opt) => {
                      const active =
                        (formData.guestListingBubblePosition || "bottom") === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setFormData((prev: any) => ({
                              ...prev,
                              guestListingBubblePosition: opt.id,
                            }))
                          }
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                          }`}
                        >
                          {/* mini screen showing where the pop-up sits */}
                          <span
                            className={`relative block h-5 w-7 rounded-[3px] border ${
                              active ? "border-white/70" : "border-slate-300"
                            }`}
                          >
                            <span
                              className={`absolute left-0.5 h-1.5 w-3 rounded-[1px] ${
                                active ? "bg-white" : "bg-emerald-500"
                              } ${
                                opt.id === "top"
                                  ? "top-0.5"
                                  : opt.id === "middle"
                                    ? "top-1/2 -translate-y-1/2"
                                    : "bottom-0.5"
                              }`}
                            />
                          </span>
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[
                  {
                    id: "template2" as const,
                    badge: "Template Design 2 · Default (3D)",
                    title: "Signature Showcase (3D Ready)",
                    description:
                      "Premium image-led layout with a rounded full-bleed hero and the property filter bar, tilt listing cards, bento project grid, about & client stories and a contact CTA band. Used when no template is chosen.",
                    highlights: [
                      "Full-bleed photo hero + property filter bar",
                      "Listing cards + bento New Projects grid with city pills",
                      "About, journey cards, testimonials, videos, news & CTA",
                    ],
                  },
                  {
                    id: "template1" as const,
                    badge: "Template Design 1 · Classic",
                    title: "Classic Editorial Showcase",
                    description:
                      "The original editorial look: solid brand-colour hero with a serif headline and the property filter bar overlapping it, then New Projects & Listed Properties with city pills, video showcase and News in 60 Seconds.",
                    highlights: [
                      "Solid colour hero + serif headline + property filter bar",
                      "New Projects + Listed Properties (5-column cards, city pills)",
                      "Property & New Projects video showcase + News in 60s",
                    ],
                  },
                  {
                    id: "default" as const,
                    badge: "Editorial Blueprint",
                    title: "Classic Editorial Blueprint",
                    description:
                      "Photo hero with the property filter bar, then a Featured Listing spotlight, sortable Curated Property Register, Interactive Floor Blueprint viewer and Video Showcase.",
                    highlights: [
                      "01 — Featured Listing spotlight + companion cards",
                      "02 — Curated Property Register with sort",
                      "03 — Interactive Floor Blueprint & Technical Verification",
                    ],
                  },
                ].map((tpl) => {
                  const selected =
                    (formData.homeTemplate || "template2") === tpl.id;
                  const primaryColor =
                    formData.theme?.primaryColor || "#0e3b2e";
                  const accentColor = formData.theme?.accentColor || "#b5822c";
                  const paperColor = formData.theme?.paperColor || "#f6f2ea";

                  return (
                    <div
                      key={tpl.id}
                      onClick={() =>
                        setFormData((prev: any) => ({
                          ...prev,
                          homeTemplate: tpl.id,
                        }))
                      }
                      className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                        selected
                          ? "border-blue-600 bg-blue-50/60 shadow-sm"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                              selected
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {tpl.badge}
                          </span>
                          {selected && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700">
                              <CheckCircle2 className="size-3.5" />
                              Active
                            </span>
                          )}
                        </div>

                        {/* Mini Visual Wireframe Preview */}
                        <div
                          className="rounded-lg border border-slate-200 p-2.5 space-y-2"
                          style={{ backgroundColor: paperColor }}
                        >
                          <div
                            className="h-6 rounded flex items-center justify-between px-2"
                            style={{ backgroundColor: primaryColor }}
                          >
                            <span className="w-12 h-1.5 rounded bg-white/80" />
                            <span
                              className="w-6 h-2.5 rounded"
                              style={{ backgroundColor: accentColor }}
                            />
                          </div>

                          {tpl.id === "template2" ? (
                            <div className="space-y-1.5">
                              <div
                                className="relative h-12 rounded-[10px] overflow-hidden"
                                style={{
                                  background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                                }}
                              >
                                <span className="absolute left-2 top-2 w-14 h-1.5 rounded-full bg-white/90" />
                                <span className="absolute left-2 top-5 w-9 h-1.5 rounded-full bg-white/60" />
                                <span className="absolute left-2 right-2 bottom-1.5 h-3 rounded-full bg-white shadow-sm" />
                              </div>
                              <div className="grid grid-cols-3 gap-1">
                                {[1, 2, 3].map((n) => (
                                  <div
                                    key={n}
                                    className="h-6 rounded-[6px] bg-white border border-slate-200"
                                  />
                                ))}
                              </div>
                              <div className="grid grid-cols-4 grid-rows-2 gap-1 h-8">
                                <div
                                  className="col-span-2 row-span-2 rounded-[6px]"
                                  style={{ backgroundColor: primaryColor }}
                                />
                                {[1, 2, 3, 4].map((n) => (
                                  <div
                                    key={n}
                                    className="rounded-[4px] bg-slate-300"
                                  />
                                ))}
                              </div>
                            </div>
                          ) : tpl.id === "template1" ? (
                            <div className="space-y-1.5">
                              <div className="flex justify-center gap-1">
                                {[1, 2, 3, 4].map((n) => (
                                  <span
                                    key={n}
                                    className="w-5 h-1.5 rounded-full"
                                    style={{
                                      backgroundColor:
                                        n === 1 ? accentColor : "#cbd5e1",
                                    }}
                                  />
                                ))}
                              </div>
                              <div className="grid grid-cols-5 gap-1">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <div
                                    key={n}
                                    className="h-6 rounded bg-white border border-slate-200"
                                  />
                                ))}
                              </div>
                              <div className="h-5 rounded bg-slate-900 grid grid-cols-5 gap-1 p-1">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <div
                                    key={n}
                                    className="rounded-xs bg-white/20"
                                  />
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-3 gap-1">
                                <div className="col-span-2 h-7 rounded bg-white border border-slate-300" />
                                <div className="h-7 rounded bg-white border border-slate-200" />
                              </div>
                              <div className="grid grid-cols-3 gap-1">
                                {[1, 2, 3].map((n) => (
                                  <div
                                    key={n}
                                    className="h-5 rounded bg-white border border-slate-200"
                                  />
                                ))}
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                <div className="h-5 rounded bg-white border border-slate-300" />
                                <div className="h-5 rounded bg-white border border-slate-200" />
                              </div>
                            </div>
                          )}
                        </div>

                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {tpl.title}
                          </h4>
                          <p className="text-xs text-slate-600 leading-relaxed mt-1">
                            {tpl.description}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-slate-200/80">
                        <ul className="space-y-1 text-[11px] text-slate-600">
                          {tpl.highlights.map((h) => (
                            <li key={h} className="flex items-start gap-1.5">
                              <span className="text-blue-600 font-bold">•</span>
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewTemplateModal(tpl.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:border-blue-500 hover:text-blue-700 rounded-lg transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                            <span>Preview Demo</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFormData((prev: any) => ({
                                ...prev,
                                homeTemplate: tpl.id,
                              }));
                            }}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                              selected
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            {selected ? "Selected" : "Select Template"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Project page design */}
              <div className="mt-8 border-t border-slate-200 pt-6">
                <h3 className="text-sm font-bold text-slate-900">Project Page Design</h3>
                <p className="text-xs text-slate-500">
                  Default design for every project detail page on your website. You can still give a
                  single project its own design from <b>Projects → Edit → Website page design</b>.
                </p>
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {PROJECT_TEMPLATES.filter((tpl) => tpl.id !== "pdf").map((tpl) => {
                    const selected = (formData.projectTemplate || "classic") === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        onClick={() =>
                          setFormData((prev: any) => ({ ...prev, projectTemplate: tpl.id }))
                        }
                        className={`cursor-pointer rounded-xl border-2 p-3 transition ${
                          selected
                            ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <ProjectTemplateThumb id={tpl.id} className="h-28" />
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-900">{tpl.name}</h4>
                          {selected && (
                            <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                          {tpl.tagline}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500">{tpl.description}</p>
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await openProjectDesignPreview(tpl.id);
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:border-blue-500 hover:text-blue-700 rounded-lg transition cursor-pointer"
                        >
                          <Eye className="size-3.5" />
                          <span>Live preview</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>

        {/* Divider: drag to resize; « » fold one side away */}
        <div
          className={`relative z-10 flex w-3 shrink-0 cursor-col-resize items-center justify-center bg-slate-100 hover:bg-slate-200 ${dragging ? "bg-blue-100" : ""}`}
          onPointerDown={(e) => {
            if (collapsed !== "none" || (e.target as HTMLElement).closest("button")) return;
            e.preventDefault();
            setDragging(true);
          }}
          title={collapsed === "none" ? "Drag to resize" : undefined}
        >
          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col gap-2">
            <button
              type="button"
              disabled={collapsed === "editor"}
              onClick={() => setCollapsed((c) => (c === "preview" ? "none" : "editor"))}
              className="grid size-7 place-items-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
              title={collapsed === "preview" ? "Show the preview" : "Bigger preview (hide the editor)"}
            >
              <ChevronsLeft className="size-4" />
            </button>
            <button
              type="button"
              disabled={collapsed === "preview"}
              onClick={() => setCollapsed((c) => (c === "editor" ? "none" : "preview"))}
              className="grid size-7 place-items-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
              title={collapsed === "editor" ? "Show the editor" : "Bigger editor (hide the preview)"}
            >
              <ChevronsRight className="size-4" />
            </button>
          </div>
        </div>

        <div className={`${collapsed === "preview" ? "hidden" : "flex"} min-h-0 min-w-0 flex-1 flex-col`}>
          <LiveSitePreview
            adminId={adminId}
            agencySlug={agencySlug}
            reloadToken={previewReload}
            goTo={previewGoTo}
            saving={draftBusy === "save"}
            customPages={(Array.isArray(formData.siteContent?.pages) ? formData.siteContent.pages : [])
              .filter((p: any) => p?.name && p?.enabled !== false)
              .map((p: any) => ({ name: p.name, path: sitePagePath(slugify(p.slug) || slugify(p.name)) }))}
          />
        </div>
        {/* Keeps the pointer away from the preview frame while dragging */}
        {dragging && <div className="absolute inset-0 z-20 cursor-col-resize" />}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <span
                className={`size-2 rounded-full ${
                  draftBusy === "save" ? "bg-blue-500 animate-pulse" : unsaved ? "bg-amber-500" : hasDraft ? "bg-blue-500" : "bg-emerald-500"
                }`}
              />
              {draftBusy === "save"
                ? "Saving draft…"
                : unsaved
                  ? "Unsaved changes: press Apply to preview"
                  : hasDraft
                    ? "Draft saved, not live yet"
                    : "Everything is live"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setHistoryOpen(true);
                void loadHistory();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              title="Earlier live versions of your website"
            >
              <History className="size-4" />
              History{historyInfo ? ` (${historyInfo.history?.length ?? 0}/${historyInfo.max ?? 5})` : ""}
            </button>
            {(hasDraft || unsaved) && (
              <button
                type="button"
                onClick={() => void discardDraft()}
                disabled={!!draftBusy}
                className="px-3 py-2 text-xs font-semibold text-rose-600 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 transition disabled:opacity-50 cursor-pointer"
              >
                {draftBusy === "discard" ? "Discarding…" : "Discard draft"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void closeCustomizer()}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg shadow-2xs hover:bg-slate-100 transition cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!!draftBusy}
              title={unsaved ? "Save your changes as a draft (not live) and show them in the preview" : "Your changes are already saved in the draft"}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg border transition disabled:opacity-50 cursor-pointer ${
                unsaved
                  ? "text-white bg-blue-600 border-blue-600 hover:bg-blue-700"
                  : "text-blue-700 bg-blue-50 border-blue-200 hover:bg-blue-100"
              }`}
            >
              {draftBusy === "save" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : unsaved ? (
                <Save className="size-4" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              <span>{draftBusy === "save" ? "Saving…" : unsaved || !hasDraft ? "Apply to preview" : "Draft saved"}</span>
            </button>
            <button
              type="button"
              onClick={() => void goLive()}
              disabled={!!draftBusy || (!hasDraft && !unsaved)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              {draftBusy === "publish" ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              <span>Go live</span>
            </button>
          </div>
        </div>
      </div>

      {askDraftChoice && hasDraft && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="draft-choice-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <History className="size-4 text-blue-600" />
              <h3 id="draft-choice-title" className="text-sm font-bold text-slate-900">
                You have a draft that is not live yet
              </h3>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-600">
                Last saved{" "}
                <strong className="text-slate-800">
                  {draftSavedAt
                    ? new Date(draftSavedAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "earlier"}
                </strong>
                . Only one draft is kept, so choose how you want to continue:
              </p>
              <button
                type="button"
                disabled={!!draftBusy}
                onClick={() => setAskDraftChoice(false)}
                className="w-full text-left p-3.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 transition cursor-pointer disabled:opacity-50"
              >
                <span className="flex items-center gap-1.5 text-xs font-bold text-blue-700">
                  <FileText className="size-3.5" /> Continue editing the last draft
                </span>
                <span className="mt-0.5 block text-[11px] text-blue-700/80">
                  Pick up where you left off. Your earlier changes stay and new ones are added to the same draft.
                </span>
              </button>
              <button
                type="button"
                disabled={!!draftBusy}
                onClick={() => void startFreshFromLive()}
                className="w-full text-left p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
              >
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  {draftBusy === "discard" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="size-3.5" />
                  )}
                  Start a new draft from the live website
                </span>
                <span className="mt-0.5 block text-[11px] text-slate-500">
                  The old draft is removed and the editor starts from what visitors see now. The live website does not
                  change.
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <SiteHistoryPanel
          info={historyInfo}
          busyId={historyBusyId}
          onClose={() => setHistoryOpen(false)}
          onRestore={(id) => void restoreVersion(id)}
          onOpenDraft={(id) => void openVersionAsDraft(id)}
          onDelete={(id) => void deleteVersion(id)}
          draft={{ exists: hasDraft, savedAt: draftSavedAt, unsaved }}
          onRename={(id) => void renameVersion(id)}
          onEditLive={() => void editLive()}
          onGoLive={() => {
            setHistoryOpen(false);
            void goLive();
          }}
          onDiscard={() => {
            setHistoryOpen(false);
            void discardDraft();
          }}
        />
      )}
      {fullChooser && historyInfo && (
        <HistoryFullChooser
          info={historyInfo}
          busy={draftBusy === "publish"}
          onCancel={() => setFullChooser(null)}
          onConfirm={(removeIds) => void publish(fullChooser.keepCopy, removeIds)}
        />
      )}

      {projectPreview && (
      <ProjectDesignPreviewModal
        key={`${projectPreview.url}-${projectPreview.template}`}
        open
        onClose={() => setProjectPreview(null)}
        projectUrl={projectPreview.url}
        projectName={projectPreview.name}
        initialTemplate={projectPreview.template}
        selected={formData.projectTemplate || "classic"}
        onSelect={(id) =>
          setFormData((prev: any) => ({ ...prev, projectTemplate: id === "inherit" ? "classic" : id }))
        }
      />
      )}

      {/* Live Template Preview Demo Modal */}
      {previewTemplateModal && (
        <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <Eye className="size-4 text-blue-600" />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Live Preview Demo &mdash;{" "}
                    {previewTemplateModal === "template2"
                      ? "Template Design 2 (Signature Showcase)"
                      : previewTemplateModal === "template1"
                        ? "Template Design 1 (Modern Showcase)"
                        : "Default Template (Classic Editorial)"}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Interactive live preview using your agency&apos;s real listings, projects, and branding.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/portal-properties?${
                    agencySlug
                      ? `agency=${encodeURIComponent(agencySlug)}&`
                      : adminId
                        ? `adminId=${encodeURIComponent(adminId)}&`
                        : ""
                  }previewTemplate=${previewTemplateModal}&preview3d=${formData.enable3dEffects !== false ? "1" : "0"}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition"
                >
                  <span>Open in New Tab</span>
                  <ExternalLink className="size-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setFormData((prev: any) => ({
                      ...prev,
                      homeTemplate: previewTemplateModal,
                    }));
                    setPreviewTemplateModal(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition cursor-pointer"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>Use This Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTemplateModal(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 bg-slate-100">
              <iframe
                src={`/portal-properties?${
                  agencySlug
                    ? `agency=${encodeURIComponent(agencySlug)}&`
                    : adminId
                      ? `adminId=${encodeURIComponent(adminId)}&`
                      : ""
                }previewTemplate=${previewTemplateModal}&preview3d=${formData.enable3dEffects !== false ? "1" : "0"}`}
                title="Template Preview Demo"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

