import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';

declare global {
  // Reuse a client across warm Vercel Function invocations in the same instance.
  // eslint-disable-next-line no-var
  var vr1Prisma: PrismaClient | undefined;
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is missing. Connect Neon to this Vercel project.');
  const adapter = new PrismaNeon({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

let localClient: PrismaClient | undefined;
export function getPrisma(): PrismaClient {
  if (process.env.NODE_ENV === 'production') return (globalThis.vr1Prisma ??= createPrismaClient());
  return (localClient ??= (globalThis.vr1Prisma ??= createPrismaClient()));
}
