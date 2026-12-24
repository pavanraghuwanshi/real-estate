import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { AdminSocialSettings } from "@/models/AdminSocialSettings";
import { isValidWhatsAppSignature } from "@/services/whatsappService";
import {
  processWhatsAppWebhook,
  WhatsAppWebhookOptions,
} from "@/services/whatsappWebhookService";
import { WebsiteSetting } from "@/models/WebsiteSetting";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ adminId: string }> };

// Meta's webhook verification handshake: GET /api/whatsapp/webhook/[adminId]
export async function GET(req: NextRequest, context: Ctx) {
  const { adminId } = await context.params;
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge") || "";

  if (mode !== "subscribe" || !token || !mongoose.Types.ObjectId.isValid(adminId)) {
    return NextResponse.json({ error: "Verification failed" }, { status: 403 });
  }

  await connectToDatabase();
  const settings: any = await AdminSocialSettings.findOne({ adminId })
    .select("whatsapp.webhookVerifyToken")
    .lean();
  const expected = settings?.whatsapp?.webhookVerifyToken;

  if (expected && token === expected) {
    await AdminSocialSettings.updateOne(
      { adminId },
      { $set: { "whatsapp.webhookVerifiedAt": new Date() } },
    );
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  return NextResponse.json({ error: "Verification token mismatch" }, { status: 403 });
}

// Inbound events (messages, delivery statuses): POST /api/whatsapp/webhook/[adminId]
export async function POST(req: NextRequest, context: Ctx) {
  const { adminId } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(adminId)) {
    return NextResponse.json({ error: "Unknown account" }, { status: 404 });
  }

  const rawBody = await req.text();

  await connectToDatabase();
  const settings: any = await AdminSocialSettings.findOne({ adminId })
    .select(
      "+whatsapp.appSecret +whatsapp.accessToken whatsapp.isActive whatsapp.phoneNumberId " +
        "whatsapp.autoReplyEnabled whatsapp.autoReplyBusinessName whatsapp.verifiedName",
    )
    .lean();
  const wa = settings?.whatsapp || {};

  // Events create leads, so they must be signed by Meta with the app secret.
  if (!wa.appSecret) {
    return NextResponse.json(
      { error: "App secret not configured for this WhatsApp integration" },
      { status: 403 },
    );
  }
  if (!isValidWhatsAppSignature(rawBody, req.headers.get("x-hub-signature-256"), wa.appSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Disconnected: acknowledge so Meta stops retrying, but store nothing.
  if (!wa.isActive || !wa.phoneNumberId) {
    return new NextResponse("EVENT_RECEIVED", { status: 200 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const options: WhatsAppWebhookOptions = {};
  // Auto-reply is on unless the Admin switched it off.
  if (wa.autoReplyEnabled !== false && wa.accessToken) {
    options.autoReply = {
      accessToken: wa.accessToken,
      businessName: await resolveBusinessName(adminId, wa),
    };
  }

  try {
    await processWhatsAppWebhook(adminId, wa.phoneNumberId, body, options);
  } catch (err) {
    // Non-200 makes Meta retry; processing is idempotent, so retries are safe.
    console.error("[WhatsApp webhook] processing failed:", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return new NextResponse("EVENT_RECEIVED", { status: 200 });
}

/** Name used in auto-replies: the Admin's override, else the website's company name. */
async function resolveBusinessName(adminId: string, wa: any): Promise<string> {
  if (wa.autoReplyBusinessName?.trim()) return wa.autoReplyBusinessName.trim();
  const site: any = await WebsiteSetting.findOne({ adminId })
    .select("branding.companyName")
    .lean()
    .catch(() => null);
  return site?.branding?.companyName?.trim() || wa.verifiedName?.trim() || "our team";
}
