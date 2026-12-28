package dev.mimir.phase0;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SqlitePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
