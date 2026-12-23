"use client";

/**
 * Website Management → Blog: write and manage the agency website's blog posts
 * (see services/blogService). Posts save straight away (not part of the
 * website draft); a post shows on the website only while it is published.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bold,
  Eye,
  EyeOff,
  Heading2,
  Heading3,
  ImageIcon,
  ImagePlus,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Newspaper,
  Pencil,
  Plus,
  Quote,
  Save,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { slugify } from "@/lib/siteContent";
import { BLOG_LIMITS, formatBlogDate, type BlogPostData } from "@/lib/blog";
import { BLOG_PAGE_DEFAULTS, BLOG_PAGE_LIMITS, normalizeBlogPage, type BlogPageSettings } from "@/lib/blogPage";
import { confirmPopup as confirm } from "@/components/website-management/SignatureContentEditor";

const inputCls =
  "w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500";
const labelCls = "block text-[11px] font-semibold text-slate-700 mb-1";

type Draft = {
  id?: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  coverImageUrl: string;
  content: string;
  authorName: string;
  published: boolean;
  featured: boolean;
  /** yyyy-mm-dd for the date box */
  date: string;
  seoTitle: string;
  seoDescription: string;
};

const toDateBox = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

function draftFrom(post?: BlogPostData): Draft {
  return {
    id: post?.id,
    title: post?.title || "",
    slug: post?.slug || "",
    category: post?.category || "",
    excerpt: post?.excerpt || "",
    coverImageUrl: post?.coverImageUrl || "",
    content: post?.content || "",
    authorName: post?.authorName || "",
    published: post?.published ?? false,
    featured: post?.featured ?? false,
    date: toDateBox(post?.publishedAt ?? null),
    seoTitle: post?.seoTitle || "",
    seoDescription: post?.seoDescription || "",
  };
}

async function uploadImage(file: File): Promise<string> {
  const data = new FormData();
  data.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: data });
  const json = await res.json();
  const url = json?.data?.fileUrl || json?.fileUrl;
  if (!res.ok || !json?.success || !url) throw new Error(json?.error || "Upload failed");
  return url;
}

export function BlogManager({
  adminId,
  onPreview,
  navOn,
  onToggleNav,
  menuMode,
  page,
  onPageChange,
}: {
  adminId: string;
  /** Opens a website page in the customizer's preview. */
  onPreview: (path: string) => void;
  /** Whether "Blog" is switched on in the website menu (part of the website draft). */
  navOn: boolean;
  onToggleNav: (on: boolean) => void;
  /** "own": the agency uses "My own menu", where the switch adds / removes a Blog item. */
  menuMode: "standard" | "own";
  /** Blog page heading settings (settings.blogPage, part of the website draft). */
  page: unknown;
  onPageChange: (next: BlogPageSettings) => void;
}) {
  const heading = normalizeBlogPage(page);
  // keep what is being typed (normalizing would trim spaces while typing)
  const pageRaw = (page && typeof page === "object" ? page : {}) as Record<string, any>;
  const setHeading = (patch: Partial<BlogPageSettings>) => onPageChange({ ...heading, ...pageRaw, ...patch });
  const [uploadingHero, setUploadingHero] = useState(false);
  const api = (id?: string) =>
    `/api/website-management/blog${id ? `/${encodeURIComponent(id)}` : ""}?adminId=${encodeURIComponent(adminId)}`;

  const [posts, setPosts] = useState<BlogPostData[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [original, setOriginal] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [uploading, setUploading] = useState<"" | "cover" | "inline">("");
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const load = async () => {
    try {
      const res = await fetch(api(), { cache: "no-store", credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Could not load the posts");
      setLoadError("");
      setPosts(json.data);
    } catch (err: any) {
      setLoadError(err?.message || "Could not load the posts");
      setPosts([]);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminId]);

  const categories = useMemo(
    () => [...new Set((posts || []).map((p) => p.category.trim()).filter(Boolean))],
    [posts],
  );

  const changed = editing ? JSON.stringify(editing) !== original : false;

  const open = (post?: BlogPostData) => {
    const d = draftFrom(post);
    setEditing(d);
    setOriginal(JSON.stringify(d));
    setSlugTouched(Boolean(post));
  };

  const back = async () => {
    if (
      changed &&
      !(await confirm({
        title: "Leave without saving?",
        text: "Your changes to this post are not saved yet.",
        confirmText: "Leave",
        danger: true,
      }))
    )
      return;
    setEditing(null);
  };

  const set = (patch: Partial<Draft>) => setEditing((d) => (d ? { ...d, ...patch } : d));

  const save = async (publish?: boolean) => {
    if (!editing) return;
    if (!editing.title.trim()) {
      toast.error("Please write a title for the post.");
      return;
    }
    const body = {
      ...editing,
      published: publish ?? editing.published,
      publishedAt: editing.date ? new Date(`${editing.date}T09:00:00`).toISOString() : null,
    };
    setSaving(true);
    try {
      const res = await fetch(api(editing.id), {
        method: editing.id ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || "Could not save the post");
      const saved: BlogPostData = json.data;
      setPosts((list) => {
        const rest = (list || []).filter((p) => p.id !== saved.id);
        return [saved, ...rest].sort(
          (a, b) => +new Date(b.publishedAt || b.createdAt || 0) - +new Date(a.publishedAt || a.createdAt || 0),
        );
      });
      const d = draftFrom(saved);
      setEditing(d);
      setOriginal(JSON.stringify(d));
      setSlugTouched(true);
      toast.success(saved.published ? "Post saved and published" : "Post saved (not published)");
      onPreview(`/portal-blog/${saved.slug}`);
    } catch (err: any) {
      toast.error(err?.message || "Could not save the post");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (post: BlogPostData) => {
    if (
      !(await confirm({
        title: "Delete this post?",
        text: `"${post.title}" will be removed from the website. This cannot be undone.`,
        confirmText: "Yes, delete",
        danger: true,
      }))
    )
      return;
    setBusyId(post.id);
    try {
      const res = await fetch(api(post.id), { method: "DELETE", credentials: "include" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || "Could not delete the post");
      setPosts((list) => (list || []).filter((p) => p.id !== post.id));
      if (editing?.id === post.id) setEditing(null);
      toast.success("Post deleted");
    } catch (err: any) {
      toast.error(err?.message || "Could not delete the post");
    } finally {
      setBusyId("");
    }
  };

  /** Quick publish / unpublish from the list. */
  const togglePublished = async (post: BlogPostData) => {
    setBusyId(post.id);
    try {
      const res = await fetch(api(post.id), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...post, published: !post.published }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || "Could not change the post");
      setPosts((list) => (list || []).map((p) => (p.id === post.id ? json.data : p)));
      toast.success(json.data.published ? "Published on the website" : "Hidden from the website");
    } catch (err: any) {
      toast.error(err?.message || "Could not change the post");
    } finally {
      setBusyId("");
    }
  };

  /* ---------- article toolbar ---------- */
  const insert = (before: string, after = "", placeholder = "") => {
    const el = contentRef.current;
    if (!el || !editing) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    set({ content: next.slice(0, BLOG_LIMITS.content) });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  };
  /** Puts a mark at the start of each selected line (headings, lists, quotes). */
  const prefixLines = (mark: (i: number) => string, placeholder: string) => {
    const el = contentRef.current;
    if (!el || !editing) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    const block = value.slice(lineStart, e) || placeholder;
    const marked = block
      .split("\n")
      .map((l, i) => `${mark(i)}${l.replace(/^(#{1,3}\s+|[-•*]\s+|\d+[.)]\s+|>\s?)/, "")}`)
      .join("\n");
    const lead = lineStart > 0 && value[lineStart - 1] !== "\n" ? "\n" : "";
    set({ content: (value.slice(0, lineStart) + lead + marked + value.slice(e)).slice(0, BLOG_LIMITS.content) });
    requestAnimationFrame(() => el.focus());
  };
  const insertImage = async (file?: File) => {
    if (!file) return;
    setUploading("inline");
    try {
      const url = await uploadImage(file);
      insert(`\n\n![`, `](${url})\n\n`, "Picture caption");
      toast.success("Picture added to the article");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload the picture");
    } finally {
      setUploading("");
    }
  };

  const toolBtn =
    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 hover:text-slate-900 cursor-pointer";

  /* ---------- list ---------- */
  if (!editing) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Blog</h3>
            <p className="text-[11px] text-slate-500 max-w-xl">
              Write articles for your website. The Blog page shows them as cards; a click opens the full article.
              Posts save straight away and appear on the website only when published.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onPreview("/portal-blog")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
            >
              <Eye className="size-3.5" /> Show Blog page
            </button>
            <button
              type="button"
              onClick={() => open()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              <Plus className="size-3.5" /> New post
            </button>
          </div>
        </div>

        <label
          className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer ${
            navOn ? "border-emerald-200 bg-emerald-50/60" : "border-slate-200 bg-slate-50"
          }`}
        >
          <input
            type="checkbox"
            checked={navOn}
            onChange={(e) => onToggleNav(e.target.checked)}
            className="mt-0.5 size-4 rounded border-slate-300 text-blue-600 cursor-pointer"
          />
          <span>
            <span className="block text-xs font-bold text-slate-900">Show &ldquo;Blog&rdquo; in the website menu</span>
            <span className="block text-[11px] text-slate-500">
              {menuMode === "own"
                ? "You use “My own menu”: this adds a Blog item at the end of it (or removes every Blog link). In Navbar Control you can rename it, move it or put it inside a dropdown."
                : "Same switch as Navbar Control → Blog."}{" "}
              The menu changes on the website when you press Go live.
            </span>
          </span>
        </label>

        <details className="group rounded-xl border border-slate-200 bg-white" open>
          <summary className="flex cursor-pointer select-none items-center justify-between gap-2 px-4 py-3">
            <span>
              <span className="block text-xs font-bold text-slate-900">Blog page heading</span>
              <span className="block text-[11px] text-slate-500">
                Text and picture at the top of the Blog page. Saved with the website draft (Go live).
              </span>
            </span>
            <span className="text-[11px] font-semibold text-blue-700 group-open:hidden">Edit</span>
          </summary>
          <div className="space-y-3 border-t border-slate-100 px-4 py-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(
                [
                  ["eyebrow", "Small label above the heading", BLOG_PAGE_LIMITS.eyebrow],
                  ["title", "Heading", BLOG_PAGE_LIMITS.title],
                  ["titleAccent", "Highlighted end of the heading (accent colour)", BLOG_PAGE_LIMITS.titleAccent],
                ] as const
              ).map(([key, label, max]) => (
                <div key={key}>
                  <label className={labelCls}>{label}</label>
                  <input
                    type="text"
                    maxLength={max}
                    value={pageRaw[key] ?? ""}
                    placeholder={`Empty — default: ${BLOG_PAGE_DEFAULTS[key]}`}
                    onChange={(e) => setHeading({ [key]: e.target.value })}
                    className={inputCls}
                  />
                </div>
              ))}
              <div className="md:col-span-2">
                <label className={labelCls}>Text under the heading</label>
                <textarea
                  rows={2}
                  maxLength={BLOG_PAGE_LIMITS.subtitle}
                  value={pageRaw.subtitle ?? ""}
                  placeholder={`Empty — default: ${BLOG_PAGE_DEFAULTS.subtitle}`}
                  onChange={(e) => setHeading({ subtitle: e.target.value })}
                  className={`${inputCls} resize-y`}
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  Empty boxes use the default shown · write - to hide a line (the heading always shows).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Picture (optional)</label>
                <div className="flex items-center gap-2">
                  {heading.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={heading.imageUrl} alt="" className="h-12 w-20 shrink-0 rounded-lg border border-slate-200 object-cover" />
                  ) : (
                    <span className="grid h-12 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-slate-300 text-slate-300">
                      <ImageIcon className="size-4" />
                    </span>
                  )}
                  <input
                    type="url"
                    value={pageRaw.imageUrl ?? ""}
                    onChange={(e) => setHeading({ imageUrl: e.target.value })}
                    placeholder="Upload or paste image URL"
                    className={inputCls}
                  />
                  <label className="inline-flex shrink-0 items-center gap-1 px-2.5 py-2 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                    {uploadingHero ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                    Upload
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        setUploadingHero(true);
                        try {
                          setHeading({ imageUrl: await uploadImage(file) });
                          toast.success("Picture uploaded");
                        } catch (err: any) {
                          toast.error(err?.message || "Failed to upload the picture");
                        } finally {
                          setUploadingHero(false);
                        }
                      }}
                    />
                  </label>
                  {heading.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setHeading({ imageUrl: "" })}
                      title="Remove picture"
                      className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className={labelCls}>Picture style</label>
                <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                  {(
                    [
                      ["side", "Next to the text"],
                      ["background", "Behind the text"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={!heading.imageUrl}
                      onClick={() => setHeading({ imageMode: mode })}
                      className={`px-3 py-1.5 text-[11px] font-semibold rounded-md transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                        heading.imageMode === mode ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  {heading.imageMode === "side"
                    ? "Shown on the right, in place of the Featured article box."
                    : "Covers the heading area with a dark shade so the text stays readable."}
                </p>
              </div>
            </div>
          </div>
        </details>

        {loadError && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">{loadError}</div>
        )}

        {posts === null ? (
          <div className="flex items-center gap-2 p-6 text-xs text-slate-500">
            <Loader2 className="size-4 animate-spin" /> Loading posts…
          </div>
        ) : posts.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center">
            <Newspaper className="mx-auto size-8 text-slate-300" />
            <p className="mt-2 text-xs text-slate-500">No posts yet. Click &ldquo;New post&rdquo; to write the first one.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {posts.map((post) => (
              <div key={post.id} className="flex items-center gap-3 p-3">
                {post.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.coverImageUrl} alt="" className="h-12 w-20 shrink-0 rounded-lg border border-slate-200 object-cover" />
                ) : (
                  <span className="grid h-12 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-slate-300 text-slate-300">
                    <ImageIcon className="size-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {post.featured && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />}
                    <span className="truncate text-xs font-bold text-slate-900">{post.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {[post.category, formatBlogDate(post.publishedAt), `/portal-blog/${post.slug}`].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === post.id}
                  onClick={() => void togglePublished(post)}
                  title={post.published ? "Click to hide from the website" : "Click to publish on the website"}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border cursor-pointer disabled:opacity-50 ${
                    post.published
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {post.published ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
                  {post.published ? "Published" : "Not published"}
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onPreview(`/portal-blog/${post.slug}`)}
                    title="Show in preview"
                    className="p-1.5 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <Eye className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => open(post)}
                    title="Edit"
                    className="p-1.5 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === post.id}
                    onClick={() => void remove(post)}
                    title="Delete"
                    className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                  >
                    {busyId === post.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ---------- editor ---------- */
  const d = editing;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void back()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="size-4" /> All posts
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {changed && <span className="text-[11px] font-semibold text-amber-600">Not saved</span>}
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            Save
          </button>
          {!d.published ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Eye className="size-3.5" /> Save &amp; publish
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer disabled:opacity-50"
            >
              <EyeOff className="size-3.5" /> Unpublish
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div>
          <label className={labelCls}>Title *</label>
          <input
            type="text"
            maxLength={BLOG_LIMITS.title}
            value={d.title}
            placeholder="e.g. 7 things to check before buying a flat"
            onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
            className={`${inputCls} text-sm font-semibold`}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Web address</label>
            <div className="flex items-center rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-blue-500">
              <span className="pl-3 text-[11px] text-slate-400 whitespace-nowrap">/portal-blog/</span>
              <input
                type="text"
                value={d.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60) });
                }}
                onBlur={() => set({ slug: slugify(d.slug) || slugify(d.title) })}
                className="w-full rounded-lg px-1.5 py-2 text-xs outline-none"
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <input
              type="text"
              list="blog-categories"
              maxLength={BLOG_LIMITS.category}
              value={d.category}
              placeholder="e.g. Buying guide"
              onChange={(e) => set({ category: e.target.value })}
              className={inputCls}
            />
            <datalist id="blog-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelCls}>Author (optional)</label>
            <input
              type="text"
              maxLength={BLOG_LIMITS.author}
              value={d.authorName}
              onChange={(e) => set({ authorName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Date shown on the post</label>
            <input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} className={inputCls} />
            <p className="mt-1 text-[10px] text-slate-400">Empty: today&apos;s date is used when you publish.</p>
          </div>
        </div>

        <div>
          <label className={labelCls}>Cover picture</label>
          <div className="flex items-center gap-2">
            {d.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.coverImageUrl} alt="" className="h-14 w-24 shrink-0 rounded-lg border border-slate-200 object-cover" />
            ) : (
              <span className="grid h-14 w-24 shrink-0 place-items-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-300">
                <ImageIcon className="size-5" />
              </span>
            )}
            <input
              type="url"
              value={d.coverImageUrl}
              onChange={(e) => set({ coverImageUrl: e.target.value })}
              placeholder="Upload or paste image URL (wide picture, about 16:9)"
              className={inputCls}
            />
            <label className="inline-flex shrink-0 items-center gap-1 px-2.5 py-2 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
              {uploading === "cover" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              Upload
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setUploading("cover");
                  try {
                    set({ coverImageUrl: await uploadImage(file) });
                    toast.success("Cover uploaded");
                  } catch (err: any) {
                    toast.error(err?.message || "Failed to upload the cover");
                  } finally {
                    setUploading("");
                  }
                }}
              />
            </label>
          </div>
        </div>

        <div>
          <label className={labelCls}>Short summary (shown on the blog card)</label>
          <textarea
            rows={2}
            maxLength={BLOG_LIMITS.excerpt}
            value={d.excerpt}
            placeholder="Empty: the start of the article is used."
            onChange={(e) => set({ excerpt: e.target.value })}
            className={`${inputCls} resize-y`}
          />
        </div>

        <div>
          <label className={labelCls}>Article</label>
          <div className="rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-blue-500">
            <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-1.5 py-1 rounded-t-lg">
              <button type="button" className={toolBtn} onClick={() => prefixLines(() => "## ", "Heading")} title="Heading">
                <Heading2 className="size-3.5" />
              </button>
              <button type="button" className={toolBtn} onClick={() => prefixLines(() => "### ", "Smaller heading")} title="Smaller heading">
                <Heading3 className="size-3.5" />
              </button>
              <button type="button" className={toolBtn} onClick={() => insert("**", "**", "bold text")} title="Bold">
                <Bold className="size-3.5" />
              </button>
              <button type="button" className={toolBtn} onClick={() => prefixLines(() => "- ", "List item")} title="Bullet list">
                <List className="size-3.5" />
              </button>
              <button type="button" className={toolBtn} onClick={() => prefixLines((i) => `${i + 1}. `, "Step")} title="Numbered list">
                <ListOrdered className="size-3.5" />
              </button>
              <button type="button" className={toolBtn} onClick={() => prefixLines(() => "> ", "Important note")} title="Quote / highlight">
                <Quote className="size-3.5" />
              </button>
              <button type="button" className={toolBtn} onClick={() => insert("[", "](https://)", "link text")} title="Link">
                <Link2 className="size-3.5" />
              </button>
              <label className={toolBtn} title="Add a picture inside the article">
                {uploading === "inline" ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
                Picture
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void insertImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <textarea
              ref={contentRef}
              rows={18}
              maxLength={BLOG_LIMITS.content}
              value={d.content}
              onChange={(e) => set({ content: e.target.value })}
              placeholder={"Write the article here.\n\n## A heading\nA paragraph of text…\n\n- a bullet point\n- another one"}
              className="w-full resize-y rounded-b-lg px-3 py-2.5 text-xs leading-relaxed font-mono outline-none"
            />
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            Empty line = new paragraph · ## heading · - bullet list · 1. numbered list · &gt; highlighted quote ·
            **bold** · [text](link). Use the buttons above or type the marks yourself.
          </p>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={d.featured}
            onChange={(e) => set({ featured: e.target.checked })}
            className="mt-0.5 size-4 rounded border-slate-300 text-blue-600 cursor-pointer"
          />
          <span>
            <span className="block text-xs font-bold text-slate-900">Featured article</span>
            <span className="block text-[11px] text-slate-500">
              Shown in the box at the top of the Blog page (once there are 4 or more posts).
            </span>
          </span>
        </label>

        <details className="rounded-lg border border-slate-200 bg-white px-3 py-2">
          <summary className="cursor-pointer select-none text-[11px] font-bold text-slate-700">Search engines (optional)</summary>
          <div className="mt-2 grid grid-cols-1 gap-2">
            <div>
              <label className={labelCls}>Title in Google</label>
              <input
                type="text"
                maxLength={BLOG_LIMITS.seoTitle}
                value={d.seoTitle}
                placeholder="Empty: the post title"
                onChange={(e) => set({ seoTitle: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Description in Google</label>
              <textarea
                rows={2}
                maxLength={BLOG_LIMITS.seoDescription}
                value={d.seoDescription}
                placeholder="Empty: the summary"
                onChange={(e) => set({ seoDescription: e.target.value })}
                className={`${inputCls} resize-y`}
              />
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
