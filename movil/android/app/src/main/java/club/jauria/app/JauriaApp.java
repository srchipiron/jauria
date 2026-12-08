package club.jauria.app;

import android.app.Application;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;

import java.util.Arrays;

/**
 * Lo que la app prepara al arrancar (v0.73.0): los canales de avisos de la ubicación y de la radio con el móvil bloqueado y los atajos
 * del icono (mantenerlo pulsado: Salidas, Chat, Peligros). Los atajos abren `/ir/<sitio>` en la web, que sigue al sitio
 * de tu club (app/ir/[sitio]/page.tsx).
 */
public class JauriaApp extends Application {
    static final String CANAL_UBICACION = "ubicacion";
    static final String CANAL_RADIO = "radio";
    private static final String LANZADOR = "com.google.androidbrowserhelper.trusted.LauncherActivity";

    @Override
    public void onCreate() {
        super.onCreate();
        canales();
        atajos();
    }

    private void canales() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel canal = new NotificationChannel(CANAL_UBICACION, "Ubicación en la salida", NotificationManager.IMPORTANCE_LOW);
        canal.setDescription("El aviso fijo mientras Jauría comparte tu ubicación con el móvil bloqueado.");
        canal.setShowBadge(false);
        NotificationChannel radio = new NotificationChannel(CANAL_RADIO, "Radio de la ruta", NotificationManager.IMPORTANCE_LOW);
        radio.setDescription("El aviso fijo con «Hablar» y «Apagar» mientras la radio de la salida va con el móvil bloqueado.");
        radio.setShowBadge(false);
        radio.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        NotificationManager avisos = getSystemService(NotificationManager.class);
        if (avisos != null) {
            avisos.createNotificationChannel(canal);
            avisos.createNotificationChannel(radio);
        }
    }

    private void atajos() {
        if (Build.VERSION.SDK_INT < 25) return;
        try {
            ShortcutManager atajos = getSystemService(ShortcutManager.class);
            if (atajos == null) return;
            atajos.setDynamicShortcuts(Arrays.asList(
                    atajo("salidas", "Salidas", "Próximas salidas", R.drawable.atajo_salidas),
                    atajo("chat", "Chat", "El chat del grupo", R.drawable.atajo_chat),
                    atajo("peligros", "Peligros", "Peligros en la carretera", R.drawable.atajo_peligros)));
        } catch (RuntimeException e) {
            // Android limita cuántas veces se cambian los atajos con la app en segundo plano: ya se pondrán la próxima vez.
        }
    }

    @androidx.annotation.RequiresApi(25) // solo se llama desde atajos(), que ya mira la versión
    private ShortcutInfo atajo(String sitio, String corto, String largo, int icono) {
        Intent abrir = new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.sitio) + "/ir/" + sitio));
        abrir.setClassName(this, LANZADOR);
        return new ShortcutInfo.Builder(this, sitio)
                .setShortLabel(corto)
                .setLongLabel(largo)
                .setIcon(Icon.createWithResource(this, icono))
                .setIntent(abrir)
                .build();
    }
}
