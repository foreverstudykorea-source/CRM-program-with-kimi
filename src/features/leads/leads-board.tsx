"use client";

import { useMemo, useState } from "react";
import { CalendarClock, NotebookPen, Phone, Search, UsersRound } from "lucide-react";
import { LeadDialog } from "@/features/leads/lead-dialog";
import { leadStatuses, leadStatusLabels, leadStatusVariants } from "@/features/leads/schemas";
import type { LeadGroupOption, LeadItem } from "@/features/leads/types";
import type { LeadStatus } from "@/generated/prisma/enums";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Filter = "ACTIVE" | "TODAY" | "ALL" | LeadStatus;

const openStatuses: LeadStatus[] = ["NEW", "CONTACTED", "TRIAL_BOOKED"];

export function LeadsBoard({ leads, groups, courses, today }: { leads: LeadItem[]; groups: LeadGroupOption[]; courses: string[]; today: string }) {
  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const byStatus = Object.fromEntries(leadStatuses.map((status) => [status, 0])) as Record<LeadStatus, number>;
    for (const lead of leads) byStatus[lead.status] += 1;
    return {
      ...byStatus,
      ACTIVE: leads.filter((lead) => openStatuses.includes(lead.status)).length,
      TODAY: leads.filter((lead) => lead.trialDate === today).length,
      ALL: leads.length,
    };
  }, [leads, today]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    return leads
      .filter((lead) => {
        if (filter === "ACTIVE") return openStatuses.includes(lead.status);
        if (filter === "TODAY") return lead.trialDate === today;
        if (filter === "ALL") return true;
        return lead.status === filter;
      })
      .filter((lead) => !needle || lead.fullName.toLowerCase().includes(needle) || (digits.length > 0 && lead.phone.includes(digits)) || lead.course?.toLowerCase().includes(needle))
      .sort((a, b) => {
        if (filter === "TODAY" || filter === "TRIAL_BOOKED") return `${a.trialDate}${a.trialTime}`.localeCompare(`${b.trialDate}${b.trialTime}`);
        return 0;
      });
  }, [leads, filter, query, today]);

  const filters: { value: Filter; label: string }[] = [
    { value: "ACTIVE", label: "Jarayonda" },
    { value: "TODAY", label: "Bugungi sinovlar" },
    ...leadStatuses.map((status) => ({ value: status as Filter, label: leadStatusLabels[status] })),
    { value: "ALL", label: "Hammasi" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {([
          ["Bugungi sinov darslari", counts.TODAY],
          ["Yangi murojaatlar", counts.NEW],
          ["Sinovga yozilganlar", counts.TRIAL_BOOKED],
          ["Kursga yozilganlar", counts.ENROLLED],
        ] as const).map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Holat bo‘yicha saralash">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={filter === item.value}
              onClick={() => setFilter(item.value)}
              className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition-colors", filter === item.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}
            >
              {item.label} <span className="tabular-nums opacity-70">{counts[item.value]}</span>
            </button>
          ))}
        </div>
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ism, telefon yoki kurs" className="pl-9" aria-label="Qidirish" />
        </div>
      </div>

      {visible.length ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {visible.map((lead) => (
            <li key={lead.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{lead.fullName}</span>
                  <Badge variant={leadStatusVariants[lead.status]}>{leadStatusLabels[lead.status]}</Badge>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1.5 tabular-nums hover:text-foreground"><Phone className="size-3.5" />{formatPhone(lead.phone)}</a>
                  {lead.course && <span>{lead.course}</span>}
                  {lead.source && <span className="text-xs">· {lead.source}</span>}
                </div>
                {lead.notes && <p className="mt-1.5 line-clamp-2 flex gap-1.5 text-xs text-muted-foreground"><NotebookPen className="mt-0.5 size-3.5 shrink-0" />{lead.notes}</p>}
              </div>
              <div className="text-sm md:w-64">
                {lead.trialLabel ? (
                  <div className={cn("rounded-lg px-3 py-2", lead.trialDate === today ? "bg-warning/10" : "bg-muted")}>
                    <p className="flex items-center gap-1.5 font-medium tabular-nums"><CalendarClock className="size-4" />{lead.trialLabel}</p>
                    {lead.trialGroupName && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><UsersRound className="size-3.5" />{lead.trialGroupName}</p>}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Sinov darsi belgilanmagan</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 md:w-40 md:flex-col md:items-end">
                <span className="text-[11px] text-muted-foreground">{lead.createdLabel} · {lead.createdByName}</span>
                <LeadDialog lead={lead} groups={groups} courses={courses} trigger={<Button size="sm" variant="outline">{openStatuses.includes(lead.status) && !lead.trialLabel ? "Sinovga yozish" : "Ochish"}</Button>} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={UsersRound} title={leads.length ? "Hech narsa topilmadi" : "Hali murojaatlar yo‘q"} description={leads.length ? "Boshqa holatni tanlang yoki qidiruvni o‘zgartiring." : "Kursga yozilmoqchi bo‘lgan birinchi o‘quvchini qo‘shing."} />
      )}
    </div>
  );
}
