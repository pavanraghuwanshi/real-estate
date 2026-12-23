import mongoose, { Document, Model, Schema, Types } from "mongoose";

/**
 * Blog posts of an agency's public website (Website Management → Blog).
 * Kept in their own collection, not in WebsiteSetting, so long articles are
 * not loaded on every website page. A post shows on the website only while
 * `published` is true (the customizer's preview also shows unpublished ones).
 */
export interface IBlogPostDocument extends Document {
  _id: Types.ObjectId;
  /** Agency admin the post belongs to. */
  adminId: Types.ObjectId;
  /** Web address part: /portal-blog/<slug>. Unique per agency. */
  slug: string;
  title: string;
  category: string;
  /** Short summary shown on the blog card. */
  excerpt: string;
  coverImageUrl: string;
  /** Plain text with simple formatting (see lib/blog → blogContentBlocks). */
  content: string;
  authorName: string;
  published: boolean;
  /** Shown in the "Featured article" box at the top of the blog page. */
  featured: boolean;
  /** Date shown on the post; set when first published, editable. */
  publishedAt: Date | null;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  updatedAt: Date;
}

const BlogPostSchema = new Schema<IBlogPostDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    slug: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: "" },
    excerpt: { type: String, trim: true, default: "" },
    coverImageUrl: { type: String, trim: true, default: "" },
    content: { type: String, default: "" },
    authorName: { type: String, trim: true, default: "" },
    published: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
    seoTitle: { type: String, trim: true, default: "" },
    seoDescription: { type: String, trim: true, default: "" },
  },
  { timestamps: true },
);

BlogPostSchema.index({ adminId: 1, slug: 1 }, { unique: true });
BlogPostSchema.index({ adminId: 1, published: 1, publishedAt: -1 });

export const BlogPost: Model<IBlogPostDocument> =
  (mongoose.models.BlogPost as Model<IBlogPostDocument>) ||
  mongoose.model<IBlogPostDocument>("BlogPost", BlogPostSchema);
