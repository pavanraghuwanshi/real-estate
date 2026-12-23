/**
 * Agency website blog posts (see models/BlogPost and lib/blog).
 *
 *  - Customizer (Website Management → Blog): list / create / update / delete.
 *  - Website: /portal-blog lists published posts, /portal-blog/<slug> shows one.
 *    The customizer's preview frame (settings.draftPreview) also shows
 *    unpublished posts so they can be checked before publishing.
 */
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { BlogPost } from "@/models/BlogPost";
import {
  BLOG_LIMITS,
  blogExcerpt,
  blogReadMinutes,
  cleanBlogInput,
  type BlogPostData,
  type BlogPostSummary,
} from "@/lib/blog";

export class BlogInputError extends Error {
  status = 400;
}

const oid = (id: string) => new mongoose.Types.ObjectId(id);
const iso = (d: any) => (d ? new Date(d).toISOString() : null);

function toData(doc: any): BlogPostData {
  return {
    id: String(doc._id),
    slug: doc.slug || "",
    title: doc.title || "",
    category: doc.category || "",
    excerpt: doc.excerpt || "",
    coverImageUrl: doc.coverImageUrl || "",
    content: doc.content || "",
    authorName: doc.authorName || "",
    published: doc.published === true,
    featured: doc.featured === true,
    publishedAt: iso(doc.publishedAt),
    seoTitle: doc.seoTitle || "",
    seoDescription: doc.seoDescription || "",
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}

function toSummary(doc: any): BlogPostSummary {
  const { content, seoTitle: _t, seoDescription: _d, ...rest } = toData(doc);
  void _t;
  void _d;
  return { ...rest, excerpt: blogExcerpt({ excerpt: rest.excerpt, content }), readMinutes: blogReadMinutes(content) };
}

/** Newest first: by the shown date, then by creation. */
const NEWEST = { publishedAt: -1, createdAt: -1 } as const;

/* ------------------------------------------------------------------ */
/* Customizer                                                          */
/* ------------------------------------------------------------------ */

export async function listBlogPostsForAdmin(adminId: string): Promise<BlogPostData[]> {
  await connectToDatabase();
  const docs = await BlogPost.find({ adminId: oid(adminId) }).sort(NEWEST).lean();
  return docs.map(toData);
}

/** A slug free for this agency (adds -2, -3… when taken by another post). */
async function freeSlug(adminId: string, slug: string, exceptId?: string): Promise<string> {
  const base = slug || "post";
  for (let n = 1; n < 200; n++) {
    const candidate = n === 1 ? base : `${base.slice(0, 56)}-${n}`;
    const taken = await BlogPost.exists({
      adminId: oid(adminId),
      slug: candidate,
      ...(exceptId ? { _id: { $ne: oid(exceptId) } } : {}),
    });
    if (!taken) return candidate;
  }
  return `${base.slice(0, 50)}-${Date.now().toString(36)}`;
}

function validate(input: ReturnType<typeof cleanBlogInput>) {
  if (!input.title) throw new BlogInputError("Please write a title for the post.");
}

export async function createBlogPost(adminId: string, raw: any): Promise<BlogPostData> {
  await connectToDatabase();
  const input = cleanBlogInput(raw);
  validate(input);
  const count = await BlogPost.countDocuments({ adminId: oid(adminId) });
  if (count >= BLOG_LIMITS.postsPerAgency) {
    throw new BlogInputError(`You can keep up to ${BLOG_LIMITS.postsPerAgency} posts. Delete old ones first.`);
  }
  const doc = await BlogPost.create({
    ...input,
    adminId: oid(adminId),
    slug: await freeSlug(adminId, input.slug),
    publishedAt: input.publishedAt || (input.published ? new Date() : null),
  });
  return toData(doc.toObject());
}

export async function updateBlogPost(adminId: string, id: string, raw: any): Promise<BlogPostData | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectToDatabase();
  const existing: any = await BlogPost.findOne({ _id: oid(id), adminId: oid(adminId) }).lean();
  if (!existing) return null;
  const input = cleanBlogInput(raw);
  validate(input);
  const doc = await BlogPost.findOneAndUpdate(
    { _id: oid(id), adminId: oid(adminId) },
    {
      $set: {
        ...input,
        slug: await freeSlug(adminId, input.slug, id),
        // first time published without a date: today
        publishedAt: input.publishedAt || existing.publishedAt || (input.published ? new Date() : null),
      },
    },
    { new: true },
  ).lean();
  return doc ? toData(doc) : null;
}

export async function deleteBlogPost(adminId: string, id: string): Promise<boolean> {
  if (!mongoose.isValidObjectId(id)) return false;
  await connectToDatabase();
  const res = await BlogPost.deleteOne({ _id: oid(id), adminId: oid(adminId) });
  return res.deletedCount > 0;
}

/* ------------------------------------------------------------------ */
/* Website                                                             */
/* ------------------------------------------------------------------ */

const visibleFilter = (adminId: string, includeUnpublished: boolean) => ({
  adminId: oid(adminId),
  ...(includeUnpublished ? {} : { published: true }),
});

/** Posts for the blog page (cards only, no article text sent to the browser). */
export async function listPublicBlogPosts(
  adminId: string | undefined,
  opts: { includeUnpublished?: boolean } = {},
): Promise<BlogPostSummary[]> {
  if (!adminId || !mongoose.isValidObjectId(adminId)) return [];
  try {
    await connectToDatabase();
    const docs = await BlogPost.find(visibleFilter(adminId, Boolean(opts.includeUnpublished)))
      .sort(NEWEST)
      .limit(BLOG_LIMITS.postsPerAgency)
      .lean();
    return docs.map(toSummary);
  } catch (err) {
    console.error("listPublicBlogPosts failed:", err);
    return [];
  }
}

/** One post by its web address, plus up to 3 other recent posts. */
export async function getPublicBlogPost(
  adminId: string | undefined,
  slug: string,
  opts: { includeUnpublished?: boolean } = {},
): Promise<{ post: BlogPostData; related: BlogPostSummary[] } | null> {
  if (!adminId || !mongoose.isValidObjectId(adminId) || !slug) return null;
  try {
    await connectToDatabase();
    const filter = visibleFilter(adminId, Boolean(opts.includeUnpublished));
    const doc: any = await BlogPost.findOne({ ...filter, slug: String(slug).toLowerCase() }).lean();
    if (!doc) return null;
    const others = await BlogPost.find({ ...filter, _id: { $ne: doc._id } })
      .sort(NEWEST)
      .limit(12)
      .lean();
    // same category first, then the newest
    const related = [...others]
      .sort((a: any, b: any) => Number(b.category === doc.category) - Number(a.category === doc.category))
      .slice(0, 3)
      .map(toSummary);
    return { post: toData(doc), related };
  } catch (err) {
    console.error("getPublicBlogPost failed:", err);
    return null;
  }
}
