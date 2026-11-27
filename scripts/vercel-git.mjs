// «Ignored Build Step» de Vercel (ignoreCommand en vercel.json): decide si Vercel publica por su cuenta al subir a GitHub.
// Salir con 0 = no publicar; con 1 = publicar.
//
// Si el proyecto de Vercel tiene la variable PUBLICA_GITHUB=1, las ramas `desarrollo` y `main` no se publican al subir:
// las publica .github/workflows/publicar.yml después de pasar las comprobaciones y aplicar las migraciones (con «En boxes»
// si hace falta). Sin esa variable, todo sigue como siempre: Vercel publica cada subida.
const rama = process.env.VERCEL_GIT_COMMIT_REF ?? "";
// Lo manda publicar.yml (vercel deploy --build-env PUBLICA_DESDE_GITHUB=1): esa sí hay que construirla.
if (process.env.PUBLICA_DESDE_GITHUB === "1") {
  console.log("Publicación pedida por GitHub tras las comprobaciones: Vercel la construye.");
  process.exit(1);
}
if (process.env.PUBLICA_GITHUB === "1" && (rama === "desarrollo" || rama === "main")) {
  console.log(`Rama ${rama}: la publica GitHub tras las comprobaciones (PUBLICA_GITHUB=1). Vercel no la construye ahora.`);
  process.exit(0);
}
console.log(`Rama ${rama || "?"}: Vercel la publica.`);
process.exit(1);
