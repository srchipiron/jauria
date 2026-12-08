package club.jauria.app;

import com.google.androidbrowserhelper.locationdelegation.LocationDelegationExtraCommandHandler;

/**
 * El servicio por el que Chrome habla con la app. Desde que la app pide el permiso de ubicación (v0.73.0), Chrome le
 * pasa a ella las peticiones de ubicación de la web («Estoy aquí», «Compartir mi ubicación»): sin este manejador nadie
 * las contestaba y la web decía «No hemos podido saber dónde estás» aunque dieras el permiso (8/12/2026).
 */
public class DelegationService extends com.google.androidbrowserhelper.trusted.DelegationService {
    @Override
    public void onCreate() {
        super.onCreate();
        registerExtraCommandHandler(new LocationDelegationExtraCommandHandler());
    }
}
