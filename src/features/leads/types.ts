import type { LeadStatus } from "@/generated/prisma/enums";

export type LeadItem = {
  id: string;
  fullName: string;
  phone: string;
  course: string | null;
  source: string | null;
  status: LeadStatus;
  trialDate: string | null;
  trialTime: string | null;
  trialLabel: string | null;
  trialGroupId: string | null;
  trialGroupName: string | null;
  notes: string | null;
  createdLabel: string;
  createdByName: string;
};

export type LeadGroupOption = { id: string; label: string; course: string; startTime: string };
