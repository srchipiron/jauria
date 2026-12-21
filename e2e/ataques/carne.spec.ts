import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 21/12/2026, zona nueva: el carné del club. Cada miembro tiene un enlace secreto (`miembros.carne_token`)
// que sale en el QR; quien lo escanea (`/carne/<token>`, `ver_carne`) ve si es de verdad y si está al día, sin más
// datos. Se intenta leer el enlace de otro, falsificarlo, adivinarlo y seguir usándolo después de irse.

const P = PERSONAS;
const tokenDe = (id: string, club = CLUB) =>
  sql(`select carne_token from public.miembros where club_id = '${club}' and usuario_id = '${id}';`)[0] ?? "";

test.describe("el carné del club", () => {
  test("nadie lee el enlace secreto del carné de otro en la tabla de miembros", async () => {
    for (const papel of ["socio", "junta", "presidencia"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} pide la columna del enlace del carné`, await yo.from("miembros").select("usuario_id, carne_token").eq("club_id", CLUB), { rechazo: true });
      aguanta(`${papel} pide todas las columnas de miembros`, await yo.from("miembros").select("*").eq("club_id", CLUB), { rechazo: true });
      // Filtrar u ordenar por la columna también la deja adivinar letra a letra.
      aguanta(`${papel} filtra por el enlace del carné`, await yo.from("miembros").select("usuario_id").like("carne_token", "a%"), { rechazo: true });
      aguanta(`${papel} ordena por el enlace del carné`, await yo.from("miembros").select("usuario_id").order("carne_token").limit(1), { rechazo: true });
      aguanta(`${papel} pide el enlace por dentro de perfiles`, await yo.from("perfiles").select("id, miembros(carne_token)").limit(5), { bloqueado: true });
    }
    aguanta("visitante pide el enlace del carné", await visitante().from("miembros").select("carne_token"), { bloqueado: true });
  });

  test("el socio no puede ponerse el enlace que quiera (copiar el de otro)", async () => {
    const antes = tokenDe(P.socio.id);
    const ajeno = tokenDe(P.socia.id);
    const yo = await como("socio");
    aguanta("socio se pone el enlace del carné de la socia", await yo.from("miembros").update({ carne_token: ajeno }).eq("usuario_id", P.socio.id).select("usuario_id"), { bloqueado: true });
    aguanta("socio se pone un enlace inventado", await yo.from("miembros").update({ carne_token: "a".repeat(64) }).eq("usuario_id", P.socio.id).select("usuario_id"), { bloqueado: true });
    expect(tokenDe(P.socio.id), "ROTO: el socio ha cambiado el enlace de su carné").toBe(antes);
  });

  test("cada uno saca solo su carné y solo donde es miembro", async () => {
    const anon = await visitante().rpc("mi_carne", { p_club: CLUB });
    expect(anon.error, `ROTO: un visitante saca un enlace de carné (${JSON.stringify(anon.data)})`).not.toBeNull();
    const socio = await (await como("socio")).rpc("mi_carne", { p_club: GRUPO });
    expect(socio.data ?? null, "ROTO: el socio del club saca carné de un grupo donde no está").toBeNull();
    const grupo = await (await como("miembroGrupo")).rpc("mi_carne", { p_club: CLUB });
    expect(grupo.data ?? null, "ROTO: alguien del grupo saca carné del club").toBeNull();
    const propio = await (await como("socio")).rpc("mi_carne", { p_club: CLUB });
    expect(propio.data, "el socio debería sacar el enlace de su carné").toBe(tokenDe(P.socio.id));
  });

  test("lo que enseña el QR no lleva datos de más", async () => {
    const { data, error } = await visitante().rpc("ver_carne", { p_token: tokenDe(P.socio.id) });
    expect(error).toBeNull();
    const fila = ((data ?? []) as Record<string, unknown>[])[0];
    expect(fila, "el carné de verdad debería verse").toBeTruthy();
    for (const campo of ["email", "telefono", "usuario_id", "carne_token", "id", "club_id", "emergencia", "matricula"]) {
      expect(Object.keys(fila ?? {}), `ROTO: el QR del carné enseña «${campo}»`).not.toContain(campo);
    }
    expect(JSON.stringify(fila), "ROTO: el QR del carné enseña el email").not.toContain(P.socio.email);
  });

  test("un enlace parecido, cortado o con trucos no abre ningún carné", async () => {
    const bueno = tokenDe(P.socio.id);
    const intentos = [
      bueno.toUpperCase(),
      bueno.slice(0, 63),
      `${bueno} `,
      ` ${bueno}`,
      `${bueno.slice(0, 63)}%`,
      `${bueno.slice(0, 63)}_`,
      "%".repeat(64),
      `${bueno.slice(0, 32)}' or '1'='1`.padEnd(64, "x"),
      "0".repeat(64),
      "",
    ];
    for (const t of intentos) {
      if (t === bueno) continue;
      aguanta(`visitante abre un carné con «${t.slice(0, 20)}…»`, await visitante().rpc("ver_carne", { p_token: t }), { nada: true });
    }
  });

  test("la página del QR no se rompe ni enseña nada con enlaces raros", async ({ request }) => {
    for (const t of ["..%2F..%2Fetc%2Fpasswd", "%00", "a".repeat(5000), "<script>alert(1)</script>", "0".repeat(64)]) {
      const r = await request.get(`http://localhost:3002/carne/${t}`);
      expect(r.status(), `ROTO: /carne/${t.slice(0, 20)}… da ${r.status()}`).toBeLessThan(500);
      const html = await r.text();
      expect(html, "ROTO: se cuela un script en la página del carné").not.toContain("<script>alert(1)</script>");
    }
    const html = await (await request.get(`http://localhost:3002/carne/${tokenDe(P.socio.id)}`)).text();
    expect(html, "la página del carné de verdad debería decir que es válido").toContain("Carné válido");
    expect(html, "ROTO: la página del carné enseña el email").not.toContain(P.socio.email);
  });

  test("al irse del club, el QR viejo deja de valer", async () => {
    const viejo = tokenDe(P.simpatizante.id);
    try {
      sql(`update public.miembros set activo = false where club_id = '${CLUB}' and usuario_id = '${P.simpatizante.id}';`);
      aguanta("el QR de quien se ha ido sigue abriendo su carné", await visitante().rpc("ver_carne", { p_token: viejo }), { nada: true });
      const suyo = await (await como("simpatizante")).rpc("mi_carne", { p_club: CLUB });
      expect(suyo.data ?? null, "ROTO: quien se ha ido sigue sacando enlace de carné").toBeNull();
    } finally {
      sql(`begin; set local session_replication_role = replica;
        update public.miembros set activo = true where club_id = '${CLUB}' and usuario_id = '${P.simpatizante.id}';
        commit;`);
    }
  });
});
