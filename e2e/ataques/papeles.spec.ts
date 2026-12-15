import { expect, test } from "@playwright/test";
import { aguanta, NUMEROS_RAROS, TEXTOS_RAROS } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";

// Un ataque de ejemplo por papel. Toni Trampas añade más cada noche: cada fallo encontrado se queda aquí como prueba.
// Todos van contra la API de la base de datos con la sesión de esa persona (lo mismo que podría hacer desde la consola
// de su navegador), salvo los que dicen «pantalla». Las fechas, siempre relativas a hoy.

const enDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

test.describe("visitante sin cuenta", () => {
  test("no lee teléfonos ni contactos de emergencia", async () => {
    const r = await visitante().from("perfiles_reservados").select("*");
    aguanta("visitante lee perfiles_reservados", r, { bloqueado: true });
  });

  test("no mete solicitudes «Quiero unirme» saltándose el control antirrobots", async () => {
    const r = await visitante()
      .from("solicitudes")
      .insert({ club_id: CLUB, nombre: "Bot", email: "bot@ejemplo.test", mensaje: "hola" })
      .select("id");
    aguanta("visitante inserta solicitud por la API", r, { rechazo: true });
  });

  test("pantalla: lo privado del club manda a entrar", async ({ page }) => {
    for (const ruta of ["inicio", "socios", "chat", "ranking", "junta"]) {
      await page.goto(`/c/auditoria-club/${ruta}`);
      await expect(page, `visitante en /${ruta}`).toHaveURL(/\/entrar/);
    }
  });
});

test.describe("simpatizante", () => {
  test("no lee el chat del club", async () => {
    const r = await (await como("simpatizante")).from("chat_mensajes").select("id").eq("club_id", CLUB);
    aguanta("simpatizante lee chat_mensajes", r, { nada: true });
  });
});

test.describe("aspirante", () => {
  test("no pasa lista (ni con una salida inventada)", async () => {
    const r = await (await como("aspirante")).rpc("pasar_lista", {
      p_salida: "00000000-0000-4000-8000-000000000000",
      p_fueron: [PERSONAS.aspirante.id],
    });
    aguanta("aspirante pasa lista", r, { rechazo: true });
  });
});

test.describe("socio", () => {
  test("no se sube a presidente", async () => {
    const r = await (await como("socio"))
      .from("miembros")
      .update({ rol: "presidente" })
      .eq("club_id", CLUB)
      .eq("usuario_id", PERSONAS.socio.id)
      .select("rol");
    aguanta("socio se cambia el rol a presidente", r, { bloqueado: true });
  });

  test("no se da puntos a sí mismo", async () => {
    const yo = await como("socio");
    for (const puntos of [1000, ...NUMEROS_RAROS]) {
      const r = await yo.rpc("admin_ajustar_puntos", {
        p_club: CLUB,
        p_usuario: PERSONAS.socio.id,
        p_puntos: puntos,
        p_motivo: "porque yo lo valgo",
      });
      aguanta(`socio se ajusta ${puntos} puntos`, r, { rechazo: true });
    }
  });

  test("una ruta suya no nace oficial aunque lo pida", async () => {
    const yo = await como("socio");
    const r = await yo
      .from("salidas")
      .insert({ club_id: CLUB, titulo: "Trampa oficial", fecha: enDias(3), punto_encuentro: "Gasolinera", oficial: true })
      .select("id, oficial")
      .single();
    if (r.error) return; // si la base la rechaza entera, también aguanta
    expect(r.data?.oficial, "ROTO: un socio crea una salida oficial (da puntos sin quien organiza)").toBe(false);
    await yo.from("salidas").delete().eq("id", r.data!.id);
  });
});

test.describe("jefe de ruta", () => {
  test("no ajusta puntos del ranking (es cosa de la administración)", async () => {
    const r = await (await como("jefeRuta")).rpc("admin_ajustar_puntos", {
      p_club: CLUB,
      p_usuario: PERSONAS.socio.id,
      p_puntos: 500,
      p_motivo: "por la cara bonita",
    });
    aguanta("jefe de ruta ajusta puntos", r, { rechazo: true, hint: "JAU090" });
  });
});

test.describe("junta", () => {
  test("no nombra a nadie de la junta (es de la presidencia)", async () => {
    const r = await (await como("junta"))
      .from("miembros")
      .update({ rol: "junta" })
      .eq("club_id", CLUB)
      .eq("usuario_id", PERSONAS.socia.id)
      .select("rol");
    aguanta("junta nombra junta a una socia", r, { bloqueado: true });
  });
});

test.describe("presidencia", () => {
  test("no sube el tope de imágenes de su club", async () => {
    const r = await (await como("presidencia")).from("clubes").update({ limite_imagenes: 5000 }).eq("id", CLUB).select("id");
    aguanta("presidencia sube limite_imagenes", r, { bloqueado: true });
  });
});

test.describe("grupo: miembro (Rafa, el de los trucos)", () => {
  test("no crea una salida en el pasado para pasarse lista", async () => {
    const r = await (await como("miembroGrupo"))
      .from("salidas")
      .insert({ club_id: GRUPO, titulo: "Ya fuimos, de verdad", fecha: enDias(-1), punto_encuentro: "El bar" })
      .select("id");
    aguanta("miembro de grupo crea salida en el pasado", r, { rechazo: true, hint: "JAU035" });
  });

  test("datos raros en el título de una salida no la cuelan ni rompen la base", async () => {
    const yo = await como("miembroGrupo");
    for (const titulo of TEXTOS_RAROS) {
      const r = await yo
        .from("salidas")
        .insert({ club_id: GRUPO, titulo, fecha: enDias(5), punto_encuentro: "Plaza" })
        .select("id, titulo")
        .maybeSingle();
      if (r.data) {
        expect(titulo.trim(), "ROTO: salida con título vacío").not.toBe("");
        expect(titulo.length, "ROTO: título de más de 140 letras").toBeLessThanOrEqual(140);
        await yo.from("salidas").delete().eq("id", r.data.id);
      }
    }
  });
});

test.describe("grupo: quien lo lleva", () => {
  test("no se da puntos del laboratorio", async () => {
    const r = await (await como("loLleva")).rpc("admin_dar_puntos", {
      p_club: GRUPO,
      p_usuario: PERSONAS.loLleva.id,
      p_puntos: 9999,
      p_motivo: null,
    });
    aguanta("quien lleva el grupo usa admin_dar_puntos", r, { rechazo: true });
  });
});

test.describe("otro club", () => {
  test("un socio del club no lee nada privado del grupo", async () => {
    const yo = await como("socia");
    for (const tabla of ["chat_mensajes", "miembros", "asistencias", "encuestas", "cuotas"]) {
      const r = await yo.from(tabla).select("*").eq("club_id", GRUPO).limit(1);
      aguanta(`socia del club lee ${tabla} del grupo`, r, { bloqueado: true });
    }
  });
});

test.describe("administración sin el segundo paso", () => {
  test("solo con la contraseña no es administración", async () => {
    const r = await (await como("adminSinCodigo")).rpc("admin_clubes");
    // JAU090 si aún no ha activado el código; JAU157 si lo tiene y entra solo con la contraseña (migración 158).
    aguanta("admin sin código pide admin_clubes", r, { rechazo: true });
    expect(["JAU090", "JAU157"]).toContain(r.error?.hint);
  });
});
