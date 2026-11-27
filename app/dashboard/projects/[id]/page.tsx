import { redirect } from "next/navigation";

/**
 * The standalone project overview page was removed: every project entry
 * point links straight into the standalone workspace at
 * `/projects/[id]/workspace`. This route stays as a redirect so old
 * bookmarks and shared links keep working.
 */
export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/projects/${id}/workspace`);
}
