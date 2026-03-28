"use client"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowRight01Icon, Tick01Icon } from "@hugeicons/core-free-icons"
import { cn } from "@/lib/utils"

export function NavMain({
  items,
  label = "Categories",
}: {
  items: {
    title: React.ReactNode
    url: string
    icon?: React.ReactNode
    isActive?: boolean
    isDisabled?: boolean
    isCompleted?: boolean
    items?: {
      title: string
      url: string
      isActive?: boolean
      isDisabled?: boolean
      isCompleted?: boolean
    }[]
  }[]
  label?: string
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-muted-foreground/60 font-medium uppercase tracking-wider text-[10px] mt-2 mb-1">{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item, index) => {
          const titleKey = typeof item.title === 'string' ? item.title : `item-${index}`

          if (!item.items?.length) {
            return (
              <SidebarMenuItem key={titleKey}>
                <SidebarMenuButton
                  asChild
                  tooltip={typeof item.title === 'string' ? item.title : undefined}
                  isActive={item.isActive}
                  disabled={item.isDisabled}
                  className={cn(
                    item.isActive && "bg-sidebar-accent font-semibold",
                    item.isDisabled && "opacity-50 cursor-not-allowed pointer-events-none"
                  )}
                >
                  <Link href={item.url}>
                    {item.isCompleted ? (
                      <HugeiconsIcon icon={Tick01Icon} strokeWidth={2.5} className="text-primary size-4" />
                    ) : item.icon}
                    <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          }

          return (
            <Collapsible
              key={titleKey}
              asChild
              defaultOpen={item.isActive}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton
                    tooltip={typeof item.title === 'string' ? item.title : undefined}
                    isActive={item.isActive}
                    disabled={item.isDisabled}
                    className={cn(
                      item.isActive && "bg-sidebar-accent font-semibold",
                      item.isDisabled && "opacity-50 cursor-not-allowed pointer-events-none"
                    )}
                  >
                    {item.isCompleted ? (
                      <HugeiconsIcon icon={Tick01Icon} strokeWidth={2.5} className="text-primary size-4" />
                    ) : item.icon}
                    <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                    {item.items?.length ? (
                      <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-data-[collapsible=icon]:hidden" />
                    ) : null}
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items?.map((subItem) => (
                      <SidebarMenuSubItem key={subItem.title}>
                        <SidebarMenuSubButton asChild className={subItem.isActive ? "font-medium" : ""}>
                          <Link
                            href={subItem.isDisabled ? "#" : subItem.url}
                            className={cn(
                              subItem.isDisabled && "opacity-50 cursor-not-allowed",
                              subItem.isActive && "text-primary font-semibold"
                            )}
                            onClick={(e) => subItem.isDisabled && e.preventDefault()}
                          >
                            {subItem.isCompleted && <HugeiconsIcon icon={Tick01Icon} strokeWidth={2.5} className="text-primary size-3.5 mr-1" />}
                            <span>{subItem.title}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
