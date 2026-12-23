package club.jauria.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.SystemClock;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Manda tu posición durante la salida con el móvil bloqueado (v0.73.0). Es un servicio «en primer plano» de tipo
 * ubicación: Android lo deja vivir con la pantalla apagada a cambio de un aviso fijo («Jauría · compartiendo tu
 * ubicación», con «Parar»). Cada 20 segundos manda la última posición del GPS a `<sitio>/app/ubicacion` con el pase de
 * esa salida (no lleva tu sesión). La web contesta si sigue: cuando la salida acaba, pulsas «Ya estoy en casa» o «Dejar
 * de compartir», o el pase caduca, contesta que no y el servicio se para solo y quita el aviso. Sin cobertura, reintenta.
 */
public class UbicacionService extends Service implements LocationListener {
    static final String EMPEZAR = "club.jauria.app.EMPEZAR";
    static final String PARAR = "club.jauria.app.PARAR";
    static final String PASE = "pase";
    static final String TITULO = "titulo";
    private static final int AVISO = 7300;
    private static final long CADA = 20_000;
    /** Una posición más vieja que esto no se manda como si fuera de ahora. */
    private static final long VIEJA = 2 * 60_000;

    private HandlerThread hilo;
    private Handler trabajo;
    private LocationManager gps;
    private volatile Location ultima;
    private volatile String pase;
    private boolean porGps;
    private boolean porRed;

    private final Runnable vuelta = new Runnable() {
        @Override
        public void run() {
            // Si el GPS se encendió después de empezar, se engancha ahora.
            escuchar();
            mandar();
            if (pase != null) trabajo.postDelayed(this, CADA);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        hilo = new HandlerThread("jauria-ubicacion");
        hilo.start();
        trabajo = new Handler(hilo.getLooper());
        gps = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        SharedPreferences guardado = getSharedPreferences("ubicacion", MODE_PRIVATE);
        String accion = intent == null ? EMPEZAR : intent.getAction();
        if (PARAR.equals(accion)) {
            final String quitar = pase != null ? pase : guardado.getString(PASE, null);
            terminar();
            if (quitar != null) {
                // Se avisa a la web para que borre tu posición; luego se apaga del todo.
                trabajo.post(() -> avisarDeQueParo(quitar, id, 1));
            } else {
                stopSelf();
            }
            return START_NOT_STICKY;
        }

        String nuevo = intent == null ? guardado.getString(PASE, null) : intent.getStringExtra(PASE);
        String titulo = intent == null ? guardado.getString(TITULO, "la salida") : intent.getStringExtra(TITULO);
        if (titulo == null) titulo = "la salida";
        // Android exige enseñar el aviso enseguida, aunque luego se pare.
        if (!enPrimerPlano(titulo) || nuevo == null || !nuevo.matches("[0-9a-f]{64}")) {
            terminar();
            stopSelf();
            return START_NOT_STICKY;
        }
        guardado.edit().putString(PASE, nuevo).putString(TITULO, titulo).apply();
        boolean yaIba = pase != null;
        pase = nuevo;
        escuchar();
        if (!yaIba) trabajo.post(vuelta);
        return START_REDELIVER_INTENT;
    }

    private boolean enPrimerPlano(String titulo) {
        Intent abrirApp = getPackageManager().getLaunchIntentForPackage(getPackageName());
        int inmutable = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent abrir = abrirApp == null ? null : PendingIntent.getActivity(this, 0, abrirApp, inmutable | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent parar = PendingIntent.getService(this, 1, new Intent(this, UbicacionService.class).setAction(PARAR),
                inmutable | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder aviso = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, JauriaApp.CANAL_UBICACION)
                : new Notification.Builder(this);
        aviso.setSmallIcon(R.drawable.ic_aviso)
                .setContentTitle("Jauría · compartiendo tu ubicación")
                .setContentText("En «" + titulo + "». Se para sola al acabar la salida.")
                .setOngoing(true)
                .setColor(0xFFF97316)
                .addAction(new Notification.Action.Builder(R.drawable.ic_aviso, "Parar", parar).build());
        if (abrir != null) aviso.setContentIntent(abrir);
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(AVISO, aviso.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(AVISO, aviso.build());
            return true;
        } catch (RuntimeException e) {
            // Sin permiso de ubicación (o Android no deja ahora): no se empieza.
            return false;
        }
    }

    private synchronized void escuchar() {
        if (gps == null || pase == null) return;
        try {
            if (!porGps && gps.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                gps.requestLocationUpdates(LocationManager.GPS_PROVIDER, 10_000, 0, this, hilo.getLooper());
                porGps = true;
            }
            if (!porRed && gps.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                gps.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 15_000, 0, this, hilo.getLooper());
                porRed = true;
            }
        } catch (SecurityException | IllegalArgumentException e) {
            // Sin permiso: el primer envío dirá que no hay posición y se seguirá intentando.
        }
    }

    @Override
    public void onLocationChanged(Location donde) {
        Location antes = ultima;
        // El GPS manda más que la red: una de red solo vale si no hay una de GPS reciente.
        if (antes == null || LocationManager.GPS_PROVIDER.equals(donde.getProvider())
                || !LocationManager.GPS_PROVIDER.equals(antes.getProvider())
                || edad(antes) > 30_000) {
            ultima = donde;
        }
    }

    @Override public void onStatusChanged(String proveedor, int estado, Bundle extras) {}
    @Override public void onProviderEnabled(String proveedor) {}
    @Override public void onProviderDisabled(String proveedor) {}

    private static long edad(Location donde) {
        return (SystemClock.elapsedRealtimeNanos() - donde.getElapsedRealtimeNanos()) / 1_000_000;
    }

    /** En el hilo de trabajo: que la web borre tu posición. Sin cobertura, lo intenta unas cuantas veces más. */
    private void avisarDeQueParo(String quitar, int id, int intento) {
        if (llamar(quitar, null, true) == null && intento < 5 && !quitar.equals(pase)) {
            trabajo.postDelayed(() -> avisarDeQueParo(quitar, id, intento + 1), 5_000L * intento);
            return;
        }
        // Con su número: si mientras tanto se ha vuelto a compartir, no se apaga lo nuevo.
        stopSelf(id);
    }

    /** En el hilo de trabajo: manda la última posición y, si la web dice que se acabó, se para. */
    private void mandar() {
        String ahora = pase;
        Location donde = ultima;
        if (ahora == null || donde == null || edad(donde) > VIEJA) return;
        Boolean sigue = llamar(ahora, donde, false);
        if (Boolean.FALSE.equals(sigue) && ahora.equals(pase)) {
            new Handler(getMainLooper()).post(() -> {
                terminar();
                stopSelf();
            });
        }
    }

    /** POST a la web. Devuelve si sigue, o null si no se ha podido saber (sin cobertura, «Al ralentí»…). */
    private Boolean llamar(String elPase, Location donde, boolean parar) {
        HttpURLConnection conexion = null;
        try {
            JSONObject cuerpo = new JSONObject().put("pase", elPase);
            // El número de esta app: la web no acepta posiciones de apps de antes de la 0.74.2, que no preguntaban.
            cuerpo.put("app", numeroDeLaApp());
            if (parar) cuerpo.put("parar", true);
            if (donde != null) {
                cuerpo.put("lat", Double.parseDouble(String.format(Locale.ROOT, "%.5f", donde.getLatitude())));
                cuerpo.put("lon", Double.parseDouble(String.format(Locale.ROOT, "%.5f", donde.getLongitude())));
            }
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
            JSONObject respuesta = new JSONObject(texto.toString());
            return respuesta.has("sigue") ? respuesta.getBoolean("sigue") : null;
        } catch (Exception e) {
            return null;
        } finally {
            if (conexion != null) conexion.disconnect();
        }
    }

    @SuppressWarnings("deprecation")
    private long numeroDeLaApp() {
        try {
            android.content.pm.PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    private void terminar() {
        pase = null;
        trabajo.removeCallbacks(vuelta);
        if ((porGps || porRed) && gps != null) {
            try {
                gps.removeUpdates(this);
            } catch (SecurityException e) {
                // Nada que quitar.
            }
        }
        porGps = false;
        porRed = false;
        getSharedPreferences("ubicacion", MODE_PRIVATE).edit().clear().apply();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
    }

    @Override
    public void onDestroy() {
        if ((porGps || porRed) && gps != null) {
            try {
                gps.removeUpdates(this);
            } catch (SecurityException e) {
                // Nada que quitar.
            }
        }
        hilo.quitSafely();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
