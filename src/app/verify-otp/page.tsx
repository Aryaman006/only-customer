import { Suspense } from "react";
import VerifyOtpClient from "./verify-otp-client";

export const dynamic = "force-dynamic";

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div className="flex min-h-svh items-center justify-center text-muted-foreground">Loading…</div>}>
      <VerifyOtpClient />
    </Suspense>
  );
}
