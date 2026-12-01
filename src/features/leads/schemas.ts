import { z } from "zod";
import type { LeadStatus } from "@/generated/prisma/enums";
import { phoneSchema } from "@/features/auth/schemas";

export const leadStatuses = ["NEW", "CONTACTED", "TRIAL_BOOKED", "TRIAL_DONE", "ENROLLED", "LOST"] as const satisfies readonly LeadStatus[];

export const leadStatusLabels: Record<LeadStatus, string> = {
  NEW: "Yangi",
  CONTACTED: "Bog‘lanildi",
  TRIAL_BOOKED: "Sinov darsiga yozildi",
  TRIAL_DONE: "Sinov darsiga keldi",
  ENROLLED: "Kursga yozildi",
  LOST: "Rad etdi",
};

export const leadStatusVariants: Record<LeadStatus, "default" | "secondary" | "outline" | "success" | "warning" | "destructive"> = {
  NEW: "default",
  CONTACTED: "secondary",
  TRIAL_BOOKED: "warning",
  TRIAL_DONE: "success",
  ENROLLED: "success",
  LOST: "destructive",
};

const optionalText = (max: number, message: string) => z.string().trim().max(max, message).nullish().transform((value) => value || null);

export const leadSchema = z
  .object({
    fullName: z.string().trim().min(2, "Ismni kiriting.").max(100, "Ism 100 ta belgidan oshmasligi kerak."),
    phone: phoneSchema,
    course: optionalText(100, "Kurs nomi juda uzun."),
    source: optionalText(60, "Manba juda uzun."),
    status: z.enum(leadStatuses),
    trialDate: z.string().optional(),
    trialTime: z.string().optional(),
    trialGroupId: z.string().nullish().transform((value) => value || null),
    notes: optionalText(2000, "Izoh 2000 ta belgidan oshmasligi kerak."),
  })
  .superRefine((value, context) => {
    const hasDate = Boolean(value.trialDate);
    const hasTime = Boolean(value.trialTime);
    if (hasDate && !/^\d{4}-\d{2}-\d{2}$/.test(value.trialDate!)) context.addIssue({ code: "custom", path: ["trialDate"], message: "Sanani to‘g‘ri kiriting." });
    if (hasTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.trialTime!)) context.addIssue({ code: "custom", path: ["trialTime"], message: "Vaqtni to‘g‘ri kiriting." });
    if (hasDate !== hasTime) context.addIssue({ code: "custom", path: [hasDate ? "trialTime" : "trialDate"], message: "Sinov darsi uchun sana va vaqtni birga kiriting." });
    if (value.status === "TRIAL_BOOKED" && !hasDate) context.addIssue({ code: "custom", path: ["trialDate"], message: "Sinov darsi sanasi va vaqtini kiriting." });
  });

export type LeadFormValues = z.input<typeof leadSchema>;
export type LeadParsedValues = z.output<typeof leadSchema>;

/** Converts a Tashkent wall-clock date and time (UTC+5, no DST) to an absolute instant. */
export function tashkentDateTime(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:00`);
}
