import { NextRequest, NextResponse } from "next/server";
import { createBlogPost, listBlogPostsForAdmin } from "@/services/blogService";
import { blogFail, blogGuard } from "./guard";

export const dynamic = "force-dynamic";

/**
 * Website blog posts of an agency (Website Management → Blog).
 *  GET  ?adminId=… → all posts (published and not)
 *  POST ?adminId=… → create a post
 * Posts save straight away; a post shows on the website only while published.
 */
export async function GET(request: NextRequest) {
  try {
    const g = await blogGuard(request, "view");
    if (g.error) return g.error;
    return NextResponse.json({ success: true, data: await listBlogPostsForAdmin(g.adminId) });
  } catch (error) {
    return blogFail(error, "GET");
  }
}

export async function POST(request: NextRequest) {
  try {
    const g = await blogGuard(request, "edit");
    if (g.error) return g.error;
    const body = await request.json().catch(() => ({}));
    const post = await createBlogPost(g.adminId, body);
    return NextResponse.json({ success: true, data: post, message: "Post saved" });
  } catch (error) {
    return blogFail(error, "POST");
  }
}
