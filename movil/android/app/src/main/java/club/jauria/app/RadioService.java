package club.jauria.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.media.ToneGenerator;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.SystemClock;
import android.view.KeyEvent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.Set;

/**
 * La radio de la ruta con el móvil bloqueado (v0.75.0). Servicio «en primer plano» de tipo micrófono y sonido: Android
 * lo deja vivir con la pantalla apagada a cambio de un aviso fijo («Jauría · radio de la ruta», con «Hablar» y
 * «Apagar»). Cada 3 segundos pregunta a `<sitio>/app/radio`, con el pase de la salida, si hay voces nuevas de los demás
 * y las pone una detrás de otra (bajando la música si suena algo). Para hablar: «Hablar» en el aviso o el botón de
 * pausa del casco o de los auriculares; otra vez para mandar (como mucho 30 segundos). Un pitido al empezar y otro al
 * mandar. Si hay un intercomunicador por Bluetooth, intenta grabar con su micrófono. La web dice cuándo se acaba (fin de
 * la salida, «Ya estoy en casa», «Apagar» en la pantalla): entonces se para solo.
 */
public class RadioService extends Service {
    static final String EMPEZAR = "club.jauria.app.radio.EMPEZAR";
    static final String HABLAR = "club.jauria.app.radio.HABLAR";
    static final String APAGAR = "club.jauria.app.radio.APAGAR";
    static final String PASE = "pase";
    static final String TITULO = "titulo";
    private static final int AVISO = 7500;
    private static final long CADA = 3_000;
    private static final long MAXIMO_MS = 30_000;
    private static final long MINIMO_MS = 400;

    private HandlerThread hilo;
    private Handler trabajo;
    private Handler principal;
    private AudioManager sonido;
    private MediaSession sesion;
    private ToneGenerator pitidos;
    private AudioFocusRequest foco;

    private volatile String pase;
    private String titulo = "la salida";
    /** Desde cuándo preguntar, con la hora del servidor (el reloj del móvil puede ir mal). */
    private volatile String desde;
    private final Set<String> oidas = new HashSet<>();
    private final ArrayDeque<String[]> cola = new ArrayDeque<>();
    private MediaPlayer reproductor;
    private MediaRecorder grabadora;
    private File grabacion;
    private long grabandoDesde;

    private final Runnable vuelta = new Runnable() {
        @Override
        public void run() {
            escuchar();
            if (pase != null) trabajo.postDelayed(this, CADA);
        }
    };
    private final Runnable tope = this::mandar;

    @Override
    public void onCreate() {
        super.onCreate();
        hilo = new HandlerThread("jauria-radio");
        hilo.start();
        trabajo = new Handler(hilo.getLooper());
        principal = new Handler(getMainLooper());
        sonido = (AudioManager) getSystemService(AUDIO_SERVICE);
        try {
            pitidos = new ToneGenerator(AudioManager.STREAM_MUSIC, 80);
        } catch (RuntimeException e) {
            pitidos = null;
        }
        botonDelCasco();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        SharedPreferences guardado = getSharedPreferences("radio", MODE_PRIVATE);
        String accion = intent == null ? EMPEZAR : intent.getAction();
        if (APAGAR.equals(accion)) {
            final String quitar = pase != null ? pase : guardado.getString(PASE, null);
            terminar();
            if (quitar != null) {
                trabajo.post(() -> avisarDeQueApago(quitar, id, 1));
            } else {
                stopSelf();
            }
            return START_NOT_STICKY;
        }
        if (HABLAR.equals(accion)) {
            if (pase == null) {
                stopSelf();
                return START_NOT_STICKY;
            }
            alternar();
            return START_REDELIVER_INTENT;
        }

        String nuevo = intent == null ? guardado.getString(PASE, null) : intent.getStringExtra(PASE);
        String nombre = intent == null ? guardado.getString(TITULO, "la salida") : intent.getStringExtra(TITULO);
        if (nombre != null) titulo = nombre;
        if (!enPrimerPlano() || nuevo == null || !nuevo.matches("[0-9a-f]{64}")) {
            terminar();
            stopSelf();
            return START_NOT_STICKY;
        }
        guardado.edit().putString(PASE, nuevo).putString(TITULO, titulo).apply();
        boolean yaIba = pase != null;
        pase = nuevo;
        if (sesion != null) sesion.setActive(true);
        if (!yaIba) trabajo.post(vuelta);
        return START_REDELIVER_INTENT;
    }

    // ---------- El aviso fijo ----------

    private Notification aviso() {
        int inmutable = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent abrirApp = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent abrir = abrirApp == null ? null : PendingIntent.getActivity(this, 0, abrirApp, inmutable | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent hablar = PendingIntent.getService(this, 2, new Intent(this, RadioService.class).setAction(HABLAR),
                inmutable | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent apagar = PendingIntent.getService(this, 3, new Intent(this, RadioService.class).setAction(APAGAR),
                inmutable | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean grabando = grabadora != null;
        Notification.Builder aviso = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, JauriaApp.CANAL_RADIO)
                : new Notification.Builder(this);
        aviso.setSmallIcon(R.drawable.ic_aviso)
                .setContentTitle(grabando ? "Jauría · hablando…" : "Jauría · radio de la ruta")
                .setContentText(grabando ? "Pulsa «Mandar» (o el botón del casco) cuando acabes."
                        : "En «" + titulo + "». Para hablar: «Hablar» o el botón de pausa del casco.")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setColor(0xFFF97316)
                .addAction(new Notification.Action.Builder(R.drawable.ic_aviso, grabando ? "Mandar" : "Hablar", hablar).build())
                .addAction(new Notification.Action.Builder(R.drawable.ic_aviso, "Apagar", apagar).build());
        aviso.setVisibility(Notification.VISIBILITY_PUBLIC);
        if (abrir != null) aviso.setContentIntent(abrir);
        return aviso.build();
    }

    private boolean enPrimerPlano() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                startForeground(AVISO, aviso(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else if (Build.VERSION.SDK_INT >= 29) {
                startForeground(AVISO, aviso(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(AVISO, aviso());
            }
            return true;
        } catch (RuntimeException e) {
            // Sin permiso de micrófono (o Android no deja ahora): no se enciende.
            return false;
        }
    }

    private void repintarAviso() {
        NotificationManager avisos = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (avisos != null && pase != null) avisos.notify(AVISO, aviso());
    }

    // ---------- El botón del casco ----------

    /** El botón de pausa del casco o de los auriculares (Bluetooth o de cable) empieza y termina de hablar. */
    @SuppressWarnings("deprecation") // getParcelableExtra: la forma nueva es de Android 13
    private void botonDelCasco() {
        try {
            sesion = new MediaSession(this, "jauria-radio");
            sesion.setCallback(new MediaSession.Callback() {
                @Override
                public boolean onMediaButtonEvent(Intent boton) {
                    KeyEvent tecla = boton.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
                    if (tecla == null || tecla.getAction() != KeyEvent.ACTION_DOWN || tecla.getRepeatCount() > 0) return true;
                    switch (tecla.getKeyCode()) {
                        case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
                        case KeyEvent.KEYCODE_MEDIA_PLAY:
                        case KeyEvent.KEYCODE_MEDIA_PAUSE:
                        case KeyEvent.KEYCODE_HEADSETHOOK:
                            if (pase != null) alternar();
                            return true;
                        default:
                            return super.onMediaButtonEvent(boton);
                    }
                }
            });
            sesion.setPlaybackState(new PlaybackState.Builder()
                    .setActions(PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE)
                    .setState(PlaybackState.STATE_PLAYING, 0, 1f)
                    .build());
        } catch (RuntimeException e) {
            sesion = null;
        }
    }

    private void pitar(int tono, int ms) {
        try {
            if (pitidos != null) pitidos.startTone(tono, ms);
        } catch (RuntimeException e) {
            // Sin pitido: sigue igual.
        }
    }

    // ---------- Oír ----------

    /** En el hilo de trabajo: pregunta si hay voces nuevas; si la web dice que se acabó, se para. */
    private void escuchar() {
        String ahora = pase;
        if (ahora == null) return;
        JSONObject respuesta;
        try {
            JSONObject cuerpo = new JSONObject().put("pase", ahora).put("app", numeroDeLaApp());
            if (desde != null) cuerpo.put("desde", desde);
            respuesta = Web.json(getString(R.string.sitio) + "/app/radio", cuerpo);
        } catch (Exception e) {
            return; // Sin cobertura: en la siguiente vuelta.
        }
        if (respuesta == null) return;
        if (!respuesta.optBoolean("sigue", true)) {
            if (ahora.equals(pase)) principal.post(() -> {
                terminar();
                stopSelf();
            });
            return;
        }
        JSONArray voces = respuesta.optJSONArray("voces");
        String ultima = null;
        final ArrayDeque<String[]> nuevas = new ArrayDeque<>();
        if (voces != null) {
            for (int i = 0; i < voces.length(); i++) {
                JSONObject voz = voces.optJSONObject(i);
                if (voz == null) continue;
                ultima = voz.optString("en", ultima);
                String id = voz.optString("id");
                String url = voz.optString("url");
                if (id.isEmpty() || !url.startsWith("https://") || !oidas.add(id)) continue;
                nuevas.add(new String[] {url, voz.optString("quien", "Alguien")});
            }
        }
        // La primera vez no suena lo de antes: solo lo que llegue desde ahora.
        boolean primera = desde == null;
        // Si vinieron 10 (el tope), se sigue desde la última; si no, desde lo que diga el servidor (su hora menos unos
        // segundos, por lo que se estaba subiendo justo entonces), sin repetir gracias a `oidas`.
        String siguienteDesde = respuesta.optString("desde", "");
        desde = voces != null && voces.length() >= 10 && ultima != null ? ultima : (siguienteDesde.isEmpty() ? desde : siguienteDesde);
        if (primera || nuevas.isEmpty()) return;
        principal.post(() -> {
            cola.addAll(nuevas);
            sonarSiguiente();
        });
    }

    /** En el hilo principal: pone la siguiente voz de la cola si no está sonando ni grabando nada. */
    private void sonarSiguiente() {
        if (reproductor != null || grabadora != null || pase == null) return;
        String[] siguiente = cola.poll();
        if (siguiente == null) {
            soltarFoco();
            return;
        }
        pedirFoco();
        MediaPlayer voz = new MediaPlayer();
        reproductor = voz;
        try {
            voz.setAudioAttributes(atributos());
            voz.setDataSource(siguiente[0]);
            voz.setOnPreparedListener(MediaPlayer::start);
            voz.setOnCompletionListener(fin -> siguienteVoz(fin));
            voz.setOnErrorListener((fallo, que, extra) -> {
                siguienteVoz(fallo);
                return true;
            });
            voz.prepareAsync();
        } catch (IOException | RuntimeException e) {
            siguienteVoz(voz);
        }
    }

    private void siguienteVoz(MediaPlayer acabado) {
        try {
            acabado.release();
        } catch (RuntimeException e) {
            // Ya estaba suelto.
        }
        if (reproductor == acabado) reproductor = null;
        sonarSiguiente();
    }

    private static AudioAttributes atributos() {
        // Como las indicaciones del navegador del móvil: bajan la música un momento y suenan por el casco.
        return new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();
    }

    @SuppressWarnings("deprecation")
    private void pedirFoco() {
        if (sonido == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            if (foco == null) {
                foco = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(atributos()).build();
            }
            sonido.requestAudioFocus(foco);
        } else {
            sonido.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
        }
    }

    @SuppressWarnings("deprecation")
    private void soltarFoco() {
        if (sonido == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            if (foco != null) sonido.abandonAudioFocusRequest(foco);
        } else {
            sonido.abandonAudioFocus(null);
        }
    }

    // ---------- Hablar ----------

    /** En el hilo principal (también desde el aviso o el botón): empieza a grabar o manda lo grabado. */
    private void alternar() {
        if (android.os.Looper.myLooper() != getMainLooper()) {
            principal.post(this::alternar);
            return;
        }
        if (grabadora == null) empezarAGrabar();
        else mandar();
    }

    @SuppressWarnings("deprecation")
    private void empezarAGrabar() {
        // Si está sonando alguien, se corta: quien habla manda.
        if (reproductor != null) {
            try {
                reproductor.stop();
                reproductor.release();
            } catch (RuntimeException e) {
                // Nada.
            }
            reproductor = null;
        }
        microDelCasco(true);
        try {
            grabacion = File.createTempFile("voz", ".m4a", getCacheDir());
            MediaRecorder nueva = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
            nueva.setAudioSource(MediaRecorder.AudioSource.MIC);
            nueva.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            nueva.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            nueva.setAudioChannels(1);
            nueva.setAudioSamplingRate(22_050);
            nueva.setAudioEncodingBitRate(32_000);
            nueva.setMaxDuration((int) MAXIMO_MS);
            nueva.setOutputFile(grabacion.getAbsolutePath());
            nueva.prepare();
            pitar(ToneGenerator.TONE_PROP_BEEP, 150);
            nueva.start();
            grabadora = nueva;
            grabandoDesde = SystemClock.elapsedRealtime();
            principal.postDelayed(tope, MAXIMO_MS);
            repintarAviso();
        } catch (IOException | RuntimeException e) {
            // Sin micrófono ahora (otra app lo usa, una llamada…): un pitido de error y sigue escuchando.
            if (grabacion != null && !grabacion.delete()) grabacion.deleteOnExit();
            grabacion = null;
            microDelCasco(false);
            pitar(ToneGenerator.TONE_PROP_NACK, 300);
            // Lo que había en la cola sigue sonando.
            sonarSiguiente();
        }
    }

    /** En el hilo principal: para de grabar y manda el audio (en el hilo de trabajo). */
    private void mandar() {
        principal.removeCallbacks(tope);
        MediaRecorder acabada = grabadora;
        File fichero = grabacion;
        grabadora = null;
        grabacion = null;
        if (acabada == null) return;
        long ms = SystemClock.elapsedRealtime() - grabandoDesde;
        boolean bien = true;
        try {
            acabada.stop();
        } catch (RuntimeException e) {
            bien = false; // Demasiado corto: no hay nada que mandar.
        }
        acabada.release();
        microDelCasco(false);
        repintarAviso();
        if (!bien || ms < MINIMO_MS || fichero == null) {
            if (fichero != null && !fichero.delete()) fichero.deleteOnExit();
            pitar(ToneGenerator.TONE_PROP_NACK, 200);
            sonarSiguiente();
            return;
        }
        final String elPase = pase;
        final long duracion = Math.min(ms, MAXIMO_MS);
        trabajo.post(() -> {
            boolean mandado = false;
            try {
                byte[] datos = leer(fichero);
                Object[] resultado = Web.fichero(getString(R.string.sitio) + "/app/radio",
                        new String[][] {{"pase", elPase}, {"ms", Long.toString(duracion)}}, "audio", "audio/mp4", datos);
                mandado = ((Integer) resultado[0]) == 200;
            } catch (Exception e) {
                mandado = false;
            } finally {
                if (!fichero.delete()) fichero.deleteOnExit();
            }
            final boolean ok = mandado;
            principal.post(() -> {
                pitar(ok ? ToneGenerator.TONE_PROP_ACK : ToneGenerator.TONE_PROP_NACK, ok ? 200 : 400);
                sonarSiguiente();
            });
        });
    }

    private static byte[] leer(File fichero) throws IOException {
        byte[] datos = new byte[(int) fichero.length()];
        try (FileInputStream entrada = new FileInputStream(fichero)) {
            int leidos = 0;
            while (leidos < datos.length) {
                int n = entrada.read(datos, leidos, datos.length - leidos);
                if (n < 0) break;
                leidos += n;
            }
        }
        return datos;
    }

    /** Con un intercomunicador o auriculares Bluetooth, grabar con su micrófono (el del móvil va en el bolsillo). */
    @SuppressWarnings("deprecation")
    private void microDelCasco(boolean encender) {
        if (sonido == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                if (encender) {
                    for (AudioDeviceInfo aparato : sonido.getAvailableCommunicationDevices()) {
                        if (aparato.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO) {
                            sonido.setCommunicationDevice(aparato);
                            break;
                        }
                    }
                } else {
                    sonido.clearCommunicationDevice();
                }
            } else if (sonido.isBluetoothScoAvailableOffCall()) {
                if (encender) sonido.startBluetoothSco();
                else sonido.stopBluetoothSco();
            }
        } catch (RuntimeException e) {
            // Sin Bluetooth o sin permiso: se graba con el micrófono del móvil.
        }
    }

    // ---------- Apagar ----------

    @SuppressWarnings("deprecation")
    private long numeroDeLaApp() {
        try {
            android.content.pm.PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    /** En el hilo de trabajo: que la web quite el pase. Sin cobertura, unas cuantas veces más (si no, caduca solo). */
    private void avisarDeQueApago(String quitar, int id, int intento) {
        JSONObject respuesta = null;
        try {
            respuesta = Web.json(getString(R.string.sitio) + "/app/radio", new JSONObject().put("pase", quitar).put("parar", true));
        } catch (Exception e) {
            // Sin red: se intenta otra vez.
        }
        if (respuesta == null && intento < 5 && !quitar.equals(pase)) {
            trabajo.postDelayed(() -> avisarDeQueApago(quitar, id, intento + 1), 5_000L * intento);
            return;
        }
        // Con su número: si mientras tanto se ha vuelto a encender, no se apaga la nueva.
        stopSelf(id);
    }

    private void terminar() {
        pase = null;
        desde = null;
        trabajo.removeCallbacks(vuelta);
        principal.removeCallbacks(tope);
        cola.clear();
        oidas.clear();
        if (grabadora != null) {
            try {
                grabadora.stop();
            } catch (RuntimeException e) {
                // Nada que guardar.
            }
            grabadora.release();
            grabadora = null;
            microDelCasco(false);
        }
        if (grabacion != null && !grabacion.delete()) grabacion.deleteOnExit();
        grabacion = null;
        if (reproductor != null) {
            try {
                reproductor.release();
            } catch (RuntimeException e) {
                // Ya estaba suelto.
            }
            reproductor = null;
        }
        soltarFoco();
        if (sesion != null) sesion.setActive(false);
        getSharedPreferences("radio", MODE_PRIVATE).edit().clear().apply();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
    }

    @Override
    public void onDestroy() {
        if (pase != null) terminar();
        if (sesion != null) sesion.release();
        if (pitidos != null) pitidos.release();
        hilo.quitSafely();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
