import QRCode from "qrcode";
import { MessageCircle } from "lucide-react";
import { CopiarEnlace } from "@/components/copiar-enlace";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** Un enlace de invitación listo para pasar: WhatsApp, copiar y el QR. */
export async function EnlaceDeInvitacion({ enlace, mensaje }: { enlace: string; mensaje: string }) {
  const qr = await QRCode.toString(enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return (
    <Card className="flex flex-col gap-3">
      <Button asChild size="lg" variant="outline">
        <a href={`https://wa.me/?text=${encodeURIComponent(`${mensaje} ${enlace}`)}`} target="_blank" rel="noreferrer">
          <MessageCircle />
          Enviar por WhatsApp
        </a>
      </Button>
      <CopiarEnlace enlace={enlace} texto={mensaje} />
      <p data-testid="enlace-invitacion" className="rounded-lg border border-dashed p-3 text-sm break-all text-muted-foreground select-all">
        {enlace}
      </p>
      {/* El QR lo genera el servidor a partir del enlace: no viene de fuera. */}
      <div className="mx-auto w-full max-w-56 rounded-lg bg-white p-3" role="img" aria-label="Código QR de la invitación" dangerouslySetInnerHTML={{ __html: qr }} />
    </Card>
  );
}
