import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { Project } from "@/models/Project";
import { checkPublicRateLimit, getRequestIp } from "@/lib/publicTenant";
import { PROJECT_TRACK_EVENTS } from "@/lib/projectEnquiry";

export const dynamic = "force-dynamic";

/**
 * POST /api/public/projects/[id]/track  { event }
 * Counts a visitor action (page view, brochure download, WhatsApp click…) on
 * a published project. Only totals are stored, nothing about the visitor.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: id } = await context.params;
    const body = await request.json().catch(() => null);
    const event = body?.event;
    if (!mongoose.Types.ObjectId.isValid(id) || !PROJECT_TRACK_EVENTS.includes(event)) {
      return NextResponse.json({ success: false }, { status: 400 });
    }
    // over the limit: ignored quietly, the visitor's click still works
    if (checkPublicRateLimit(`track:${getRequestIp(request)}`, 60, 60_000)) {
      await connectToDatabase();
      await Project.updateOne(
        { _id: id, isPublishedOnWebsite: true },
        { $inc: { [`engagement.${event}`]: 1 } },
        { timestamps: false },
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/public/projects/[id]/track error:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
