import type { MetadataRoute } from "next";
import { NO_MIRAR, sitioPublico } from "@/lib/seo";

// robots.txt: qué pueden mirar los buscadores y dónde está el mapa del sitio. En el ordenador no se deja nada.
export default function robots(): MetadataRoute.Robots {
  const sitio = sitioPublico();
  if (sitio.includes("localhost")) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // El calendario del club (`calendario.ics`) sí: lo leen los calendarios de quien se suscribe. Gana la regla más larga,
    // así que esta va por delante de «/c/*/calendario» (la pantalla de dentro).
    rules: { userAgent: "*", allow: ["/", "/c/*/calendario.ics"], disallow: NO_MIRAR },
    sitemap: `${sitio}/sitemap.xml`,
    host: sitio,
  };
}
