import { LoginForm } from "@/components/login-form"
import Link from "next/link"
import AuroraFlux from "@/components/ui/aurora-flux"
import Image from "next/image"

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="grid min-h-svh lg:grid-cols-2" style={{ backgroundColor: "#0A0A0A" }}>
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link href="/">
            <Image src="/logo.svg" alt="RefynLabs" width={36} height={36} priority />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-[400px]">
            <LoginForm oauthError={error} />
          </div>
        </div>
      </div>
      <div className="relative hidden lg:block overflow-hidden">
        <AuroraFlux fullScreen={false} className="absolute inset-0 w-full h-full" />
      </div>
    </div>
  )
}
