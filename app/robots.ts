import type { MetadataRoute } from "next";
import { NO_MIRAR, sitioPublico } from "@/lib/seo";

// robots.txt: qué pueden mirar los buscadores y dónde está el mapa del sitio. En el ordenador no se deja nada.
export default function robots(): MetadataRoute.Robots {
  const sitio = sitioPublico();
  if (sitio.includes("localhost")) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: NO_MIRAR },
    sitemap: `${sitio}/sitemap.xml`,
    host: sitio,
  };
}
