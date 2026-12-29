package de.milchwerk.app;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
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

/** Nur während des freiwilligen Gerätetests. Keine Gerätekennung und keine zusätzlichen Rechte. */
@CapacitorPlugin(name = "MilchwerkMessung")
public class MessungPlugin extends Plugin {
    private boolean wach;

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

    @Override protected void handleOnPause() { bildschirm(false); }
    @Override protected void handleOnDestroy() { bildschirm(false); }

    @PluginMethod
    public void stand(PluginCall call) {
        JSObject data = new JSObject();
        Display display = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? getActivity().getDisplay() : getActivity().getWindowManager().getDefaultDisplay();
        float max = display.getRefreshRate();
        for (Display.Mode mode : display.getSupportedModes()) max = Math.max(max, mode.getRefreshRate());
        data.put("displayHz", display.getRefreshRate());
        data.put("maxHz", max);
        PowerManager power = getContext().getSystemService(PowerManager.class);
        if (power != null) {
            data.put("energiesparen", power.isPowerSaveMode());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) data.put("thermik", power.getCurrentThermalStatus());
        }
        // Android liefert die Temperatur des Akkus in Zehntelgrad, keine Prozessortemperatur.
        Intent info = null;
        try {
            info = getContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        } catch (SecurityException ignored) {
            // Der Bericht funktioniert auch auf Geräten ohne öffentlich lesbare Akkudaten.
        }
        if (info != null) {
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
