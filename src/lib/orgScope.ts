import type { AuthenticatedContext } from "@/lib/auth/session";

/**
 * Which organisation's records a signed-in user works with:
 * undefined = all (super admin), "" = none, otherwise the agency admin's id.
 * Staff belong to the admin who created them.
 */
export function resolveOrgAdminId(auth: Pick<AuthenticatedContext, "user" | "role">): string | undefined {
  if (auth.role.slug === "super_admin") return undefined;
  if (auth.role.slug === "admin") return String(auth.user._id);
  const parent: any = (auth.user as any).parentAdminId;
  return parent ? String(parent._id ?? parent) : "";
}
