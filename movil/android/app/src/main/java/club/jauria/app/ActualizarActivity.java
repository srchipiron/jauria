package club.jauria.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Actualizar la app sin pasar por el navegador (v0.65.2). La web, al ver que la app instalada es más vieja que la
 * publicada, enseña «Actualizar» con un enlace `<id de la app>://actualizar`, que abre esta pantalla: descarga la APK
 * de su sitio (siempre la misma dirección, `apk_url`) y abre el instalador de Android, que pregunta «¿Actualizar esta
 * app?». La primera vez Android pide dejar que Jauría instale apps. Como la firma es siempre la misma, se instala
 * encima sin perder nada.
 */
public class ActualizarActivity extends Activity {
    private static final int PEDIR_PERMISO = 1;

    private final Handler principal = new Handler(Looper.getMainLooper());
    private TextView texto;
    private Button boton;
    private File descargada;
    private boolean descargando;

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        int margen = (int) (24 * getResources().getDisplayMetrics().density);
        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER);
        caja.setPadding(margen, margen, margen, margen);
        texto = new TextView(this);
        texto.setTextSize(20);
        texto.setGravity(Gravity.CENTER);
        boton = new Button(this);
        boton.setTextSize(18);
        LinearLayout.LayoutParams espacio = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        espacio.topMargin = margen;
        caja.addView(texto);
        caja.addView(boton, espacio);
        setContentView(caja);
        empezar();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Al volver de los ajustes con el permiso dado, se sigue sola.
        if (descargada != null && puedeInstalar()) instalar();
    }

    private void empezar() {
        if (descargando) return;
        descargando = true;
        texto.setText("Descargando la versión nueva de Jauría…");
        boton.setText("Cancelar");
        boton.setOnClickListener(v -> finish());
        new Thread(this::descargar).start();
    }

    private void descargar() {
        try {
            File carpeta = new File(getCacheDir(), "actualizacion");
            if (!carpeta.exists() && !carpeta.mkdirs()) throw new Exception("sin carpeta");
            File destino = new File(carpeta, "jauria.apk");
            HttpURLConnection conexion = (HttpURLConnection) new URL(getString(R.string.apk_url)).openConnection();
            conexion.setConnectTimeout(15000);
            conexion.setReadTimeout(30000);
            conexion.setRequestProperty("Cache-Control", "no-cache");
            if (conexion.getResponseCode() != 200) throw new Exception("respuesta " + conexion.getResponseCode());
            // getContentLength (y no getContentLengthLong, que no existe antes de Android 7): la APK no llega a 2 GB.
            long total = conexion.getContentLength();
            try (InputStream entrada = conexion.getInputStream(); OutputStream salida = new FileOutputStream(destino)) {
                byte[] trozo = new byte[16384];
                long llevado = 0;
                int leido;
                int ultimo = -1;
                while ((leido = entrada.read(trozo)) != -1) {
                    salida.write(trozo, 0, leido);
                    llevado += leido;
                    if (total > 0) {
                        int por = (int) (llevado * 100 / total);
                        if (por != ultimo) {
                            ultimo = por;
                            principal.post(() -> texto.setText("Descargando la versión nueva de Jauría… " + por + " %"));
                        }
                    }
                }
            } finally {
                conexion.disconnect();
            }
            principal.post(() -> {
                descargada = destino;
                descargando = false;
                if (puedeInstalar()) instalar();
                else pedirPermiso();
            });
        } catch (Exception fallo) {
            principal.post(() -> {
                descargando = false;
                texto.setText("No se ha podido descargar. Mira que tengas conexión y vuelve a intentarlo.");
                boton.setText("Volver a intentarlo");
                boton.setOnClickListener(v -> empezar());
            });
        }
    }

    private boolean puedeInstalar() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls();
    }

    private void pedirPermiso() {
        texto.setText("Para actualizarla, Android pide que dejes a Jauría instalar apps. Activa «Permitir de esta fuente» y vuelve atrás.");
        boton.setText("Ir a permitirlo");
        boton.setOnClickListener(v -> {
            Intent ajustes = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
            startActivityForResult(ajustes, PEDIR_PERMISO);
        });
    }

    private void instalar() {
        texto.setText("Ya está descargada. Toca «Actualizar» en la pantalla de Android.");
        boton.setText("Abrir el instalador");
        boton.setOnClickListener(v -> abrirInstalador());
        abrirInstalador();
    }

    private void abrirInstalador() {
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", descargada);
        Intent instalador = new Intent(Intent.ACTION_VIEW);
        instalador.setDataAndType(uri, "application/vnd.android.package-archive");
        instalador.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(instalador);
    }
}
