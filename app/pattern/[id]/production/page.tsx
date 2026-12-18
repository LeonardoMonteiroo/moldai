import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ProductionWorkspaceView } from "@/components/production/ProductionWorkspaceView";
import { loadProductionWorkspace } from "@/lib/db/pattern";
import { getUserById } from "@/lib/db/users";

export default async function ProductionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) redirect("/login");
  if (!(await getUserById(session.user.id))) redirect("/login");
  const { id } = await params;
  const workspace = await loadProductionWorkspace(id, session.user.id);
  if (!workspace) redirect("/?missing=pattern");
  return (
    <ProductionWorkspaceView
      initial={workspace}
      userEmail={session.user.email}
    />
  );
}
