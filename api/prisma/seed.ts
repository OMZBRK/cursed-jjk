import { PrismaClient } from '@prisma/client';

/**
 * Idempotent dev seed: one patch note and the current rules.
 * Safe to run any number of times (`pnpm seed` or `prisma db seed`).
 */
const prisma = new PrismaClient();

const PATCH_NOTE = {
  version: '0.1.0',
  title: 'Pre-production — launcher v0.1',
  pinned: true,
  content: `# Pre-production

Welcome to **Cursed Floors**, a permadeath Jujutsu Kaisen MMORPG.

This is the very first pre-production build of the launcher.

## What works
- Microsoft sign-in (Minecraft: Java Edition required)
- Discord account linking
- Live server status
- Patch notes and server rules
- Automatic game file download with integrity checks

## Coming next
- Floors, cursed techniques and progression
- Public test sessions`,
};

const RULES = {
  version: '0.1.0',
  content: `# Cursed Floors — Server Rules

These rules apply on the Minecraft server, in the launcher and on our Discord.
Breaking them can lead to a warning, a temporary ban or a permanent ban.

## 1. Permadeath is final
Death is permanent. A dead character is gone for good: no rollbacks and no refunds for
deaths caused by your own play, other players or server events. Only deaths caused by a
confirmed server bug may be reviewed by staff.

## 2. No cheating
No hacked clients, x-ray, macros, auto-clickers, duplication glitches or any other unfair
advantage. Exploiting a bug instead of reporting it counts as cheating.

## 3. Respect others
No harassment, hate speech, discrimination, threats or doxxing. Keep chat civil and
follow staff instructions.

## 4. No real-money trading
Selling or buying in-game items, currency, characters or accounts for real money or
anything outside the game is forbidden.

## 5. One account per player
Alternate accounts used to dodge bans or permadeath are not allowed.

*Placeholder rules — subject to change before launch.*`,
};

async function seedPatchNote(): Promise<void> {
  const existing = await prisma.patchNote.findFirst({
    where: { version: PATCH_NOTE.version },
    select: { id: true },
  });
  if (existing) {
    console.log(`Patch note ${PATCH_NOTE.version} already present.`);
    return;
  }
  await prisma.patchNote.create({ data: PATCH_NOTE });
  console.log(`Seeded patch note ${PATCH_NOTE.version}.`);
}

async function seedRules(): Promise<void> {
  await prisma.$transaction([
    prisma.rules.updateMany({
      where: { isCurrent: true, NOT: { version: RULES.version } },
      data: { isCurrent: false },
    }),
    prisma.rules.upsert({
      where: { version: RULES.version },
      create: { ...RULES, isCurrent: true },
      update: { content: RULES.content, isCurrent: true },
    }),
  ]);
  console.log(`Seeded rules ${RULES.version} (current).`);
}

async function main(): Promise<void> {
  await seedPatchNote();
  await seedRules();
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
