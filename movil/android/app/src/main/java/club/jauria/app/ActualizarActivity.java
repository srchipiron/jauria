package club.jauria.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/**
 * Actualizar la app sin pasar por el navegador (v0.65.2; pantalla nueva en la v0.89.26). La web, al ver que la app
 * instalada es más vieja que la publicada, enseña «Actualizar» con un enlace `<id de la app>://actualizar`, que abre
 * esta pantalla: descarga la APK de su sitio (siempre la misma dirección, `apk_url`) y abre el instalador de Android,
 * que pregunta «¿Actualizar esta app?». La primera vez Android pide dejar que Jauría instale apps. Como la firma es
 * siempre la misma, se instala encima sin perder nada.
 *
 * Lo que cuida (v0.89.26): enseña los tres pasos y en cuál vas, con la barra de la descarga y los MB; comprueba que lo
 * descargado es Jauría y más nueva que la tuya antes de abrir el instalador; si ya está descargada (al volver de dar el
 * permiso, que en algunos Android cierra la app, o si se cortó la instalación) no se descarga otra vez; y si cancelas
 * el instalador no se vuelve a abrir solo una y otra vez. Sigue el tema claro u oscuro del móvil.
 */
public class ActualizarActivity extends Activity {
    private static final int PEDIR_PERMISO = 1;

    private final Handler principal = new Handler(Looper.getMainLooper());
    private TextView titulo;
    private TextView explicacion;
    private ProgressBar barra;
    private TextView estado;
    private TextView[] pasos;
    private Button boton;
    private Button ahoraNo;
    private File descargada;
    private boolean descargando;
    /** Se ha ido a los ajustes a dar el permiso: al volver con él, se sigue sola. */
    private boolean esperandoPermiso;

    private long miNumero;
    private String miVersion = "";

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        leerMiVersion();
        montarPantalla();
        File yaBajada = archivo();
        boolean reciente = System.currentTimeMillis() - yaBajada.lastModified() < 60 * 60 * 1000L;
        if (reciente && esValida(yaBajada) != null) {
            // Ya estaba descargada (por ejemplo, Android cerró la app al dar el permiso): no se baja otra vez. Si es de
            // hace más de una hora, sí: puede haber salido otra.
            descargada = yaBajada;
            siguiente();
        } else {
            borrar(yaBajada);
            empezar();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Al volver de los ajustes con el permiso dado, se sigue sola. Al volver del instalador sin actualizar, no se
        // abre otra vez: se queda el botón para hacerlo cuando quieras.
        if (esperandoPermiso && descargada != null && puedeInstalar()) {
            esperandoPermiso = false;
            instalar();
        }
    }

    // ---------------------------------------------------------------------------------------------------- La pantalla

    private int dp(float valor) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, valor, getResources().getDisplayMetrics());
    }

    private int color(int id) {
        return ContextCompat.getColor(this, id);
    }

    @SuppressWarnings("deprecation")
    private void montarPantalla() {
        int fondo = color(R.color.pantalla_fondo);
        int texto = color(R.color.pantalla_texto);
        int suave = color(R.color.pantalla_suave);
        boolean oscuro = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;

        getWindow().setStatusBarColor(fondo);
        getWindow().setNavigationBarColor(fondo);
        if (!oscuro && Build.VERSION.SDK_INT >= 23) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }

        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setPadding(dp(24), dp(32), dp(24), dp(24));

        ImageView lobo = new ImageView(this);
        lobo.setImageResource(R.mipmap.ic_launcher);
        lobo.setContentDescription(null);
        lobo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        caja.addView(lobo, new LinearLayout.LayoutParams(dp(64), dp(64)));

        titulo = new TextView(this);
        titulo.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
        titulo.setTypeface(Typeface.DEFAULT_BOLD);
        titulo.setTextColor(texto);
        titulo.setText("Versión nueva de Jauría");
        caja.addView(titulo, conMargen(16));

        explicacion = new TextView(this);
        explicacion.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        explicacion.setTextColor(suave);
        explicacion.setLineSpacing(0, 1.15f);
        explicacion.setText((miVersion.isEmpty() ? "" : "Tienes la " + miVersion + ". ")
                + "La nueva se pone encima de la tuya: no pierdes nada y no tienes que volver a entrar.");
        caja.addView(explicacion, conMargen(8));

        // Los tres pasos, uno por línea: el que toca, en negrita; los hechos, con ✓.
        String[] nombres = {
                "Descargarla",
                "Dejar que Jauría instale apps (solo la primera vez)",
                "Tocar «Actualizar» y, al acabar, «Abrir»",
        };
        pasos = new TextView[nombres.length];
        LinearLayout lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable raya = new GradientDrawable();
        raya.setColor(0);
        raya.setStroke(dp(1), color(R.color.pantalla_raya));
        raya.setCornerRadius(dp(12));
        lista.setBackground(raya);
        lista.setPadding(dp(16), dp(8), dp(16), dp(8));
        for (int i = 0; i < nombres.length; i++) {
            TextView paso = new TextView(this);
            paso.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
            paso.setTextColor(texto);
            paso.setPadding(0, dp(8), 0, dp(8));
            paso.setTag(nombres[i]);
            pasos[i] = paso;
            lista.addView(paso);
        }
        caja.addView(lista, conMargen(24));

        barra = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        barra.setMax(100);
        barra.setProgressTintList(ColorStateList.valueOf(color(R.color.naranja)));
        barra.setProgressBackgroundTintList(ColorStateList.valueOf(color(R.color.pantalla_raya)));
        caja.addView(barra, conMargen(24));

        estado = new TextView(this);
        estado.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        estado.setTextColor(texto);
        estado.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        caja.addView(estado, conMargen(8));

        boton = new Button(this);
        boton.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        boton.setTypeface(Typeface.DEFAULT_BOLD);
        boton.setAllCaps(false);
        boton.setTextColor(color(R.color.sobre_naranja));
        GradientDrawable naranja = new GradientDrawable();
        naranja.setColor(color(R.color.naranja));
        naranja.setCornerRadius(dp(12));
        boton.setBackground(naranja);
        boton.setMinHeight(dp(56));
        caja.addView(boton, conMargen(24));

        ahoraNo = new Button(this);
        ahoraNo.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        ahoraNo.setAllCaps(false);
        ahoraNo.setTextColor(texto);
        ahoraNo.setBackgroundColor(0);
        ahoraNo.setMinHeight(dp(48));
        ahoraNo.setText("Ahora no");
        ahoraNo.setOnClickListener(v -> finish());
        caja.addView(ahoraNo, conMargen(8));

        ScrollView desliza = new ScrollView(this);
        desliza.setBackgroundColor(fondo);
        desliza.setFillViewport(true);
        desliza.addView(caja);
        setContentView(desliza);
    }

    private LinearLayout.LayoutParams conMargen(int arriba) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(arriba);
        return p;
    }

    /** Marca en qué paso vas (0, 1 o 2): los de antes, hechos. */
    private void enElPaso(int actual) {
        for (int i = 0; i < pasos.length; i++) {
            String nombre = (String) pasos[i].getTag();
            pasos[i].setText((i < actual ? "✓  " : (i + 1) + ".  ") + nombre);
            pasos[i].setTypeface(i == actual ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            pasos[i].setAlpha(i < actual ? 0.75f : 1f);
        }
    }

    private void mostrarBarra(boolean ver) {
        barra.setVisibility(ver ? View.VISIBLE : View.GONE);
    }

    // ---------------------------------------------------------------------------------------------------- Los pasos

    private void empezar() {
        if (descargando) return;
        descargando = true;
        enElPaso(0);
        mostrarBarra(true);
        barra.setIndeterminate(true);
        estado.setText("Descargando…");
        boton.setText("Cancelar");
        boton.setOnClickListener(v -> finish());
        ahoraNo.setVisibility(View.GONE);
        // Que no se apague la pantalla a mitad de la descarga.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        new Thread(this::descargar).start();
    }

    private File archivo() {
        return new File(new File(getCacheDir(), "actualizacion"), "jauria.apk");
    }

    private void descargar() {
        File destino = archivo();
        File parte = new File(destino.getParentFile(), "jauria.apk.parte");
        try {
            File carpeta = destino.getParentFile();
            if (carpeta == null || (!carpeta.exists() && !carpeta.mkdirs())) throw new Exception("sin carpeta");
            HttpURLConnection conexion = (HttpURLConnection) new URL(getString(R.string.apk_url)).openConnection();
            conexion.setConnectTimeout(15000);
            conexion.setReadTimeout(30000);
            conexion.setRequestProperty("Cache-Control", "no-cache");
            if (conexion.getResponseCode() != 200) throw new Exception("respuesta " + conexion.getResponseCode());
            // getContentLength (y no getContentLengthLong, que no existe antes de Android 7): la APK no llega a 2 GB.
            long total = conexion.getContentLength();
            // Se baja a un archivo aparte y solo al acabar se le pone el nombre: así una descarga cortada nunca pasa
            // por buena.
            try (InputStream entrada = conexion.getInputStream(); OutputStream salida = new FileOutputStream(parte)) {
                byte[] trozo = new byte[16384];
                long llevado = 0;
                int leido;
                int ultimo = -1;
                while ((leido = entrada.read(trozo)) != -1) {
                    if (isFinishing()) throw new Exception("cancelada");
                    salida.write(trozo, 0, leido);
                    llevado += leido;
                    if (total > 0) {
                        int por = (int) (llevado * 100 / total);
                        if (por != ultimo) {
                            ultimo = por;
                            String cuanto = String.format(new Locale("es", "ES"), "Descargando… %.1f de %.1f MB",
                                    llevado / 1048576f, total / 1048576f);
                            principal.post(() -> {
                                barra.setIndeterminate(false);
                                barra.setProgress(por);
                                estado.setText(cuanto);
                            });
                        }
                    }
                }
            } finally {
                conexion.disconnect();
            }
            if (!parte.renameTo(destino)) throw new Exception("sin renombrar");
            // Una página de acceso de una wifi también contesta «200»: eso no es que ya tengas la última.
            if (leer(destino) == null) {
                borrar(destino);
                throw new Exception("no es la app");
            }
            PackageInfo nueva = esValida(destino);
            principal.post(() -> {
                if (isFinishing()) return;
                descargando = false;
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                if (nueva == null) {
                    borrar(destino);
                    yaLaTienes();
                    return;
                }
                descargada = destino;
                siguiente();
            });
        } catch (Exception fallo) {
            borrar(parte);
            principal.post(() -> {
                if (isFinishing()) return;
                descargando = false;
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                mostrarBarra(false);
                estado.setText("No se ha podido descargar. Mira que tengas cobertura o wifi y vuelve a intentarlo.");
                boton.setText("Volver a intentarlo");
                boton.setOnClickListener(v -> empezar());
                ahoraNo.setVisibility(View.VISIBLE);
            });
        }
    }

    /** Tras descargarla: pedir el permiso si hace falta, o ir al instalador. */
    private void siguiente() {
        PackageInfo nueva = esValida(descargada);
        if (nueva != null && nueva.versionName != null) {
            titulo.setText("Jauría " + nueva.versionName);
        }
        if (puedeInstalar()) instalar();
        else pedirPermiso();
    }

    private void yaLaTienes() {
        enElPaso(pasos.length);
        mostrarBarra(false);
        estado.setText("Ya tienes la versión más nueva. No hace falta hacer nada.");
        boton.setText("Volver a Jauría");
        boton.setOnClickListener(v -> finish());
        ahoraNo.setVisibility(View.GONE);
    }

    private boolean puedeInstalar() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls();
    }

    private void pedirPermiso() {
        enElPaso(1);
        mostrarBarra(false);
        estado.setText("Android pregunta si Jauría puede instalar apps. Activa «Permitir de esta fuente» y vuelve atrás: "
                + "se sigue sola.");
        boton.setText("Ir a permitirlo");
        boton.setOnClickListener(v -> {
            esperandoPermiso = true;
            Intent ajustes = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
            try {
                startActivityForResult(ajustes, PEDIR_PERMISO);
            } catch (RuntimeException sinAjustes) {
                // Algún móvil no tiene esa pantalla: la de la app, donde también está.
                startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
            }
        });
        ahoraNo.setVisibility(View.VISIBLE);
    }

    private void instalar() {
        enElPaso(2);
        mostrarBarra(false);
        estado.setText("En la pantalla de Android, toca «Actualizar». Al acabar, toca «Abrir» y sigues donde estabas.");
        boton.setText("Abrir el instalador");
        boton.setOnClickListener(v -> abrirInstalador());
        ahoraNo.setVisibility(View.VISIBLE);
        abrirInstalador();
    }

    private void abrirInstalador() {
        if (descargada == null || !descargada.exists()) {
            empezar();
            return;
        }
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", descargada);
        Intent instalador = new Intent(Intent.ACTION_VIEW);
        instalador.setDataAndType(uri, "application/vnd.android.package-archive");
        instalador.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(instalador);
        } catch (RuntimeException sinInstalador) {
            estado.setText("Android no ha dejado abrir el instalador. Vuelve a tocar el botón.");
        }
    }

    // ---------------------------------------------------------------------------------------------------- Comprobar

    @SuppressWarnings("deprecation")
    private void leerMiVersion() {
        try {
            PackageInfo mia = getPackageManager().getPackageInfo(getPackageName(), 0);
            miNumero = mia.versionCode;
            miVersion = mia.versionName == null ? "" : mia.versionName;
        } catch (PackageManager.NameNotFoundException e) {
            miNumero = 0;
        }
    }

    /**
     * Lo descargado, si es de verdad Jauría (la misma app) y más nueva que la instalada; si no, null. Así no se abre el
     * instalador con un archivo a medias ni con la misma versión que ya tienes.
     */
    @SuppressWarnings("deprecation")
    private PackageInfo esValida(File apk) {
        PackageInfo info = leer(apk);
        return info != null && info.versionCode > miNumero ? info : null;
    }

    /** Lo descargado, si se puede leer y es Jauría (la misma app), sea o no más nueva; si no, null. */
    private PackageInfo leer(File apk) {
        if (apk == null || !apk.exists()) return null;
        PackageInfo info = getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        return info != null && getPackageName().equals(info.packageName) ? info : null;
    }

    private static void borrar(File archivo) {
        if (archivo != null && archivo.exists()) {
            //noinspection ResultOfMethodCallIgnored
            archivo.delete();
        }
    }
}
