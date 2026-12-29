package de.milchwerk.app;

import android.os.Bundle;
import android.view.Window;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(MessungPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        immersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // Nach dem Zurückkommen (Benachrichtigung, App-Wechsel) die Leisten wieder ausblenden.
        if (hasFocus) immersive();
    }

    /**
     * Vollbild fürs Spiel: Status- und Navigationsleiste aus. Ein Wisch vom Rand zeigt sie kurz an,
     * danach verschwinden sie wieder. So schließt ein Tipp am unteren Rand nie versehentlich das Spiel.
     */
    private void immersive() {
        Window window = getWindow();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }
}
