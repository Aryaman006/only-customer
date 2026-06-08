"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Loader2, Mail, Download, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePwaInstall, isAppInstalled } from "@/components/PwaInstallPrompt";

export default function ProfilePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { canInstall, isInstalling, install } = usePwaInstall();

  // Show install button only if can install and not already installed
  const showManualInstall = canInstall && !isAppInstalled();

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from("users")
      .select("name, phone")
      .eq("id", user.id)
      .maybeSingle()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then(({ data }: { data: any }) => {
        setName(data?.name ?? "");
        setPhone(data?.phone ?? "");
        setLoading(false);
      });
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("users")
        .upsert({ id: user.id, email: user.email!, name: name.trim() || null, phone: phone.trim() || null });
      if (error) throw error;
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <>
      <PageHeader title="Profile" />
      <div className="px-4 py-5">
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">{user?.email}</div>
            <div className="text-xs text-muted-foreground">Signed in via email OTP</div>
          </div>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : (
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 000 0000" />
            </div>
            <Button type="submit" disabled={saving} className="h-12 w-full">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save changes"}
            </Button>
          </form>
        )}

        {showManualInstall && (
          <div className="mt-6">
            <Button
              onClick={install}
              disabled={isInstalling}
              className="w-full h-12 bg-gradient-cta hover:opacity-95"
            >
              <Smartphone className="mr-2 h-4 w-4" />
              {isInstalling ? "Installing..." : "Install App"}
            </Button>
          </div>
        )}

        <Button
          variant="outline"
          onClick={handleSignOut}
          className="mt-6 h-12 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </>
  );
}
