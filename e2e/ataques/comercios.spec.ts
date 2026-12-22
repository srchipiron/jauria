import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 22/12/2026, zona nueva: los descuentos con el carné (comercios amigos del club). Los lleva quien publica
// noticias o administra; los públicos salen en la web del club y los demás solo los ve la gente de dentro.

const MARCA = "Ataque comercio";

test.describe("descuentos con el carné", () => {
  let publico = "";
  let interno = "";
  test.beforeAll(() => {
    sql(`delete from public.comercios where nombre like '${MARCA}%';`);
    publico = sql(`insert into public.comercios (club_id, nombre, publico, descuento) values ('${CLUB}', '${MARCA} público', true, '10 %') returning id;`)[0] ?? "";
    interno = sql(`insert into public.comercios (club_id, nombre, publico, descuento) values ('${CLUB}', '${MARCA} solo socios', false, '20 %') returning id;`)[0] ?? "";
  });
  test.afterAll(() => {
    sql(`delete from public.comercios where nombre like '${MARCA}%';`);
  });

  test("quien no lleva el club no añade, cambia ni quita descuentos", async () => {
    for (const papel of ["socio", "aspirante", "simpatizante", "miembroGrupo", "loLleva"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} añade un descuento al club`, await yo.from("comercios").insert({ club_id: CLUB, nombre: `${MARCA} colado` }).select("id"), { bloqueado: true });
      aguanta(`${papel} cambia el descuento`, await yo.from("comercios").update({ descuento: "100 %" }).eq("id", publico).select("id"), { bloqueado: true });
      aguanta(`${papel} quita el descuento`, await yo.from("comercios").delete().eq("id", publico).select("id"), { bloqueado: true });
    }
    expect(sql(`select descuento from public.comercios where id = '${publico}';`)[0], "ROTO: alguien de fuera de la junta ha cambiado un descuento").toBe("10 %");
  });

  test("la junta no se lleva un descuento a otro club ni lo mete en otro", async () => {
    const junta = await como("junta");
    aguanta("la junta pasa un descuento al grupo", await junta.from("comercios").update({ club_id: GRUPO }).eq("id", publico).select("id"), { bloqueado: true });
    aguanta("la junta añade un descuento al grupo", await junta.from("comercios").insert({ club_id: GRUPO, nombre: `${MARCA} en el grupo` }).select("id"), { bloqueado: true });
    aguanta("la junta pone de logo una imagen del grupo", await junta.from("comercios").update({ logo_ruta: `${GRUPO}/logo.webp` }).eq("id", publico).select("id"), { rechazo: true, hint: "JAU050" });
    aguanta("la junta pone un enlace que no es https", await junta.from("comercios").update({ enlace: "javascript:alert(1)" }).eq("id", publico).select("id"), { rechazo: true });
    // El cambio «sale bien», pero la base de datos deja quién lo creó y cuándo como estaban.
    await junta.from("comercios").update({ creado_por: null, creado_en: "2000-01-01" }).eq("id", publico);
    expect(sql(`select extract(year from creado_en)::int from public.comercios where id = '${publico}';`)[0], "ROTO: la junta ha cambiado la fecha de alta de un descuento").not.toBe("2000");
  });

  test("los descuentos solo para socios no se ven desde fuera", async () => {
    aguanta("visitante ve un descuento solo para socios", await visitante().from("comercios").select("id").eq("id", interno), { nada: true });
    aguanta("alguien del grupo ve un descuento solo para socios del club", await (await como("miembroGrupo")).from("comercios").select("id").eq("id", interno), { nada: true });
    aguanta("visitante ve quién apuntó el descuento", await visitante().from("comercios").select("creado_por").eq("id", publico), { rechazo: true });
    const { data } = await visitante().from("comercios").select("id").eq("id", publico);
    expect((data ?? []).length, "el descuento público debería verse en la web").toBe(1);
  });
});
