import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) throw new Error('Set DATABASE_URL_UNPOOLED (preferred) or DATABASE_URL before seeding Neon.');
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });

const vehicles = [
  { id: 'motorcycle', category: 'MOTORCYCLE', displayName: 'Motor', wheelCount: 2, baseConfig: { maxSpeed: 49, acceleration: 18, brakeForce: 25, steering: 1.65, grip: 0.94, mass: 145, stability: 55 } },
  { id: 'car', category: 'CAR', displayName: 'Mobil', wheelCount: 4, baseConfig: { maxSpeed: 54, acceleration: 14, brakeForce: 32, steering: 1.2, grip: 1.08, mass: 1280, stability: 95 } },
  { id: 'bajaj', category: 'BAJAJ', displayName: 'Bajaj', wheelCount: 3, baseConfig: { maxSpeed: 34, acceleration: 9, brakeForce: 20, steering: 1.05, grip: 0.88, mass: 480, stability: 60 } },
];

const skins = [
  ['supra-bapak', 'motorcycle', 'Supra Bapak', 5, 0],
  ['motor-butut', 'motorcycle', 'Motor Butut', 4, 2000],
  ['vario-racing', 'motorcycle', 'Vario Racing', 3, 4000],
  ['mega-beat', 'motorcycle', 'Mega Beat', 2, 7000],
  ['supra-meletup', 'motorcycle', 'Supra Meletup', 1, 12000],
  ['aseli', 'car', 'Aseli', 5, 0],
  ['alphard', 'car', 'Alphard', 4, 2000],
  ['kijang-broken', 'car', 'Kijang Broken', 3, 4000],
  ['car-i-iam', 'car', "Car i i'am", 2, 7000],
  ['mobil-leceng', 'car', 'Mobil Leceng', 1, 12000],
  ['bajaj-sultan', 'bajaj', 'Bajaj Sultan', 5, 0],
  ['bajaj-racing', 'bajaj', 'Bajaj Racing', 4, 2000],
  ['bajaj-sport', 'bajaj', 'Bajaj Sport', 3, 4000],
  ['bajaj-tua', 'bajaj', 'Bajaj Tua', 2, 7000],
  ['bajaj-rongsok', 'bajaj', 'Bajaj Rongsok', 1, 12000],
];

try {
  for (const vehicle of vehicles) {
    await prisma.vehicle.upsert({ where: { id: vehicle.id }, create: vehicle, update: vehicle });
  }
  for (const [id, vehicleId, displayName, tier, unlockPrice] of skins) {
    await prisma.vehicleSkin.upsert({
      where: { id },
      create: { id, vehicleId, displayName, tier, unlockPrice, cosmeticOnly: true, config: { tier, performanceChanges: false } },
      update: { vehicleId, displayName, tier, unlockPrice, cosmeticOnly: true, config: { tier, performanceChanges: false } },
    });
  }
  console.log(`Seeded ${vehicles.length} vehicle classes and ${skins.length} cosmetic skins.`);
} finally {
  await prisma.$disconnect();
}
