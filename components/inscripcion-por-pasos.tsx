"use client";

import { useState } from "react";
import { Asistente, CLASE_FORMULARIO_ASISTENTE, FilaDeRepaso, type PasoDeAsistente } from "@/components/asistente";
import { ElegirFecha } from "@/components/elegir-fecha";
import { Formulario } from "@/components/formulario";
import { Campo, Input } from "@/components/ui/input";
import { guardarInscripcionSalida } from "@/lib/acciones-inscripciones";
import { fechaLarga, fechaLocalAIso, hora, isoAFechaLocal } from "@/lib/formato";
import type { ConfigInscripcion } from "@/lib/inscripciones";

/**
 * Abrir la inscripción de una salida (una concentración, una comida, un evento con precio) paso a paso, desde
 * «Prepara la salida». Son los mismos campos que en «Editar la salida» (`CamposConfigInscripcion`) y la misma acción
 * (`guardarInscripcionSalida`): solo se reparten en preguntas. Pedido por el dueño el 7/12/2026 («paso a paso… lo que
 * lleve cierta complejidad»); decidido con los datos de pruebas, donde la inscripción casi no se había usado.
 */
export function InscripcionPorPasos({ slug, salidaId, config, grupo }: { slug: string; salidaId: string; config: ConfigInscripcion; grupo: boolean }) {
  const [precio, setPrecio] = useState(config.inscripcion_precio !== null ? String(config.inscripcion_precio).replace(".", ",") : "");
  const gente = grupo ? "los miembros" : "los socios";
  const deDonde = grupo ? "del grupo" : "del club";
  const conPrecio = precio.trim() !== "" && precio.trim() !== "0";

  const pasos: PasoDeAsistente[] = [
    {
      id: "que",
      titulo: "¿Para qué es la inscripción?",
      explicacion: `Para una concentración, una comida o un evento con precio o plazas contadas. ${gente[0]!.toUpperCase()}${gente.slice(1)} se inscriben desde la app y, si la salida es abierta, cualquiera desde la web ${deDonde}. Tú ves la lista, quién ha pagado y la sacas a Excel.`,
      contenido: <p className="border-l-4 border-primary pl-3 text-sm">Si solo es una ruta para ir juntos, no hace falta: con «Me apunto» basta. Entonces toca «Me lo salto».</p>,
    },
    {
      id: "precio",
      titulo: "¿Cuánto cuesta y cuántos caben?",
      explicacion: "Lo que paga cada persona y el máximo de inscritos. Si es gratis o no hay límite, déjalo vacío.",
      contenido: (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Precio por persona (€)" htmlFor="pasos-ins-precio" ayuda="Vacío: gratis.">
            <Input
              id="pasos-ins-precio"
              name="precio"
              inputMode="decimal"
              maxLength={10}
              pattern="[0-9]+([,.][0-9]{1,2})?"
              placeholder="25"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Plazas" htmlFor="pasos-ins-plazas" ayuda="Vacío: sin límite.">
            <Input id="pasos-ins-plazas" name="plazas" inputMode="numeric" maxLength={6} pattern="[1-9][0-9]*" defaultValue={config.inscripcion_plazas ?? ""} />
          </Campo>
        </div>
      ),
    },
    {
      id: "pago",
      titulo: "¿Cómo se paga?",
      opcional: true,
      explicacion: "La app no cobra: escribe cómo pagar (Bizum, transferencia, en mano el día…) y, cuando vaya llegando, marca en la lista quién ha pagado.",
      contenido: (
        <Campo etiqueta="Cómo se paga" htmlFor="pasos-ins-pago">
          <Input id="pasos-ins-pago" name="pago" maxLength={300} defaultValue={config.inscripcion_pago ?? ""} placeholder="Bizum al 600 000 000 con tu nombre" />
        </Campo>
      ),
      comprobar: (datos) => (conPrecio && !String(datos.get("pago") ?? "").trim() ? "Si tiene precio, di cómo se paga (aunque sea «en mano el día»)." : null),
    },
    {
      id: "hasta",
      titulo: "¿Hasta cuándo se pueden inscribir?",
      opcional: true,
      explicacion: "Útil si tienes que dar el número al restaurante o encargar las camisetas. Si no hay prisa, déjalo sin poner.",
      contenido: (
        <Campo etiqueta="Inscripción hasta" htmlFor="pasos-ins-hasta">
          <ElegirFecha
            id="pasos-ins-hasta"
            name="hasta"
            horaPorDefecto="22:00"
            horas={["12:00", "14:00", "20:00", "22:00"]}
            defaultValue={config.inscripcion_hasta ? isoAFechaLocal(config.inscripcion_hasta) : ""}
          />
        </Campo>
      ),
    },
    {
      id: "preguntas",
      titulo: "¿Qué les preguntas al inscribirse?",
      opcional: true,
      explicacion: "Lo justo para organizarte. Sale en la lista y en el Excel.",
      contenido: (
        <div className="flex flex-col gap-2">
          <label className="flex min-h-12 items-center gap-3 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
            <input type="checkbox" name="talla" defaultChecked={config.inscripcion_talla} className="size-5 shrink-0 accent-(--primary)" />
            <span className="font-semibold">La talla de camiseta</span>
          </label>
          <label className="flex min-h-12 items-center gap-3 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
            <input type="checkbox" name="comida" defaultChecked={config.inscripcion_comida} className="size-5 shrink-0 accent-(--primary)" />
            <span className="font-semibold">Si se quedan a comer o cenar</span>
          </label>
        </div>
      ),
    },
    {
      id: "repaso",
      titulo: "Repásala y ábrela",
      explicacion: "Así quedará. Si algo no está bien, toca «Cambiar».",
      contenido: (datos, irA) => {
        const plazas = String(datos.get("plazas") ?? "").trim();
        const hasta = String(datos.get("hasta") ?? "");
        const hastaIso = hasta ? fechaLocalAIso(hasta) : null;
        const preguntas = [datos.get("talla") === "on" ? "talla de camiseta" : null, datos.get("comida") === "on" ? "si se quedan a comer" : null].filter(Boolean).join(" y ");
        return (
          <dl>
            <FilaDeRepaso que="Precio" valor={conPrecio ? `${precio.trim()} € por persona` : ""} vacio="Gratis" cambiar={() => irA("precio")} />
            <FilaDeRepaso que="Plazas" valor={plazas} vacio="Sin límite" cambiar={() => irA("precio")} />
            <FilaDeRepaso que="Cómo se paga" valor={String(datos.get("pago") ?? "").trim()} cambiar={() => irA("pago")} />
            <FilaDeRepaso que="Hasta" valor={hastaIso ? `${fechaLarga(hastaIso)}, a las ${hora(hastaIso)}` : ""} vacio="Hasta el día de la salida" cambiar={() => irA("hasta")} />
            <FilaDeRepaso que="Se pregunta" valor={preguntas ? preguntas[0]!.toUpperCase() + preguntas.slice(1) : ""} vacio="Nada más" cambiar={() => irA("preguntas")} />
          </dl>
        );
      },
    },
  ];

  return (
    <Formulario accion={guardarInscripcionSalida.bind(null, slug, salidaId)} boton="Abrir la inscripción" tamano="lg" vaciar={false} className={CLASE_FORMULARIO_ASISTENTE}>
      <input type="hidden" name="inscripcion" value="on" />
      <Asistente pasos={pasos} />
    </Formulario>
  );
}
