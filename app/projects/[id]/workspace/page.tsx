import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceClient } from "@/components/workspace/workspace-client";
import { requireUser } from "@/lib/auth-helpers";
import { db } from "@/lib/prisma";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const project = await db.orm.public.Project.where({ id }).first();
  if (!project) notFound();
  const isOwner = project.userId === user.id;
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  if (!isOwner && !isAdmin) notFound();

  const initial =
    (user.name ?? user.email ?? "C").trim().charAt(0).toUpperCase() || "C";

  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3 p-6">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <WorkspaceClient
        projectId={id}
        projectTitle={project.title}
        userInitial={initial}
        initialReadOnly={!isOwner}
      />
    </Suspense>
  );
}
