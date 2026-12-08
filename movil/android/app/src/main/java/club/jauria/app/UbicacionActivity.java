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

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * «Compartir con el móvil bloqueado» (v0.73.0). La web (components/movil-bloqueado.tsx) pide un pase para la salida y
 * abre `<id de la app>://ubicacion?pase=…`. Esta pantalla, transparente, pregunta antes a la web para qué salida, de qué
 * club y a nombre de quién es ese pase (migración 126) y te lo enseña para que digas que sí; el nombre de la salida sale
 * de ahí, no del enlace. Luego pide el permiso de ubicación (y el de avisos en Android 13 o más) y arranca
 * UbicacionService, que la manda con la pantalla apagada. Al final se cierra y se vuelve a la web.
 */
public class UbicacionActivity extends Activity {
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
        new Thread(() -> {
            JSONObject datosDelPase = preguntar();
            aqui.post(() -> confirmar(datosDelPase));
        }).start();
    }

    /** Lo que dice la web de este pase, o null si no se ha podido saber. */
    private JSONObject preguntar() {
        HttpURLConnection conexion = null;
        try {
            JSONObject cuerpo = new JSONObject().put("pase", pase).put("ver", true);
            conexion = (HttpURLConnection) new URL(getString(R.string.sitio) + "/app/ubicacion").openConnection();
            conexion.setRequestMethod("POST");
            conexion.setConnectTimeout(10_000);
            conexion.setReadTimeout(10_000);
            conexion.setDoOutput(true);
            conexion.setRequestProperty("Content-Type", "application/json");
            try (OutputStream salida = conexion.getOutputStream()) {
                salida.write(cuerpo.toString().getBytes(StandardCharsets.UTF_8));
            }
            if (conexion.getResponseCode() != 200) return null;
            StringBuilder texto = new StringBuilder();
            try (InputStream entrada = conexion.getInputStream()) {
                byte[] trozo = new byte[1024];
                int leidos;
                while ((leidos = entrada.read(trozo)) > 0) texto.append(new String(trozo, 0, leidos, StandardCharsets.UTF_8));
            }
            return new JSONObject(texto.toString());
        } catch (Exception e) {
            return null;
        } finally {
            if (conexion != null) conexion.disconnect();
        }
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
                .setTitle("¿Compartir tu ubicación?")
                .setMessage("Vas a compartir tu ubicación en directo como " + quien + " en «" + titulo + "»"
                        + (club.isEmpty() ? "" : " (" + club + ")")
                        + " hasta que acabe la salida. Lo verá quien va contigo. Si no eres tú o no lo has pedido, di que no.")
                .setPositiveButton("Sí, compartir", (dialogo, cual) -> pedirPermisos())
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
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            falta.add(Manifest.permission.ACCESS_FINE_LOCATION);
            falta.add(Manifest.permission.ACCESS_COARSE_LOCATION);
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
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            arrancar();
            return;
        }
        if (!shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION)) {
            // Dijo «No volver a preguntar»: solo se puede dar en los ajustes de la app.
            Toast.makeText(this, "Dale a Jauría permiso de ubicación en «Permisos» y vuelve a pulsar.", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } else {
            Toast.makeText(this, "Sin permiso de ubicación no se puede compartir.", Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void arrancar() {
        Intent servicio = new Intent(this, UbicacionService.class)
                .setAction(UbicacionService.EMPEZAR)
                .putExtra(UbicacionService.PASE, pase)
                .putExtra(UbicacionService.TITULO, titulo == null ? "la salida" : titulo);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(servicio);
            else startService(servicio);
            Toast.makeText(this, "Compartiendo tu ubicación. Ya puedes bloquear el móvil.", Toast.LENGTH_LONG).show();
        } catch (RuntimeException e) {
            Toast.makeText(this, "Android no ha dejado empezar. Prueba otra vez con la app abierta.", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
