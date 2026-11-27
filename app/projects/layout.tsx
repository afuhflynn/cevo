import { NuqsAdapter } from "nuqs/adapters/next/app";

/**
 * Standalone full-width layout for the project workspace. The workspace
 * owns all of its chrome (top bar + outline/canvas/assistant panels) and
 * shares no width with the dashboard sidebar.
 * Auth and onboarding enforcement still apply via `proxy.ts`.
 */
export const instant = false;

export default async function ProjectsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <NuqsAdapter>{children}</NuqsAdapter>;
}
