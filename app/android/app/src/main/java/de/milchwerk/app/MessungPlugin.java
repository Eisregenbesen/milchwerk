package de.milchwerk.app;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Debug;
import android.os.PowerManager;
import android.view.Display;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Im Spiel nur Displaytakt, Energiesparmodus und Wärmestufe. Die übrigen Daten nur beim freiwilligen Test. */
@CapacitorPlugin(name = "MilchwerkMessung")
public class MessungPlugin extends Plugin {
    private boolean wach;
    private boolean pausiert;
    private Float vorher;
    private volatile int wunsch;

    private Display display() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? getActivity().getDisplay() : getActivity().getWindowManager().getDefaultDisplay();
    }

    private boolean kann(Display d, int hz) {
        if (d == null) return false;
        Display.Mode aktuell = d.getMode();
        for (Display.Mode m : d.getSupportedModes()) {
            if (m.getPhysicalWidth() == aktuell.getPhysicalWidth() &&
                m.getPhysicalHeight() == aktuell.getPhysicalHeight() &&
                Math.abs(m.getRefreshRate() - hz) <= 1f) return true;
        }
        return false;
    }

    // Ein Hinweis für dieses Fenster. Android darf ihn ignorieren. Niemals einen
    // Modus mit anderer Auflösung wählen oder die Systemeinstellung verändern.
    private void fenstertakt(int hz) {
        if (pausiert || (hz != 60 && hz != 90) || !kann(display(), hz)) hz = 0;
        if (hz == wunsch) return;
        android.view.Window fenster = getActivity().getWindow();
        WindowManager.LayoutParams p = fenster.getAttributes();
        if (vorher == null) vorher = p.preferredRefreshRate;
        p.preferredRefreshRate = hz == 0 ? vorher : (float)hz;
        fenster.setAttributes(p);
        wunsch = hz;
        if (hz == 0) vorher = null;
    }

    @PluginMethod
    public void takt(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                fenstertakt(call.getInt("hz", 0));
                call.resolve();
            } catch (RuntimeException e) { call.reject("Display", e); }
        });
    }

    private void bildschirm(boolean an) {
        if (an == wach) return;
        wach = an;
        if (an) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @PluginMethod
    public void wach(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            bildschirm(call.getBoolean("an", false));
            call.resolve();
        });
    }

    @Override protected void handleOnPause() { pausiert = true; bildschirm(false); fenstertakt(0); }
    @Override protected void handleOnResume() { pausiert = false; }
    @Override protected void handleOnDestroy() { bildschirm(false); fenstertakt(0); }

    private void leseKlima(JSObject data) {
        Display d = display();
        if (d != null) {
            data.put("displayHz", d.getRefreshRate());
            data.put("kann90", kann(d, 90));
            data.put("kann60", kann(d, 60));
            data.put("wunschHz", wunsch);
        }
        PowerManager power = getContext().getSystemService(PowerManager.class);
        if (power != null) {
            data.put("energiesparen", power.isPowerSaveMode());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) data.put("thermik", power.getCurrentThermalStatus());
        }
    }

    @PluginMethod
    public void klima(PluginCall call) {
        JSObject data = new JSObject();
        leseKlima(data);
        call.resolve(data);
    }

    // Kumulative ART-Zähler des App-Prozesses. Keine JavaScript- oder GPU-Zeiten.
    // Fehlende Werte auslassen. Keine zusätzliche Speicherbereinigung auslösen.
    private void artWert(JSObject data, String feld, String name) {
        try {
            String wert = Debug.getRuntimeStat("art.gc." + name);
            if (wert != null) data.put(feld, Long.parseLong(wert));
        } catch (RuntimeException ignored) { }
    }

    @PluginMethod
    public void stand(PluginCall call) {
        JSObject data = new JSObject();
        Display d = display();
        if (d != null) {
            float max = d.getRefreshRate();
            for (Display.Mode mode : d.getSupportedModes()) max = Math.max(max, mode.getRefreshRate());
            data.put("maxHz", max);
        }
        leseKlima(data);
        // Nur dieser Prozess. Android kann den WebView-Renderer in einem eigenen
        // Prozess führen. Java und native Belegung nicht zum PSS addieren.
        Debug.MemoryInfo speicher = new Debug.MemoryInfo();
        Debug.getMemoryInfo(speicher);
        data.put("appPssKiB", speicher.getTotalPss());
        data.put("privatKiB", speicher.getTotalPrivateDirty() + speicher.getTotalPrivateClean());
        try {
            data.put("grafikKiB", Integer.parseInt(speicher.getMemoryStat("summary.graphics")));
        } catch (NumberFormatException ignored) { }
        artWert(data, "artGcAnzahl", "gc-count");
        artWert(data, "artGcMs", "gc-time");
        artWert(data, "artBlockAnzahl", "blocking-gc-count");
        artWert(data, "artBlockMs", "blocking-gc-time");
        Runtime runtime = Runtime.getRuntime();
        data.put("javaHeapKiB", (runtime.totalMemory() - runtime.freeMemory()) / 1024L);
        data.put("nativeHeapKiB", Debug.getNativeHeapAllocatedSize() / 1024L);
        BatteryManager akku = getContext().getSystemService(BatteryManager.class);
        if (akku != null) {
            // Der Zähler gehört dem ganzen Telefon. Manche Hersteller liefern
            // keinen Wert, dann fehlen Feld und Verbrauch im Bericht.
            try {
                long rest = akku.getLongProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER);
                if (rest > 0) data.put("ladungUAh", rest);
            } catch (RuntimeException ignored) { }
        }
        // Android liefert die Temperatur des Akkus in Zehntelgrad, keine Prozessortemperatur.
        Intent info = null;
        try {
            info = getContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        } catch (SecurityException ignored) {
            // Der Bericht funktioniert auch auf Geräten ohne öffentlich lesbare Akkudaten.
        }
        if (info != null) {
            int von = info.getIntExtra(BatteryManager.EXTRA_SCALE, 0);
            int stand = info.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
            if (von > 0 && stand >= 0 && stand <= von) data.put("akkuProzent", 100.0 * stand / von);
            if (info.hasExtra(BatteryManager.EXTRA_TEMPERATURE))
                data.put("akkuC", info.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0);
            data.put("amStrom", info.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
        }
        call.resolve(data);
    }

    @PluginMethod
    public void speichern(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json").putExtra(Intent.EXTRA_TITLE, call.getString("name", "Milchwerk.json"));
        getActivity().runOnUiThread(() -> {
            try {
                startActivityForResult(call, intent, "datei");
            } catch (RuntimeException e) {
                call.reject("Dateiauswahl", e);
            }
        });
    }

    @ActivityCallback
    private void datei(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent ziel = result.getData();
        JSObject status = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || ziel == null || ziel.getData() == null) {
            status.put("gespeichert", false);
            call.resolve(status);
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(ziel.getData(), "wt")) {
                if (out == null) throw new java.io.IOException();
                out.write(call.getString("json", "").getBytes(StandardCharsets.UTF_8));
            } catch (Exception e) {
                call.reject("JSON", e);
                return;
            }
            status.put("gespeichert", true);
            call.resolve(status);
        });
    }
}
