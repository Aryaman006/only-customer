"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { createClient } from "@/lib/supabase/client";

const OTP_LENGTH = (() => {
  const raw = Number(process.env.NEXT_PUBLIC_OTP_LENGTH);
  if (Number.isFinite(raw) && raw >= 4 && raw <= 10) return raw;
  return 8;
})();

export default function VerifyOtpClient() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(45);

  const slots = useMemo(() => Array.from({ length: OTP_LENGTH }, (_, i) => i), []);

  useEffect(() => {
    if (!email) router.replace("/login");
  }, [email, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function ensureUserRow(userId: string, userEmail: string) {
    const supabase = createClient();
    // `users` table is not in the generated Database types — cast for now.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any)
      .from("users")
      .upsert({ id: userId, email: userEmail }, { onConflict: "id" });
  }

  async function handleVerify(value?: string) {
    const token = (value ?? code).trim();
    if (token.length !== OTP_LENGTH || !/^\d+$/.test(token)) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "email",
      });
      if (error) throw error;
      if (data.user) await ensureUserRow(data.user.id, data.user.email ?? email);
      toast.success("Welcome!");
      router.replace("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid code");
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (cooldown > 0 || busy) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
      toast.success("New code sent.");
      setCooldown(45);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resend code");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-svh flex-col bg-gradient-to-b from-background to-muted/40 px-6 py-10">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="mb-10 mt-4 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <Package className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Verify code</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the {OTP_LENGTH}-digit code sent to
          </p>
          <p className="text-sm font-medium text-foreground">{email}</p>
        </div>

        <div className="space-y-5">
          <div className="flex justify-center">
            <InputOTP
              maxLength={OTP_LENGTH}
              value={code}
              onChange={(v) => {
                setCode(v);
                if (v.length === OTP_LENGTH) void handleVerify(v);
              }}
              disabled={busy}
              autoFocus
            >
              <InputOTPGroup>
                {slots.map((i) => (
                  <InputOTPSlot key={i} index={i} className="h-12 w-10 text-lg" />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <Button
            onClick={() => handleVerify()}
            disabled={busy || code.length !== OTP_LENGTH}
            className="h-12 w-full text-base"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & sign in"}
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="text-muted-foreground underline-offset-4 hover:underline"
            >
              Change email
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || busy}
              onClick={resend}
              className="font-medium text-primary disabled:text-muted-foreground"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
