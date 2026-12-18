// House of Embers — entry program (Node 22, standard library only).
//
// The grader runs this file twice in a fresh container with the
// repository read-only at /bot and a writable /output. It copies the
// playable game and its screenshots across, then writes the dossier
// the judge reads, using the kit's own buildDossier so the bytes match
// what the gate recomputes. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output, which is how the game is checked locally.
//
// The game itself is static files under game/ — open game/index.html
// in a browser and it plays offline, no build step, no network.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier caps this competition grades under: at most 4 screenshots
// of 256 KiB each, and a dossier text budget the judge view is cut from.
const DOSSIER_CAPS = {
  text_max_bytes: 1_500_000,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
};

function copyTree(name: string): void {
  cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `House of Embers: game/ and screenshots/ copied to ${outputDir}, ` +
      `dossier.json written (${dossier.length} bytes).`,
  );
}

main();
