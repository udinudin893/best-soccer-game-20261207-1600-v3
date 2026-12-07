// Harbor Derby — hand-in program for the make.fun best soccer game bounty.
//
// This program is the entrypoint the grader runs. It does three things:
//   1. Copies the playable game (game/) into the output directory.
//   2. Copies the screenshots (screenshots/) in beside it.
//   3. Builds the dossier from those two trees with the kit library in
//      vendor/makefun-game.ts and writes it as dossier.json.
//
// The grader mounts this repository read-only and offers a writable
// /output; MAKEFUN_OUTPUT_DIR overrides that directory for local runs.
// Standard library only — nothing is installed before this runs.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The dossier limits this bounty states: the game's source text is capped
// at 160 KiB, at most four screenshots of at most 256 KiB each ride along,
// and the game tree itself stays under the gate's file and byte caps.
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots_max: 4,
  screenshots_max_bytes: 262_144,
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

// Where the hand-in goes: the environment variable when a local run sets
// it, the grader's /output otherwise.
function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv !== undefined && fromEnv !== "" ? fromEnv : "/output";
}

// Replace whatever a previous run left at the destination with a fresh
// copy of the source tree, so stale files can never leak into a hand-in.
function copyTree(from: string, to: string): void {
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

// The hand-in itself. The repository root is this file's own directory,
// so the program works whatever the caller's working directory is, and
// the dossier is built from the copies in the output directory — exactly
// the bytes the gate will see.
function main(): void {
  const repoRoot = path.dirname(fileURLToPath(import.meta.url));
  if (!existsSync(path.join(repoRoot, "game", "index.html"))) {
    throw new Error("game/index.html is missing: there is no game to hand in");
  }
  const outDir = outputDirectory();
  mkdirSync(outDir, { recursive: true });

  copyTree(path.join(repoRoot, "game"), path.join(outDir, "game"));
  copyTree(path.join(repoRoot, "screenshots"), path.join(outDir, "screenshots"));

  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(path.join(outDir, "dossier.json"), dossier);
  console.log(
    `harbor-derby: handed in game/, screenshots/ and dossier.json (${dossier.byteLength} bytes) at ${outDir}`,
  );
}

main();
