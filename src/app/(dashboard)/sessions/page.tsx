"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  PlayIcon,
  Delete01Icon,
  CheckmarkCircle01Icon,
  Clock01Icon,
  Cancel01Icon,
  Mic01Icon,
  SparklesIcon,
  EyeIcon,
  ListViewIcon,
} from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from "@/components/ui/card";

import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";

import { getAllSessions, deleteSession, type SessionRecord, type SessionStatus } from "@/lib/sessions-registry";
import { cn } from "@/lib/utils";

// ─── Status config ─────────────────────────────────────────────────────────────

const STATUS_META: Record<SessionStatus, { label: string; icon: any; className: string }> = {
  pending: {
    label: "Pending",
    icon: Clock01Icon,
    className: "border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/10",
  },
  active: {
    label: "Active",
    icon: Mic01Icon,
    className: "border-primary/30 bg-primary/10 text-primary hover:bg-primary/10",
  },
  completed: {
    label: "Completed",
    icon: CheckmarkCircle01Icon,
    className: "border-[#00D4AA]/30 bg-[#00D4AA]/10 text-[#00D4AA] hover:bg-[#00D4AA]/10",
  },
  abandoned: {
    label: "Abandoned",
    icon: Cancel01Icon,
    className: "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/10",
  },
};

function StatusBadge({ status }: { status: SessionStatus }) {
  const { label, icon, className } = STATUS_META[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 text-xs", className)}>
      <HugeiconsIcon icon={icon} className="size-3" />
      {label}
    </Badge>
  );
}

function DifficultyLabel({ value }: { value: string }) {
  const color =
    value === "Hard"         ? "text-destructive" :
    value === "Intermediate" ? "text-amber-500"   :
                               "text-[#00D4AA]";
  return <span className={cn("text-xs capitalize font-medium", color)}>{value || "—"}</span>;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return (
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
    " · " +
    d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
  );
}

// ─── Column definitions ────────────────────────────────────────────────────────

function useColumns(
  onResume: (id: string) => void,
  onView: (id: string) => void,
  onDelete: (id: string) => void,
  deletingId: string | null
): ColumnDef<SessionRecord>[] {
  return [
    {
      id: "role",
      accessorKey: "role",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Role" />,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-medium text-foreground truncate max-w-[200px] text-sm">
            {row.original.role || "—"}
          </span>
          <span className="text-[11px] text-muted-foreground font-mono">
            {row.original.seniority} · {row.original.sessionId.slice(0, 8)}
          </span>
        </div>
      ),
      filterFn: (row, _id, value) =>
        row.original.role?.toLowerCase().includes((value as string).toLowerCase()) ?? false,
    },
    {
      id: "interviewType",
      accessorKey: "interviewType",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground capitalize">
          {row.original.interviewType || "—"}
        </span>
      ),
      filterFn: (row, _id, values) =>
        (values as string[]).includes(row.original.interviewType),
    },
    {
      id: "difficulty",
      accessorKey: "difficulty",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Difficulty" />,
      cell: ({ row }) => <DifficultyLabel value={row.original.difficulty} />,
      filterFn: (row, _id, values) =>
        (values as string[]).includes(row.original.difficulty),
    },
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
      filterFn: (row, _id, values) =>
        (values as string[]).includes(row.original.status),
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Created" />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const s = row.original;
        const isDeleting = deletingId === s.sessionId;
        return (
          <div className="flex items-center justify-end gap-2">
            {(s.status === "pending" || s.status === "active") && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onResume(s.sessionId)}
                className="gap-1.5 h-7 px-2.5 text-xs text-primary border-primary/30 hover:bg-primary/10 hover:text-primary"
              >
                <HugeiconsIcon icon={PlayIcon} className="size-3" />
                {s.status === "pending" ? "Start" : "Resume"}
              </Button>
            )}
            {s.status === "completed" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onView(s.sessionId)}
                className="gap-1.5 h-7 px-2.5 text-xs text-[#00D4AA] border-[#00D4AA]/30 hover:bg-[#00D4AA]/10 hover:text-[#00D4AA]"
              >
                <HugeiconsIcon icon={EyeIcon} className="size-3" />
                View
              </Button>
            )}
            <Button
              size="icon-sm"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => onDelete(s.sessionId)}
              className={cn("transition-opacity", isDeleting && "opacity-0")}
            >
              <HugeiconsIcon icon={Delete01Icon} className="size-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];
}

// ─── Faceted filter options ────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { label: "Pending",   value: "pending" },
  { label: "Active",    value: "active" },
  { label: "Completed", value: "completed" },
  { label: "Abandoned", value: "abandoned" },
];

const TYPE_OPTIONS = [
  { label: "Behavioral", value: "behavioral" },
  { label: "Technical",  value: "technical" },
  { label: "Mixed",      value: "mixed" },
];

const DIFFICULTY_OPTIONS = [
  { label: "Easy",         value: "Easy" },
  { label: "Intermediate", value: "Intermediate" },
  { label: "Hard",         value: "Hard" },
];

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function SessionsPage() {
  const router = useRouter();
  const [sessions, setSessions]     = useState<SessionRecord[]>([]);
  const [mounted, setMounted]       = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setSessions(getAllSessions());
    setMounted(true);
  }, []);

  const handleDelete = useCallback((id: string) => {
    setDeletingId(id);
    setTimeout(() => {
      deleteSession(id);
      setSessions(getAllSessions());
      setDeletingId(null);
    }, 250);
  }, []);

  const handleResume = useCallback((id: string) => router.push(`/interview/${id}`), [router]);
  const handleView   = useCallback((id: string) => router.push(`/reflection?session=${id}`), [router]);
  const handleNew    = useCallback(() => router.push("/interview"), [router]);

  const columns = useColumns(handleResume, handleView, handleDelete, deletingId);

  return (
    <div className="flex flex-col gap-6">

      {/* ── Header ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 border border-primary/15">
              <HugeiconsIcon icon={ListViewIcon} className="size-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold">Interview Sessions</CardTitle>
              <CardDescription>
                All sessions — search, filter, sort, and manage from here.
              </CardDescription>
            </div>
          </div>
          <CardAction>
            <Button size="sm" onClick={handleNew} className="gap-1.5">
              <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
              New Interview
            </Button>
          </CardAction>
        </CardHeader>
      </Card>

      {/* ── DataTable ── */}
      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <DataTable
            columns={columns}
            data={sessions}
            loading={!mounted}
            filterColumn="role"
            filterPlaceholder="Search by role…"
            facetedFilters={[
              { column: "status",        title: "Status",     options: STATUS_OPTIONS },
              { column: "interviewType", title: "Type",       options: TYPE_OPTIONS },
              { column: "difficulty",    title: "Difficulty", options: DIFFICULTY_OPTIONS },
            ]}
            pageSize={10}
            emptyState={
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <div className="rounded-full bg-muted p-4">
                  <HugeiconsIcon icon={Mic01Icon} className="size-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">No sessions found.</p>
                <Button size="sm" onClick={handleNew} className="mt-1 gap-1.5">
                  <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
                  Start Interview
                </Button>
              </div>
            }
          />
        </CardContent>
      </Card>

    </div>
  );
}
