"use client";

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signup } from "@/app/login/actions";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";

export function EmailRegisterForm({ className, ...props }: React.ComponentProps<"div">) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsLoading(true);
    setError(null);
    const result = await signup(formData);
    if (result?.error) {
      setError(result.error);
      setIsLoading(false);
    } else if (result?.success) {
      router.push("/");
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <div className="flex flex-col gap-2 text-center">
        <h1
          className="text-2xl font-bold"
          style={{ color: "var(--refyn-text-primary, #F0F0FF)" }}
        >
          Create your account
        </h1>
        <p className="text-sm" style={{ color: "var(--refyn-text-secondary, #8888AA)" }}>
          Enter your details to get started
        </p>
      </div>

      {error && (
        <div
          className="rounded-md p-3 text-sm text-center font-medium"
          style={{ backgroundColor: "rgba(255,77,106,0.15)", color: "var(--refyn-red, #FF4D6A)" }}
        >
          {error}
        </div>
      )}

      <form action={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label
            htmlFor="fullName"
            className="text-sm font-medium"
            style={{ color: "var(--refyn-text-primary, #F0F0FF)" }}
          >
            Full Name
          </Label>
          <Input
            id="fullName"
            name="fullName"
            type="text"
            placeholder="Jane Doe"
            required
            className="h-10 border-[var(--refyn-border,rgba(255,255,255,0.08))] bg-[var(--glass-bg,rgba(255,255,255,0.04))] text-[var(--refyn-text-primary,#F0F0FF)] placeholder:text-[var(--refyn-text-secondary,#8888AA)] focus-visible:ring-[var(--refyn-primary,#7B61FF)]"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label
            htmlFor="email"
            className="text-sm font-medium"
            style={{ color: "var(--refyn-text-primary, #F0F0FF)" }}
          >
            Email
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="m@example.com"
            required
            className="h-10 border-[var(--refyn-border,rgba(255,255,255,0.08))] bg-[var(--glass-bg,rgba(255,255,255,0.04))] text-[var(--refyn-text-primary,#F0F0FF)] placeholder:text-[var(--refyn-text-secondary,#8888AA)] focus-visible:ring-[var(--refyn-primary,#7B61FF)]"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label
            htmlFor="password"
            className="text-sm font-medium"
            style={{ color: "var(--refyn-text-primary, #F0F0FF)" }}
          >
            Password
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            className="h-10 border-[var(--refyn-border,rgba(255,255,255,0.08))] bg-[var(--glass-bg,rgba(255,255,255,0.04))] text-[var(--refyn-text-primary,#F0F0FF)] focus-visible:ring-[var(--refyn-primary,#7B61FF)]"
          />
        </div>
        <Button
          type="submit"
          disabled={isLoading}
          className="h-11 w-full rounded-full font-medium"
          style={{ background: "#ffffff", color: "#000000" }}
        >
          {isLoading && <HugeiconsIcon icon={Loading03Icon} className="mr-2 h-4 w-4 animate-spin" />}
          Create Account
        </Button>
      </form>

      <Link
        href="/register"
        className="flex items-center justify-center gap-2 text-sm hover:underline underline-offset-2"
        style={{ color: "var(--refyn-text-secondary, #8888AA)" }}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" />
        Back to sign up options
      </Link>

      <p className="text-center text-xs" style={{ color: "var(--refyn-text-secondary, #8888AA)" }}>
        By continuing, you agree to our{" "}
        <a href="#" className="underline underline-offset-2 hover:text-[var(--refyn-text-primary,#F0F0FF)]">
          Terms of Service
        </a>{" "}
        and{" "}
        <a href="#" className="underline underline-offset-2 hover:text-[var(--refyn-text-primary,#F0F0FF)]">
          Privacy Policy
        </a>.
      </p>
    </div>
  )
}
