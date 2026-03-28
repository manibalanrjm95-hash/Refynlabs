"use client";

import { Column } from "@tanstack/react-table";
import { ArrowUpIcon, ArrowDownIcon, ChevronsUpDownIcon, EyeOffIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DataTableColumnHeaderProps<TData, TValue>
  extends React.HTMLAttributes<HTMLDivElement> {
  column: Column<TData, TValue>;
  title: string;
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return (
      <div className={cn("text-xs font-medium text-muted-foreground", className)}>
        {title}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 h-7 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:text-foreground data-[state=open]:text-foreground"
        >
          {title}
          {column.getIsSorted() === "desc" ? (
            <ArrowDownIcon className="size-3 text-primary" />
          ) : column.getIsSorted() === "asc" ? (
            <ArrowUpIcon className="size-3 text-primary" />
          ) : (
            <ChevronsUpDownIcon className="size-3 opacity-40" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="bg-background/95 backdrop-blur border-border/60"
      >
        <DropdownMenuItem
          onClick={() => column.toggleSorting(false)}
          className="gap-2 text-xs"
        >
          <ArrowUpIcon className="size-3 text-muted-foreground" />
          Asc
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => column.toggleSorting(true)}
          className="gap-2 text-xs"
        >
          <ArrowDownIcon className="size-3 text-muted-foreground" />
          Desc
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => column.toggleVisibility(false)}
          className="gap-2 text-xs"
        >
          <EyeOffIcon className="size-3 text-muted-foreground" />
          Hide
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
