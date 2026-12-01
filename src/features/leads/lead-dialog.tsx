"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { createLead, updateLead } from "@/features/leads/actions";
import { leadSchema, leadStatuses, leadStatusLabels, type LeadFormValues, type LeadParsedValues } from "@/features/leads/schemas";
import type { LeadGroupOption, LeadItem } from "@/features/leads/types";
import { formatPhoneInput } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const sources = ["Instagram", "Telegram", "Tanish orqali", "Qo‘ng‘iroq", "Ofisga keldi", "Boshqa"];
const selectClass = "h-11 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-50";

function defaults(lead?: LeadItem): LeadFormValues {
  return {
    fullName: lead?.fullName ?? "",
    phone: lead ? formatPhoneInput(lead.phone) : "",
    course: lead?.course ?? "",
    source: lead?.source ?? "",
    status: lead?.status ?? "NEW",
    trialDate: lead?.trialDate ?? "",
    trialTime: lead?.trialTime ?? "",
    trialGroupId: lead?.trialGroupId ?? "",
    notes: lead?.notes ?? "",
  };
}

export function LeadDialog({ lead, groups, courses, trigger }: { lead?: LeadItem; groups: LeadGroupOption[]; courses: string[]; trigger: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<LeadFormValues, unknown, LeadParsedValues>({ resolver: zodResolver(leadSchema), defaultValues: defaults(lead) });
  const { errors, isSubmitting } = form.formState;

  function onOpenChange(next: boolean) {
    if (next) form.reset(defaults(lead));
    setOpen(next);
  }

  function promoteToBooked() {
    const status = form.getValues("status");
    if (status === "NEW" || status === "CONTACTED") form.setValue("status", "TRIAL_BOOKED");
  }

  async function onSubmit(values: LeadParsedValues) {
    const result = lead ? await updateLead(lead.id, values) : await createLead(values);
    if (result.error) {
      form.setError("root", { message: result.error });
      return;
    }
    setOpen(false);
    toast.success(lead ? "O‘zgarishlar saqlandi" : "Yangi murojaat qo‘shildi");
    router.refresh();
  }

  const fieldError = (message?: string) => message && <p className="text-xs text-destructive">{message}</p>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{lead ? lead.fullName : "Yangi murojaat"}</DialogTitle>
          <DialogDescription>Kursga yozilmoqchi bo‘lgan o‘quvchi ma’lumotlari va sinov darsi.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{errors.root.message}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="lead-fullName">Ism familiya</Label>
              <Input id="lead-fullName" placeholder="Ism va familiya" disabled={isSubmitting} {...form.register("fullName")} />
              {fieldError(errors.fullName?.message)}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-phone">Telefon raqam</Label>
              <Input id="lead-phone" type="tel" inputMode="numeric" placeholder="+998 90 123 45 67" disabled={isSubmitting} {...form.register("phone", { onChange: (event) => form.setValue("phone", formatPhoneInput(event.target.value)) })} />
              {fieldError(errors.phone?.message)}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-course">Qiziqqan kursi</Label>
              <Input id="lead-course" list="lead-course-options" placeholder="Masalan, Koreys tili" disabled={isSubmitting} {...form.register("course")} />
              <datalist id="lead-course-options">{courses.map((course) => <option key={course} value={course} />)}</datalist>
              {fieldError(errors.course?.message)}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-source">Qayerdan bildi</Label>
              <select id="lead-source" className={selectClass} disabled={isSubmitting} {...form.register("source")}>
                <option value="">Tanlanmagan</option>
                {sources.map((source) => <option key={source} value={source}>{source}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-semibold">Sinov darsi</p>
            <div className="space-y-2">
              <Label htmlFor="lead-group">Guruh</Label>
              <select
                id="lead-group"
                className={selectClass}
                disabled={isSubmitting}
                {...form.register("trialGroupId", {
                  onChange: (event) => {
                    const group = groups.find((item) => item.id === event.target.value);
                    if (group && !form.getValues("trialTime")) form.setValue("trialTime", group.startTime);
                  },
                })}
              >
                <option value="">Guruh tanlanmagan</option>
                {groups.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="lead-trialDate">Sana</Label>
                <Input id="lead-trialDate" type="date" disabled={isSubmitting} {...form.register("trialDate", { onChange: (event) => event.target.value && promoteToBooked() })} />
                {fieldError(errors.trialDate?.message)}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lead-trialTime">Vaqt</Label>
                <Input id="lead-trialTime" type="time" disabled={isSubmitting} {...form.register("trialTime")} />
                {fieldError(errors.trialTime?.message)}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="lead-status">Holat</Label>
            <select id="lead-status" className={selectClass} disabled={isSubmitting} {...form.register("status")}>
              {leadStatuses.map((status) => <option key={status} value={status}>{leadStatusLabels[status]}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="lead-notes">Izoh</Label>
            <Textarea id="lead-notes" rows={3} placeholder="Suhbat natijasi, qulay vaqt, savollar..." disabled={isSubmitting} {...form.register("notes")} />
            {fieldError(errors.notes?.message)}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>Bekor qilish</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting && <LoaderCircle className="animate-spin" />}{isSubmitting ? "Saqlanmoqda..." : "Saqlash"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
