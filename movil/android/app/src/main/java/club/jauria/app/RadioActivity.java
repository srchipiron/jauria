package club.jauria.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * «Radio con el móvil bloqueado» (v0.75.0). La web (components/radio-en-la-app.tsx) pide un pase de radio para la salida
 * y abre `<id de la app>://radio?pase=…`. Esta pantalla, transparente, pregunta a la web de quién y para qué salida es
 * el pase y te lo enseña; luego pide el micrófono (y los avisos en Android 13 o más) y arranca RadioService. Al final se
 * cierra y se vuelve a la web.
 */
public class RadioActivity extends Activity {
    private static final int PEDIR = 1;
    private String pase;
    private String titulo;

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        Uri datos = getIntent().getData();
        pase = datos == null ? null : datos.getQueryParameter("pase");
        if (pase == null || !pase.matches("[0-9a-f]{64}")) {
            finish();
            return;
        }
        Handler aqui = new Handler(getMainLooper());
        final String sitio = getString(R.string.sitio);
        new Thread(() -> {
            JSONObject respuesta = null;
            try {
                respuesta = Web.json(sitio + "/app/radio", new JSONObject().put("pase", pase).put("ver", true));
            } catch (Exception e) {
                // Sin cobertura: se dice abajo.
            }
            final JSONObject datosDelPase = respuesta;
            aqui.post(() -> confirmar(datosDelPase));
        }).start();
    }

    private void confirmar(JSONObject datos) {
        if (isFinishing()) return;
        if (datos == null) {
            Toast.makeText(this, "No se ha podido comprobar el enlace. Mira la cobertura y vuelve a pulsar.", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        if (!datos.optBoolean("valido", false)) {
            Toast.makeText(this, "Ese enlace ya no vale. Pulsa otra vez en la salida, dentro de Jauría.", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        titulo = datos.optString("salida", "la salida");
        String club = datos.optString("club", "");
        String quien = datos.optString("quien", "");
        new AlertDialog.Builder(this)
                .setTitle("¿Encender la radio?")
                .setMessage("Es la radio de «" + titulo + "»" + (club.isEmpty() ? "" : " (" + club + ")") + ", a nombre de " + quien
                        + ". Oirás a los demás con el móvil bloqueado y hablarás con «Hablar» en el aviso o con el botón de pausa del casco. "
                        + "Se apaga sola al acabar la salida.")
                .setPositiveButton("Encender", (dialogo, cual) -> pedirPermisos())
                .setNegativeButton("No", (dialogo, cual) -> finish())
                .setOnCancelListener(dialogo -> finish())
                .show();
    }

    private void pedirPermisos() {
        if (Build.VERSION.SDK_INT < 23) {
            arrancar();
            return;
        }
        List<String> falta = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            falta.add(Manifest.permission.RECORD_AUDIO);
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            falta.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (falta.isEmpty()) arrancar();
        else requestPermissions(falta.toArray(new String[0]), PEDIR);
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permisos, resultados);
        if (Build.VERSION.SDK_INT < 23) return;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            arrancar();
            return;
        }
        if (!shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) {
            Toast.makeText(this, "Dale a Jauría permiso de micrófono en «Permisos» y vuelve a pulsar.", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } else {
            Toast.makeText(this, "Sin el micrófono no se puede hablar por la radio.", Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void arrancar() {
        Intent servicio = new Intent(this, RadioService.class)
                .setAction(RadioService.EMPEZAR)
                .putExtra(RadioService.PASE, pase)
                .putExtra(RadioService.TITULO, titulo == null ? "la salida" : titulo);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(servicio);
            else startService(servicio);
            Toast.makeText(this, "Radio encendida. Ya puedes bloquear el móvil.", Toast.LENGTH_LONG).show();
        } catch (RuntimeException e) {
            Toast.makeText(this, "Android no ha dejado encenderla. Prueba otra vez con la app abierta.", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
