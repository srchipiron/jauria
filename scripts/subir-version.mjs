#!/usr/bin/env node
// Pone la misma versión en package.json y package-lock.json y mira que las novedades cuadren.
//   node scripts/subir-version.mjs 0.89.77      la pone
//   node scripts/subir-version.mjs --comprobar  solo mira (sale con 1 si algo no cuadra)
// La versión libre la dice `node scripts/numeros-libres.mjs`.
import { readFileSync, writeFileSync } from "node:fs";

const arg = process.argv[2] ?? "";
const leer = (f) => readFileSync(f, "utf8");
const paquete = leer("package.json");
const actual = JSON.parse(paquete).version;

if (arg !== "--comprobar") {
  if (!/^\d+\.\d+\.\d+$/.test(arg)) {
    console.error("Uso: node scripts/subir-version.mjs <0.0.0> | --comprobar");
    process.exit(2);
  }
  const cambiar = (fichero, texto, veces) => {
    let hechas = 0;
    const nuevo = texto.replace(/"version": "[^"]+"/g, (m) => (hechas++ < veces ? `"version": "${arg}"` : m));
    writeFileSync(fichero, nuevo);
  };
  cambiar("package.json", paquete, 1);
  cambiar("package-lock.json", leer("package-lock.json"), 2); // la del proyecto sale dos veces, las primeras
  console.log(`Versión ${actual} → ${arg}.`);
}

const version = JSON.parse(leer("package.json")).version;
const candado = JSON.parse(leer("package-lock.json"));
const novedades = leer("lib/novedades.ts");
const lista = novedades.slice(novedades.indexOf("export const NOVEDADES"), novedades.indexOf("export const RESUMEN"));
const entradas = [...lista.matchAll(/^\s*version: "([^"]+)"/gm)].map((m) => m[1]);
const fallos = [];
if (candado.version !== version || candado.packages[""].version !== version) fallos.push(`package-lock.json no dice ${version}`);
if (entradas[0] !== version) fallos.push(`la primera novedad de lib/novedades.ts es la ${entradas[0]}, no la ${version}`);
if (entradas.length > 3) fallos.push(`hay ${entradas.length} novedades: como mucho 3 (la ${entradas.at(-1)}, a RESUMEN si se nota)`);
if (fallos.length) {
  console.log(`Falta: ${fallos.join("; ")}.`);
  process.exitCode = 1;
} else console.log(`Todo cuadra en la ${version}.`);
