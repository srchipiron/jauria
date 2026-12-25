// Cada correo de Jauría con datos de ejemplo (ficticios), para verlos en la galería de la administración
// (/admin/correos) y mandarse una prueba. Usa los mismos textos que los envíos de verdad (contenidos.ts).

import * as C from "./contenidos";
import { PLANTILLAS_CUENTA } from "./cuenta";
import type { Correo } from "./diseno";

/** Las plantillas de la cuenta con las llaves de Supabase rellenas con valores de ejemplo. */
function rellenar(correo: Correo, sitio: string): Correo {
  const texto = JSON.stringify(correo)
    .replaceAll("{{ .SiteURL }}", sitio)
    .replaceAll("{{ .Email }}", "tu@email.com")
    .replaceAll("{{ .NewEmail }}", "nuevo@email.com")
    .replaceAll("{{ .TokenHash }}", "ejemplo")
    .replaceAll("{{ .Token }}", "482913");
  return { ...(JSON.parse(texto) as Correo), sinEscapar: false };
}

export type Muestra = { clave: string; nombre: string; cuando: string; asunto: string; correo: Correo };

export function muestrasDeCorreo(sitio: string): Muestra[] {
  const club: C.ClubEnCorreo = {
    nombre: "Motoclub Viento Sur",
    slug: "demo",
    color: "#f97316",
    logo: null,
    tipo: "club",
    redes: [
      { texto: "Instagram", url: "https://instagram.com/jauriamoto" },
      { texto: "Web", url: `${sitio}/c/demo` },
    ],
  };
  const grupo: C.ClubEnCorreo = { nombre: "Los del Domingo", slug: "demo", color: "#0ea5e9", logo: null, tipo: "grupo" };
  const manana = new Date(Date.now() + 24 * 3600_000);
  manana.setUTCHours(7, 30, 0, 0);
  const salida: C.SalidaEnCorreo = {
    id: "00000000-0000-4000-8000-000000000000",
    titulo: "Ruta de los pueblos blancos",
    fecha: new Date(Date.now() + 6 * 24 * 3600_000).toISOString(),
    punto_encuentro: "Gasolinera de la rotonda de entrada a Berja",
    encuentro_lat: 36.846,
    encuentro_lon: -2.948,
    ruta_km: 190,
    plazas: 20,
    apuntados: 7,
    gente: { nombres: ["Martuki", "Paco", "El Presi", "Lucía", "Andrés", "Nuria", "Toni"], total: 7 },
  };
  const baja = `${sitio}/correo/baja/ejemplo?tipo=salidas`;
  const m = (clave: string, nombre: string, cuando: string, c: C.Contenido): Muestra => ({ clave, nombre, cuando, ...c });

  return [
    m("invitacion", "Invitación", "La junta invita a alguien poniendo su email.", C.invitacion({
      sitio, club, nombre: "Carmen", rol: "socio", quienInvita: "El Presi", enlace: `${sitio}/c/demo/unirse/ejemplo`, caduca: new Date(Date.now() + 14 * 24 * 3600_000).toISOString(),
    })),
    m("bienvenida", "Bienvenida", "Alguien entra en un club o grupo (invitación o enlace abierto).", C.bienvenida({ sitio, club: grupo, nombre: "Wolf", baja })),
    m("pasa_a_socio", "Ya es de pleno derecho", "La junta hace socio a un simpatizante o a un aspirante.", C.pasaASocio({ sitio, club, nombre: "Carmen", baja })),
    m("club_revisado", "Club o grupo revisado", "La administración da por bueno un club o grupo creado desde «Crea tu club».", C.clubRevisado({ sitio, club: grupo, nombre: "Wolf", baja })),
    m("salida_nueva", "Salida nueva", "Se crea una salida oficial: a toda la gente del club que lo quiera.", C.salidaNueva({ sitio, club, salida, nombre: "Carmen", baja })),
    m("recordatorio", "Recordatorio del día antes", "La tarde antes de cada salida, a quien va.", C.recordatorio({
      sitio, club, salida: { ...salida, fecha: manana.toISOString() }, nombre: "Carmen", conRadio: true, baja,
    })),
    m("recordatorio_lluvia", "Recordatorio con mal tiempo", "El mismo, cuando la previsión trae lluvia, tormenta, viento, frío, nieve o niebla en la ruta.", C.recordatorio({
      sitio, club, salida: { ...salida, fecha: manana.toISOString() }, nombre: "Carmen", conRadio: false, baja,
      tiempo: [
        { tipo: "lluvia", texto: "Puede llover pasado Ugíjar, sobre las 12:30 (60 %): lleva el traje de agua." },
        { tipo: "viento", texto: "Rachas de 55 km/h en el puerto de la Ragua: cuidado en puentes y al adelantar camiones." },
      ],
    })),
    m("recordatorio_fuera", "Recordatorio a quien viene de fuera", "El mismo, para quien se inscribió desde otro club o sin cuenta.", C.recordatorio({
      sitio, club, salida: { ...salida, fecha: manana.toISOString() }, nombre: "Lola", conRadio: false, deFuera: true,
    })),
    m("confirmar_correo", "Confirma tu correo", "Alguien entra por el enlace abierto o con una invitación sin email: hasta que confirme, no le llega nada más.", C.confirmarCorreo({
      sitio, club, nombre: "Carmen", enlace: `${sitio}/correo/confirmar/ejemplo`,
    })),
    m("arranque", "Pon en marcha tu club", "A quien creó un club o grupo hace 3 días (y otra vez a los 10) si aún no ha arrancado y no ha vuelto a entrar.", C.arranqueDelClub({
      sitio, club, nombre: "Ramón", vez: 1, gente: 1, salidas: 0, baja,
    })),
    m("sin_punto", "Falta el punto en el mapa", "La tarde antes, a quien lleva una salida que hay que abrir y sigue sin el punto de encuentro.", C.salidaSinPunto({
      sitio, club, salida: { ...salida, fecha: manana.toISOString() }, nombre: "Carmen", baja,
    })),
    m("hueco", "Ha quedado sitio", "Alguien se borra de una salida completa: a quien estaba en la lista de espera.", C.hueco({ sitio, club, salida, nombre: "Carmen", baja })),
    m("solicitud", "Quiere unirse", "Alguien rellena «Quiero unirme» en la web: a quien lleva la gente del club.", C.solicitud({
      sitio, club, nombre: "El Presi", quien: "Antonio García", moto: "Yamaha Ténéré 700", mensaje: "Hola, os vi en la salida de Berja y me gustaría rodar con vosotros.", baja,
    })),
    m("solicitud_socio", "Quiere dar el paso", "Un simpatizante pulsa «Quiero ser socio» en la app: a quien lleva la gente del club.", C.solicitud({
      sitio, club, nombre: "El Presi", quien: "Lola Martín", mensaje: "Llevo ya tres salidas con vosotros y me encantaría quedarme.", baja,
      yaDentro: "Ya es simpatizante y quiere ser socia.",
    })),
    m("salida_cancelada", "Salida cancelada", "Se cancela una salida: a quien estaba apuntado.", C.salidaCancelada({ sitio, club, salida, nombre: "Carmen", baja })),
    m("salida_cambiada", "Salida cambiada", "Cambia el día, la hora o el punto de encuentro, o vuelve tras cancelarla: a quien va.", C.salidaCambiada({ sitio, club, salida, nombre: "Carmen", baja })),
    m("resumen", "Lo que se mueve en tu club", "Algún jueves, como mucho una vez al mes, a quien lleva días sin entrar y solo si hay novedades.", C.resumenDelClub({
      sitio, club, nombre: "Carmen", salidas: [{ titulo: salida.titulo, fecha: salida.fecha, apuntados: 8 }], noticias: { cuantas: 2, ultima: "Cena de Navidad: apúntate antes del día 10" }, mensajes: 34, baja,
    })),
    m("taller", "Mi taller: algo vence", "Una semana y un mes antes de que venza la ITV, el seguro… Solo a su dueño.", C.vencimientoDelTaller({
      sitio, nombre: "Carmen", que: "ITV", moto: "Honda Africa Twin", dia: "15 de diciembre de 2026", dias: 7, enlace: `${sitio}/c/demo/taller`, baja,
    })),
    m("respuesta", "Respuesta a un aviso", "La administración contesta a «Avisar de un problema».", C.respuesta({
      sitio, nombre: "Carmen", respuesta: "Ya está arreglado: la foto de tu moto se ve bien en el directorio. ¡Gracias por avisar!", enlace: `${sitio}/c/demo/avisar`, baja,
    })),
    m("plan_pago", "Plan: se acerca el pago", "A quien lleva el club: un mes y una semana antes de que venza, al vencer, antes del corte y al cortar.", C.pagoDelPlan({
      sitio, club, nombre: "Ramón", etapa: "semana", vence: "30 de abril de 2027", corte: "30 de mayo de 2027", importe: "49 €", primero: true, enlace: `${sitio}/c/demo/junta/plan`,
    })),
    m("admin_pago", "Para ti: dicen que han pagado", "Quien lleva un club pulsa «Ya hemos pagado» (o se le corta el plan).", C.paraLaAdministracion({
      sitio, tipo: "pago", asunto: "Motoclub Viento Sur dice que ya ha pagado", titulo: "Motoclub Viento Sur dice que ya ha pagado",
      parrafos: ["Míralo en la cuenta y, si ha llegado, apúntalo en su ficha: así se alarga su plan y le dejan de llegar recordatorios."],
      ficha: [{ icono: "💶", titulo: "Cómo", valor: "Bizum" }],
      ruta: "/admin",
    })),
    m("admin_peticion", "Para ti: quieren entrar", "Alguien rellena «Crea tu club o grupo».", C.paraLaAdministracion({
      sitio, tipo: "peticion", asunto: "Un club quiere entrar: Moteros del Poniente", titulo: "Moteros del Poniente quiere Jauría",
      parrafos: ["**Antonio García** pide dar de alta su club. Contéstale cuanto antes: es un posible fundador."],
      ficha: [
        { icono: "🏁", titulo: "Club", valor: "Moteros del Poniente" },
        { icono: "📍", titulo: "Dónde", valor: "El Ejido, Almería" },
        { icono: "🏍️", titulo: "Cuántos son", valor: "25-50" },
        { icono: "✉️", titulo: "Email", valor: "antonio@ejemplo.test" },
      ],
      ruta: "/admin",
    })),
    m("admin_incidencia", "Para ti: aviso de un problema", "Alguien usa «Avisar de un problema».", C.paraLaAdministracion({
      sitio, tipo: "incidencia", asunto: "Aviso de un problema en Motoclub Viento Sur", titulo: "Te han mandado un aviso",
      parrafos: ["Desde **Motoclub Viento Sur**:", "«No me deja subir la foto de mi moto desde el móvil.»"],
      club: { nombre: club.nombre, color: club.color }, ruta: "/admin/avisos",
    })),
    m("admin_denuncia", "Para ti: reporte", "Alguien reporta un mensaje, foto, perfil…", C.paraLaAdministracion({
      sitio, tipo: "denuncia", asunto: "Reporte de un mensaje en Motoclub Viento Sur", titulo: "Han reportado un mensaje",
      parrafos: ["En **Motoclub Viento Sur** alguien ha reportado un mensaje. Lo ve también la junta de ese club, en su panel.", "Motivo: «Insultos»"],
      club: { nombre: club.nombre, color: club.color }, ruta: "/admin/avisos",
    })),
    m("admin_correo", "Para ti: correos sin salir", "Algún correo ha fallado o se ha llegado al tope del día (como mucho uno al día).", C.paraLaAdministracion({
      sitio, tipo: "correo", asunto: "Hay correos que no han salido", titulo: "Hay correos que no han salido",
      parrafos: ["Esto es lo que ha fallado en las últimas 24 horas. Ya se ha reintentado lo que se podía. Mira en «Correos» qué ha pasado."],
      ficha: [{ icono: "✉️", titulo: "invitacion", valor: "1 sin salir" }],
      ruta: "/admin/correos",
    })),
    // Los de la cuenta los manda Supabase con estas mismas plantillas (supabase/templates).
    ...PLANTILLAS_CUENTA.map((p) => ({
      clave: `cuenta_${p.fichero.replace(".html", "")}`,
      nombre: p.nombre,
      cuando: "Lo manda Supabase (la cuenta): misma plantilla que supabase/templates.",
      asunto: p.asunto,
      correo: rellenar(p.correo, sitio),
    })),
  ];
}
