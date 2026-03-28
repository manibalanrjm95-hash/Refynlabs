"use client"

import { usePathname } from "next/navigation"
import {
    SidebarProvider,
    SidebarInset,
    SidebarTrigger,
} from "@/components/ui/sidebar"
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { AppSidebar as Sidebar } from "@/components/app-sidebar"
import { Header } from "./header"
import { InterviewWizardProvider } from "@/contexts/interview-context"

export function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const pathname = usePathname()

    // Basic title extraction for breadcrumbs
    let title = "Dashboard"
    if (pathname === "/interview") title = "Diagnostic"
    else if (pathname?.startsWith("/interview")) title = "Interview"
    else if (pathname === "/sessions") title = "Sessions"
    else if (pathname === "/reflection") title = "Reflection"
    else if (pathname === "/analytics") title = "Analytics"
    else if (pathname === "/billing") title = "Billing"
    else if (pathname === "/profile") title = "Profile"
    else if (pathname === "/settings") title = "Settings"

    return (
        <InterviewWizardProvider>
            <SidebarProvider>
                <Sidebar />
                <SidebarInset>
                    <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear sticky top-0 bg-background/50 backdrop-blur-md z-10 w-full border-b border-border/40">
                        <div className="flex items-center gap-2 px-4 w-full">
                            <SidebarTrigger className="-ml-1" />
                            <Separator
                                orientation="vertical"
                                className="mr-2 h-4"
                            />
                            <div className="flex-1">
                                <Breadcrumb>
                                    <BreadcrumbList>
                                        <BreadcrumbItem className="hidden md:block">
                                            <BreadcrumbLink href="/">Refyn</BreadcrumbLink>
                                        </BreadcrumbItem>
                                        <BreadcrumbSeparator className="hidden md:block" />
                                        <BreadcrumbItem>
                                            <BreadcrumbPage>{title}</BreadcrumbPage>
                                        </BreadcrumbItem>
                                    </BreadcrumbList>
                                </Breadcrumb>
                            </div>
                            <div className="flex items-center gap-2">
                                <Header className="border-none" />
                            </div>
                        </div>
                    </header>
                    <main className="flex flex-1 flex-col gap-4 p-4 pt-8 md:px-12 xl:px-32 mx-auto w-full max-w-[1600px]">
                        {children}
                    </main>
                </SidebarInset>
            </SidebarProvider>
        </InterviewWizardProvider>
    )
}
