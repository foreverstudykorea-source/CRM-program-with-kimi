"use client";

import { useEffect, useSyncExternalStore } from "react";
import { LoaderCircle } from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { isTabLoggedIn } from "@/features/auth/tab-session";

const subscribe = () => () => {};

/** Hides the app and logs out when this tab was not the one the password was typed in. */
export function TabSessionGuard({ children }: { children: React.ReactNode }) {
  // Server render has no sessionStorage, so it starts hidden; the client resolves it on hydration.
  const verified = useSyncExternalStore(subscribe, isTabLoggedIn, () => false);
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);

  useEffect(() => {
    if (isClient && !verified) void logoutAction();
  }, [isClient, verified]);

  return (
    <>
      {children}
      {!verified && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background" aria-live="polite">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Tekshirilmoqda" />
        </div>
      )}
    </>
  );
}
