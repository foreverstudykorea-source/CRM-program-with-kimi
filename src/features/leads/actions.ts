"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/features/auth/session";
import { leadSchema, tashkentDateTime, type LeadFormValues } from "@/features/leads/schemas";
import { db } from "@/lib/db";

type LeadActionResult = { error?: string; success?: boolean };

async function parseLead(input: LeadFormValues) {
  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ma’lumotlarni tekshiring." } as const;

  const { trialDate, trialTime, ...data } = parsed.data;
  if (data.trialGroupId) {
    const group = await db.group.findFirst({ where: { id: data.trialGroupId, status: "ACTIVE" }, select: { id: true } });
    if (!group) return { error: "Tanlangan guruh topilmadi." } as const;
  }

  return { data: { ...data, trialAt: trialDate && trialTime ? tashkentDateTime(trialDate, trialTime) : null } } as const;
}

export async function createLead(input: LeadFormValues): Promise<LeadActionResult> {
  const user = await requireRole("OPERATOR", "ADMIN");
  const result = await parseLead(input);
  if ("error" in result) return { error: result.error };

  try {
    await db.$transaction(async (transaction) => {
      const lead = await transaction.lead.create({ data: { ...result.data, createdById: user.id } });
      await transaction.auditLog.create({ data: { userId: user.id, action: "LEAD_CREATE", entity: "Lead", entityId: lead.id, meta: { status: lead.status } } });
    });
    revalidatePath("/leads");
    return { success: true };
  } catch (error) {
    console.error("Could not create lead", error);
    return { error: "Saqlashda xatolik yuz berdi. Qayta urinib ko‘ring." };
  }
}

export async function updateLead(leadId: string, input: LeadFormValues): Promise<LeadActionResult> {
  const user = await requireRole("OPERATOR", "ADMIN");
  const result = await parseLead(input);
  if ("error" in result) return { error: result.error };

  try {
    const existing = await db.lead.findUnique({ where: { id: leadId }, select: { id: true } });
    if (!existing) return { error: "Yozuv topilmadi." };
    await db.$transaction([
      db.lead.update({ where: { id: leadId }, data: result.data }),
      db.auditLog.create({ data: { userId: user.id, action: "LEAD_UPDATE", entity: "Lead", entityId: leadId, meta: { status: result.data.status } } }),
    ]);
    revalidatePath("/leads");
    return { success: true };
  } catch (error) {
    console.error("Could not update lead", error);
    return { error: "Saqlashda xatolik yuz berdi. Qayta urinib ko‘ring." };
  }
}
