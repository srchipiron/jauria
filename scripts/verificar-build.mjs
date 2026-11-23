// Construye la versión publicable en una carpeta aparte (.next-verificar) para comprobar que no falla
// sin parar `npm run dev`, que usa .next. Uso: npm run verificar:build
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

// Next añade la carpeta nueva a tsconfig.json al construir: se deja como estaba.
const tsconfig = readFileSync("tsconfig.json", "utf8");
const resultado = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NEXT_DIST_DIR: ".next-verificar" },
});
if (readFileSync("tsconfig.json", "utf8") !== tsconfig) writeFileSync("tsconfig.json", tsconfig);
process.exit(resultado.status ?? 1);
