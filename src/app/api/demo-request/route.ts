import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  clientSignalFromHeaders,
  getDefaultRateLimitStore,
} from "@/lib/security/rate-limit";

/**
 * POST /api/demo-request — PUBLIC lead capture for "Request a demonstration".
 * No auth. Validated, lightly rate-limited by client signal, and persisted to
 * `demo_requests`. Never exposes anything back beyond a success acknowledgement.
 */
const schema = z
  .object({
    name: z.string().min(1).max(200),
    firm: z.string().max(200).optional(),
    email: z.string().email().max(320),
    phone: z.string().max(50).optional(),
    message: z.string().max(2000).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  try {
    // Basic abuse protection (fails open on limiter outage).
    const key = `rl:demo:${clientSignalFromHeaders(req.headers) ?? "anon"}`;
    const rl = await checkRateLimit(getDefaultRateLimitStore(), key, { limit: 5, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests, please try again shortly." }, { status: 429 });
    }

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Please check the form and try again." }, { status: 400 });
    }

    await prisma.demoRequest.create({
      data: {
        name: parsed.data.name,
        firm: parsed.data.firm ?? null,
        email: parsed.data.email,
        phone: parsed.data.phone ?? null,
        message: parsed.data.message ?? null,
        source: "website",
      },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to submit right now. Please email us instead." }, { status: 500 });
  }
}
