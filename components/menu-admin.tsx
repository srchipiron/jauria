"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, ChartColumn, FlaskConical, HeartPulse, House, LayoutDashboard, LifeBuoy, LogOut, Mail, Menu, Sticker, Trophy, Users, Wrench } from "lucide-react";
import { Contador } from "@/components/avisos";
import { BotonTema } from "@/components/elegir-tema";
import { Hoja } from "@/components/hoja";
import { Marca } from "@/components/marca";
import { salir } from "@/lib/acciones";
import { cn } from "@/lib/utils";

type Seccion = { href: string; texto: string; Icono: typeof House; ayuda: string };

/**
 * Las secciones de la administración en tres grupos: lo del día a día, cómo va Jauría y las herramientas. Las mismas
 * en el menú de la izquierda (ordenador) y, en el móvil, las cuatro primeras abajo y el resto en «Más».
 */
function grupos(laboratorio: boolean): { titulo: string; secciones: Seccion[] }[] {
  return [
    {
      titulo: "Día a día",
      secciones: [
        { href: "/admin", texto: "Portada", Icono: LayoutDashboard, ayuda: "Lo que pide tu atención" },
        { href: "/admin/clubes", texto: "Clubes", Icono: Building2, ayuda: "Todos, con su estado y su ficha" },
        { href: "/admin/usuarios", texto: "Usuarios", Icono: Users, ayuda: "La ficha de cada persona: arreglarle lo que pida" },
        { href: "/admin/avisos", texto: "Avisos", Icono: LifeBuoy, ayuda: "Problemas que os mandan y reportes" },
      ],
    },
    {
      titulo: "Cómo va",
      secciones: [
        { href: "/admin/salud", texto: "Salud", Icono: HeartPulse, ayuda: "Qué clubes ruedan y cuáles se paran" },
        { href: "/admin/metricas", texto: "Métricas", Icono: ChartColumn, ayuda: "Quién usa la app y qué falla" },
        { href: "/admin/manada", texto: "Ranking", Icono: Trophy, ayuda: "Rangos y puntos de todos los clubes" },
        { href: "/admin/pegatinas", texto: "Pegatinas", Icono: Sticker, ayuda: "Las que mandan los clubes para el muro" },
      ],
    },
    {
      titulo: "Herramientas",
      secciones: [
        { href: "/admin/correos", texto: "Correos", Icono: Mail, ayuda: "Cómo se ven los correos que manda Jauría" },
        { href: "/admin/taller", texto: "El taller", Icono: Wrench, ayuda: "Lo que hacen los agentes" },
        // El laboratorio de pruebas no existe en el sitio real.
        ...(laboratorio ? [{ href: "/admin/laboratorio", texto: "Laboratorio", Icono: FlaskConical, ayuda: "Entrar como gente de prueba" }] : []),
      ],
    },
  ];
}

const activa = (ruta: string, href: string) => (href === "/admin" ? ruta === "/admin" : ruta.startsWith(href));

/** El menú de la izquierda en el ordenador: la marca arriba, las secciones por grupos y abajo tu club y «Salir». */
export function MenuAdminLateral({ laboratorio, avisos, miClub }: { laboratorio: boolean; avisos: number; miClub: string | null }) {
  const ruta = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-tono/[0.07] bg-background/70 backdrop-blur-xl lg:flex">
      <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-4">
        <Link href="/admin" className="flex min-w-0 flex-col gap-1">
          <Marca />
          <span className="rotulo text-xs text-primary">Administración</span>
        </Link>
        <BotonTema className="size-10" />
      </div>
      <nav aria-label="Secciones de la administración" className="flex-1 overflow-y-auto px-3 pb-3">
        {grupos(laboratorio).map((g) => (
          <div key={g.titulo} className="mt-3 first:mt-0">
            <p className="mb-1 flex items-center gap-2 px-3 text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
              {g.titulo}
              <span aria-hidden="true" className="h-px flex-1 bg-tono/[0.07]" />
            </p>
            <ul className="flex flex-col gap-0.5">
              {g.secciones.map(({ href, texto, Icono }) => {
                const aqui = activa(ruta, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={aqui ? "page" : undefined}
                      className={cn(
                        "group flex h-11 items-center gap-3 rounded-xl px-3 font-bold transition-colors",
                        aqui ? "bg-primary/15 text-primary" : "text-foreground/75 hover:bg-tono/5 hover:text-foreground",
                      )}
                    >
                      <span className="relative">
                        <Icono className={cn("size-5", !aqui && "text-muted-foreground group-hover:text-foreground")} />
                        {href === "/admin/avisos" ? <Contador n={avisos} /> : null}
                      </span>
                      {texto}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-1 border-t border-tono/[0.07] px-3 py-3">
        {miClub ? (
          <Link
            href={`/c/${miClub}/inicio`}
            className="flex h-11 flex-1 items-center gap-3 rounded-xl px-3 font-bold text-foreground/75 hover:bg-tono/5 hover:text-foreground"
          >
            <House className="size-5 text-muted-foreground" />
            Ir a mi club
          </Link>
        ) : null}
        {/* Con club, «Ir a mi club» ocupa la fila y «Salir» va en icono; sin club, «Salir» con su nombre. */}
        <form data-salir action={salir} className={miClub ? undefined : "flex-1"}>
          <button
            type="submit"
            aria-label="Salir"
            title="Salir"
            className={cn(
              "flex h-11 items-center gap-3 rounded-xl text-muted-foreground hover:bg-tono/5 hover:text-foreground",
              miClub ? "w-11 justify-center" : "w-full px-3 font-bold",
            )}
          >
            <LogOut className="size-5" />
            {miClub ? null : "Salir"}
          </button>
        </form>
      </div>
    </aside>
  );
}

/**
 * En el móvil: abajo, lo del día a día (Portada, Clubes, Usuarios y Avisos) y «Más», que abre una hoja con el resto,
 * cada sección con una línea de qué hay dentro.
 */
export function MenuAdminAbajo({ laboratorio, avisos, miClub }: { laboratorio: boolean; avisos: number; miClub: string | null }) {
  const ruta = usePathname();
  const [mas, setMas] = useState(false);
  const [diaADia, ...resto] = grupos(laboratorio);
  const enElResto = resto.some((g) => g.secciones.some((s) => activa(ruta, s.href)));
  const boton =
    "flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[0.72rem] font-bold transition-[color,background-color,transform] duration-150 active:scale-95";
  return (
    <>
      <nav
        aria-label="Menú de la administración"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(env(safe-area-inset-bottom),0.6rem)] lg:hidden"
      >
        <ul className="pointer-events-auto mx-auto flex max-w-xl gap-1 rounded-[1.4rem] border border-tono/10 bg-card/75 p-1.5 shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)] backdrop-blur-2xl backdrop-saturate-150">
          {diaADia!.secciones.map(({ href, texto, Icono }) => {
            const aqui = activa(ruta, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={aqui ? "page" : undefined}
                  className={cn(boton, aqui ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-tono/5 hover:text-foreground")}
                >
                  <span className="relative">
                    <Icono className="size-[1.35rem]" />
                    {href === "/admin/avisos" ? <Contador n={avisos} /> : null}
                  </span>
                  {texto}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMas(true)}
              aria-haspopup="dialog"
              className={cn(boton, enElResto ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-tono/5 hover:text-foreground")}
            >
              <Menu className="size-[1.35rem]" />
              Más
            </button>
          </li>
        </ul>
      </nav>
      <Hoja abierta={mas} alCerrar={() => setMas(false)} titulo="Más de la administración">
        {resto.map((g) => (
          <div key={g.titulo}>
            <p className="rotulo mb-1 text-xs text-muted-foreground">{g.titulo}</p>
            <ul className="-mx-2 flex flex-col">
              {g.secciones.map(({ href, texto, Icono, ayuda }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setMas(false)}
                    aria-current={activa(ruta, href) ? "page" : undefined}
                    className="flex min-h-14 items-center gap-3 rounded-xl px-2 hover:bg-tono/5 aria-[current=page]:bg-primary/10"
                  >
                    <Icono className="size-5 shrink-0 text-primary" />
                    <span className="min-w-0">
                      <span className="block font-bold">{texto}</span>
                      <span className="block text-sm text-muted-foreground">{ayuda}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="mt-1 flex items-center gap-2 border-t border-tono/10 pt-3">
          {miClub ? (
            <Link
              href={`/c/${miClub}/inicio`}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-tono/15 font-bold hover:bg-tono/5"
            >
              <House className="size-5" />
              Ir a mi club
            </Link>
          ) : null}
          <BotonTema className="size-12" />
          <form data-salir action={salir}>
            <button type="submit" className="flex h-12 items-center gap-2 rounded-xl border border-tono/15 px-4 font-bold hover:bg-tono/5">
              <LogOut className="size-5" />
              Salir
            </button>
          </form>
        </div>
      </Hoja>
    </>
  );
}
