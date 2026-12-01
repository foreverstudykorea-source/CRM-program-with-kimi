import type { Metadata } from "next";
import { Plus } from "lucide-react";
import type { WeekDay } from "@/generated/prisma/enums";
import { requireRole } from "@/features/auth/session";
import { LeadDialog } from "@/features/leads/lead-dialog";
import { LeadsBoard } from "@/features/leads/leads-board";
import type { LeadGroupOption, LeadItem } from "@/features/leads/types";
import { getTashkentDateValue } from "@/lib/date-time";
import { db } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { getServerTime } from "@/lib/server-time";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sinov darslari" };

const weekDayLabels: Record<WeekDay, string> = { MONDAY: "Dush", TUESDAY: "Sesh", WEDNESDAY: "Chor", THURSDAY: "Pay", FRIDAY: "Juma", SATURDAY: "Shan", SUNDAY: "Yak" };

function tashkentTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Tashkent" }).format(date);
}

export default async function LeadsPage() {
  await requireRole("OPERATOR", "ADMIN");
  const [leads, groups, courses, now] = await Promise.all([
    db.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: 1000,
      include: { trialGroup: { select: { name: true } }, createdBy: { select: { fullName: true } } },
    }),
    db.group.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, weekDays: true, startTime: true, endTime: true, course: { select: { name: true } } },
    }),
    db.course.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    getServerTime(),
  ]);

  const items: LeadItem[] = leads.map((lead) => ({
    id: lead.id,
    fullName: lead.fullName,
    phone: lead.phone,
    course: lead.course,
    source: lead.source,
    status: lead.status,
    trialDate: lead.trialAt ? getTashkentDateValue(lead.trialAt) : null,
    trialTime: lead.trialAt ? tashkentTime(lead.trialAt) : null,
    trialLabel: lead.trialAt ? formatDateTime(lead.trialAt) : null,
    trialGroupId: lead.trialGroupId,
    trialGroupName: lead.trialGroup?.name ?? null,
    notes: lead.notes,
    createdLabel: formatDate(lead.createdAt),
    createdByName: lead.createdBy.fullName.split(" ")[0],
  }));

  const groupOptions: LeadGroupOption[] = groups.map((group) => {
    const schedule = `${group.weekDays.map((day) => weekDayLabels[day]).join(", ")} ${group.startTime}${group.endTime ? `–${group.endTime}` : ""}`;
    // Imported group names already carry their schedule ("Ulugbek · Dush-Chor-Juma · 17:00"); don't repeat it.
    return { id: group.id, label: group.name.includes(group.startTime) ? group.name : `${group.name} · ${schedule}`, course: group.course.name, startTime: group.startTime };
  });
  const courseNames = Array.from(new Set(courses.map((course) => course.name)));

  return (
    <div>
      <PageHeader
        title="Sinov darslari"
        description="Kursga yozilmoqchi bo‘lgan o‘quvchilar bilan suhbatlar va sinov darsiga yozuvlar."
        action={<LeadDialog groups={groupOptions} courses={courseNames} trigger={<Button><Plus />Yangi murojaat</Button>} />}
      />
      <LeadsBoard leads={items} groups={groupOptions} courses={courseNames} today={getTashkentDateValue(now)} />
    </div>
  );
}
