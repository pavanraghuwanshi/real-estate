import { NextRequest, NextResponse } from "next/server";
import { deleteBlogPost, updateBlogPost } from "@/services/blogService";
import { blogFail, blogGuard } from "../guard";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** PUT ?adminId=… → update a post · DELETE ?adminId=… → delete it. */
export async function PUT(request: NextRequest, { params }: Ctx) {
  try {
    const g = await blogGuard(request, "edit");
    if (g.error) return g.error;
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const post = await updateBlogPost(g.adminId, id, body);
    if (!post) return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    return NextResponse.json({ success: true, data: post, message: "Post saved" });
  } catch (error) {
    return blogFail(error, "PUT");
  }
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  try {
    const g = await blogGuard(request, "edit");
    if (g.error) return g.error;
    const { id } = await params;
    const ok = await deleteBlogPost(g.adminId, id);
    if (!ok) return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    return NextResponse.json({ success: true, message: "Post deleted" });
  } catch (error) {
    return blogFail(error, "DELETE");
  }
}
