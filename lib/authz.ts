// Server-side access control for server actions and API routes.
// Server actions are public HTTP endpoints (callable from any page, logged in or not),
// so every exported action must check the caller itself: the proxy and the menu are not enough.
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { SYSTEM_ROLES, type PermissionKey } from '@/lib/permissions';

export type AuthUser = { email: string; name?: string | null; role: string };

export async function requireUser(): Promise<AuthUser> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { email?: string | null; name?: string | null; role?: string } | undefined;
  if (!user?.email || !user.role) {
    throw new Error('Non autorisé : votre session a expiré, veuillez vous reconnecter.');
  }
  return { email: user.email, name: user.name, role: user.role };
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role.toUpperCase() !== 'ADMIN') {
    throw new Error('Accès refusé : action réservée aux administrateurs.');
  }
  return user;
}

// Passes when the caller's role grants at least one of `keys` (or `system`). ADMIN always passes.
export async function requirePermission(...keys: PermissionKey[]): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role.toUpperCase() === 'ADMIN') return user;
  const dbRole = await prisma.customRole.findUnique({ where: { slug: user.role }, select: { permissions: true } });
  // System roles may not be seeded yet: fall back to their built-in defaults.
  const perms = (dbRole?.permissions ?? SYSTEM_ROLES.find(r => r.slug === user.role)?.permissions ?? {}) as Record<string, boolean>;
  if (perms.system || keys.some(k => perms[k])) return user;
  throw new Error("Accès refusé : votre rôle n'a pas la permission nécessaire pour cette action.");
}
