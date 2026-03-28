"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  SparklesIcon,
  LayoutBottomIcon,
  Mic01Icon,
  Settings05Icon,
  HelpCircleIcon,
  Comment01Icon,
  ListViewIcon,
} from "@hugeicons/core-free-icons"
import { useInterviewWizard } from "@/contexts/interview-context"
import { useCurrentUser } from "@/hooks/use-current-user"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { currentStep } = useInterviewWizard()
  const { user: currentUser } = useCurrentUser()

  const user = {
    name: currentUser?.name || "...",
    email: currentUser?.email || "",
    avatar: currentUser?.avatar || "",
  }

  // Grouped items to fix redundant "Categories" labels
  const navGroups = [
    {
      groupLabel: "Overview",
      items: [
        {
          title: "Dashboard",
          url: "/",
          icon: <HugeiconsIcon icon={LayoutBottomIcon} strokeWidth={2} />,
          isActive: pathname === "/",
        },
      ]
    },
    {
      groupLabel: "Interview Wizard",
      items: [
        {
          title: (
            <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent font-bold">
              Start New Interview
            </span>
          ),
          url: "/interview",
          icon: <HugeiconsIcon icon={SparklesIcon} strokeWidth={2} className="text-primary" />,
          isActive: pathname.startsWith("/interview"),
          items: [
            { title: "Configuration", url: "/interview", isActive: currentStep === 1, isCompleted: currentStep > 1 },
            { title: "Documents", url: "/interview", isActive: currentStep === 2, isDisabled: currentStep < 2, isCompleted: currentStep > 2 },
            { title: "Diagnostics", url: "/interview", isActive: currentStep === 3, isDisabled: currentStep < 3, isCompleted: currentStep > 3 },
            { title: "Config", url: "/interview", isActive: currentStep === 4, isDisabled: currentStep < 4, isCompleted: currentStep > 4 },
            { title: "Scoring", url: "/interview", isActive: currentStep === 5, isDisabled: currentStep < 5, isCompleted: currentStep > 5 },
            { title: "Launch", url: "/interview", isActive: currentStep === 6, isDisabled: currentStep < 6, isCompleted: currentStep > 6 },
          ],
        },
        {
          title: "Sessions",
          url: "/sessions",
          icon: <HugeiconsIcon icon={ListViewIcon} strokeWidth={2} />,
          isActive: pathname === "/sessions",
        },
        {
          title: "Reflection",
          url: "/reflection",
          icon: <HugeiconsIcon icon={Mic01Icon} strokeWidth={2} />,
          isActive: pathname === "/reflection",
        },
        {
          title: "Analytics",
          url: "/analytics",
          icon: <HugeiconsIcon icon={LayoutBottomIcon} strokeWidth={2} />,
          isActive: pathname === "/analytics",
        },
      ]
    },
    {
      groupLabel: "System & Support",
      items: [
        {
          title: "Settings",
          url: "/settings",
          icon: <HugeiconsIcon icon={Settings05Icon} strokeWidth={2} />,
          isActive: pathname === "/settings",
        },
        {
          title: "Profile",
          url: "/profile",
          icon: <HugeiconsIcon icon={HelpCircleIcon} strokeWidth={2} />,
          isActive: pathname === "/profile",
        },
        {
          title: "Billing",
          url: "/billing",
          icon: <HugeiconsIcon icon={Comment01Icon} strokeWidth={2} />,
          isActive: pathname === "/billing",
        },
      ]
    },
  ]

  return (
    <Sidebar collapsible="icon" {...props} className="border-r border-border/40 backdrop-blur-xl bg-sidebar/80">
      <SidebarHeader className="border-b border-border/5 group-data-[collapsible=icon]:pr-2 pr-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-transparent focus:bg-transparent active:bg-transparent">
              <Link href="/">
                <div className="bg-primary text-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg shadow-lg shadow-primary/20">
                  <HugeiconsIcon icon={SparklesIcon} strokeWidth={2} className="size-4 animate-icon-shimmer" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden ml-2 transition-all">
                  <span className="truncate font-bold text-lg tracking-tight uppercase">Refyn AI</span>
                  <span className="truncate text-[10px] text-primary font-bold tracking-[0.2em] uppercase opacity-80">Pro Intelligence</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="gap-0">
        {navGroups.map((group) => (
          <NavMain key={group.groupLabel} label={group.groupLabel} items={group.items} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
