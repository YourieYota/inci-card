import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { resolvePermissions } from "@/lib/permissions";

async function rolePermissions(role: string) {
  const dbRole = await prisma.customRole.findUnique({ where: { slug: role }, select: { permissions: true } });
  return resolvePermissions(role, dbRole?.permissions);
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "admin@imprimerie.fr" },
        password: { label: "Mot de passe", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        // Accept the email or the login, ignoring case and surrounding spaces
        const identifier = credentials.email.trim();
        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { email: { equals: identifier, mode: 'insensitive' } },
              { login: { equals: identifier, mode: 'insensitive' } }
            ]
          }
        });

        if (!user) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.passwordHash);

        if (!isPasswordValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.name = user.name;
        token.email = user.email;
        token.permissions = await rolePermissions(user.role);
      } else if (token.sub) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.sub },
            select: { role: true, name: true, email: true }
          });
          if (!dbUser) {
            // Account deleted: drop the session instead of keeping its old role until expiry.
            return {};
          }
          token.role = dbUser.role;
          token.name = dbUser.name;
          token.email = dbUser.email;
          token.permissions = await rolePermissions(dbUser.role);
        } catch (err) {
          console.warn("Database offline during jwt verification, retaining current session token:", err);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        session.user.role = token.role as string;
        session.user.permissions = token.permissions;
        session.user.name = token.name as string;
        session.user.email = token.email as string;
      }
      return session;
    }
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours — auto-logout after 8h of inactivity
  },
  jwt: {
    maxAge: 8 * 60 * 60, // 8 hours — JWT token expires after 8h
  },
  secret: process.env.NEXTAUTH_SECRET,
};
