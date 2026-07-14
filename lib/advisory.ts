import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "./prisma";
import { randomUUID } from "crypto";

const client = new Anthropic();
const MODEL = "claude-haiku-4-5-20251001";

export async function generateChurnInsight(subscriptionId: string) {
  const sub = await prisma.subscription.findUniqueOrThrow({
    where: { id: subscriptionId },
    include: {
      customer: { select: { email: true, country: true } },
      plan: { select: { name: true, unit_amount_minor: true, billing_interval: true, currency: true } },
      invoices: { select: { status: true, amount_minor: true, created_at: true }, orderBy: { created_at: "desc" }, take: 5 },
    },
  });

  const unpaidCount = sub.invoices.filter((i) => i.status !== "paid").length;
  const daysSinceStart = (Date.now() - sub.created_at.getTime()) / 86400000;

  const prompt = `You are an advisory billing analyst. Assess churn risk and suggest a dunning action.

Subscription data:
- Status: ${sub.status}
- Plan: ${sub.plan.name} (${sub.plan.currency.toUpperCase()} ${(sub.plan.unit_amount_minor / 100).toFixed(2)}/${sub.plan.billing_interval})
- Customer country: ${sub.customer.country}
- Days active: ${Math.round(daysSinceStart)}
- Unpaid invoices (last 5): ${unpaidCount}
- Latest invoice statuses: ${sub.invoices.map((i) => i.status).join(", ") || "none"}

Respond in JSON only:
{
  "confidence": <0.0–1.0 churn probability>,
  "reasoning": "<1–2 sentence explanation>",
  "suggestion": "<concrete dunning or retention action>"
}`;

  const msg = await client.messages.create({
    model: MODEL,
    max_tokens: 256,
    messages: [{ role: "user", content: prompt }],
  });

  const raw = (msg.content[0] as { type: "text"; text: string }).text;
  let parsed: { confidence: number; reasoning: string; suggestion: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = { confidence: 0.5, reasoning: raw, suggestion: "Review manually." };
  }

  return prisma.advisoryInsight.create({
    data: {
      id: randomUUID(),
      tenant_id: sub.tenant_id,
      subscription_id: subscriptionId,
      type: "churn_risk",
      confidence: parsed.confidence,
      reasoning: parsed.reasoning,
      suggestion: parsed.suggestion,
      raw_output: { raw },
      model: MODEL,
    },
  });
}
