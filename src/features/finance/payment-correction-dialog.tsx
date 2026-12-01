"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, PencilLine, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cancelPayment, correctPayment } from "@/features/finance/actions";
import { paymentMethodLabels } from "@/features/finance/labels";
import type { PaymentMethod } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type CorrectablePayment = { id: string; studentId: string; studentName: string; chargeId: string | null; amount: number; method: PaymentMethod; paidAt: string; note: string | null };
/** `outstanding` is what is still unpaid on the charge with every current payment counted. */
export type CorrectionChargeOption = { id: string; studentId: string; studentName: string; groupName: string; month: string; outstanding: number };

const selectClass = "h-11 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-50";

export function PaymentCorrectionDialog({ payment, charges }: { payment: CorrectablePayment; charges: CorrectionChargeOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"edit" | "cancel">("edit");
  const [studentId, setStudentId] = useState(payment.studentId);
  const [chargeId, setChargeId] = useState(payment.chargeId ?? "");
  const [amount, setAmount] = useState(String(payment.amount));
  const [method, setMethod] = useState<PaymentMethod>(payment.method);
  const [paidAt, setPaidAt] = useState(payment.paidAt);
  const [note, setNote] = useState(payment.note ?? "");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const students = useMemo(() => {
    const byId = new Map<string, string>();
    for (const charge of charges) byId.set(charge.studentId, charge.studentName);
    return Array.from(byId, ([id, fullName]) => ({ id, fullName })).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [charges]);
  // This payment's own amount is freed up on its current charge, so it can stay there at the same size.
  const available = (charge: CorrectionChargeOption) => charge.outstanding + (charge.id === payment.chargeId ? payment.amount : 0);
  const studentCharges = charges.filter((charge) => charge.studentId === studentId && available(charge) > 0);
  const selectedCharge = charges.find((charge) => charge.id === chargeId);

  function reset() {
    setMode("edit");
    setStudentId(payment.studentId);
    setChargeId(payment.chargeId ?? "");
    setAmount(String(payment.amount));
    setMethod(payment.method);
    setPaidAt(payment.paidAt);
    setNote(payment.note ?? "");
    setReason("");
    setError(null);
  }

  function changeStudent(value: string) {
    setStudentId(value);
    const first = charges.find((charge) => charge.studentId === value && available(charge) > 0);
    setChargeId(first?.id ?? "");
    if (first) setAmount(String(Math.min(payment.amount, available(first))));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = mode === "edit" ? await correctPayment(payment.id, { chargeId, amount, method, paidAt, note, reason }) : await cancelPayment(payment.id, { reason });
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setOpen(false);
    toast.success(mode === "edit" ? "To‘lov tuzatildi" : "To‘lov bekor qilindi");
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (next) reset(); setOpen(next); }}>
      <DialogTrigger asChild><Button size="sm" variant="ghost"><PencilLine />Tuzatish</Button></DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>To‘lovni tuzatish</DialogTitle>
          <DialogDescription>{payment.studentName} · {formatMoney(payment.amount)}. Xato kiritilgan to‘lovni boshqa o‘quvchiga o‘tkazing, o‘zgartiring yoki bekor qiling.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "edit"} onClick={() => { setMode("edit"); setError(null); }} className={`rounded-md px-3 py-1.5 text-sm font-medium ${mode === "edit" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>O‘zgartirish</button>
          <button type="button" role="tab" aria-selected={mode === "cancel"} onClick={() => { setMode("cancel"); setError(null); }} className={`rounded-md px-3 py-1.5 text-sm font-medium ${mode === "cancel" ? "bg-card text-destructive shadow-sm" : "text-muted-foreground"}`}>Bekor qilish</button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {mode === "edit" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor={`fix-student-${payment.id}`}>O‘quvchi</Label>
                <select id={`fix-student-${payment.id}`} className={selectClass} value={studentId} onChange={(event) => changeStudent(event.target.value)} disabled={pending}>
                  {students.map((student) => <option key={student.id} value={student.id}>{student.fullName}</option>)}
                </select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor={`fix-charge-${payment.id}`}>Oylik hisob</Label>
                <select id={`fix-charge-${payment.id}`} className={selectClass} value={chargeId} onChange={(event) => setChargeId(event.target.value)} disabled={pending || !studentCharges.length}>
                  {!studentCharges.length && <option value="">To‘lanmagan hisob yo‘q</option>}
                  {studentCharges.map((charge) => <option key={charge.id} value={charge.id}>{charge.month} · {charge.groupName} · qoldiq {formatMoney(available(charge))}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`fix-amount-${payment.id}`}>Summa (UZS)</Label>
                <Input id={`fix-amount-${payment.id}`} type="number" min={1} step={1} inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={pending} />
                {selectedCharge && <p className="text-xs text-muted-foreground">Ko‘pi bilan {formatMoney(available(selectedCharge))}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor={`fix-method-${payment.id}`}>To‘lov usuli</Label>
                <select id={`fix-method-${payment.id}`} className={selectClass} value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)} disabled={pending}>
                  {Object.entries(paymentMethodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`fix-date-${payment.id}`}>To‘lov sanasi</Label>
                <Input id={`fix-date-${payment.id}`} type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} disabled={pending} />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`fix-note-${payment.id}`}>Izoh</Label>
                <Input id={`fix-note-${payment.id}`} value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} />
              </div>
            </div>
          ) : (
            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">To‘lov o‘chiriladi va {payment.studentName}ning oylik hisobi yana qarzdor (yoki qisman) bo‘lib qoladi. Kvitansiya ham yaroqsiz bo‘ladi.</p>
          )}
          <div className="space-y-2">
            <Label htmlFor={`fix-reason-${payment.id}`}>Sabab</Label>
            <Input id={`fix-reason-${payment.id}`} placeholder="Masalan: boshqa o‘quvchiga adashib yozilgan" value={reason} onChange={(event) => setReason(event.target.value)} disabled={pending} />
            <p className="text-xs text-muted-foreground">Sabab va eski ma’lumotlar audit jurnalida saqlanadi.</p>
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>Yopish</Button>
            {mode === "edit" ? (
              <Button type="submit" disabled={pending || !chargeId}>{pending && <LoaderCircle className="animate-spin" />}Saqlash</Button>
            ) : (
              <Button type="submit" variant="destructive" disabled={pending}>{pending ? <LoaderCircle className="animate-spin" /> : <Trash2 />}To‘lovni bekor qilish</Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
