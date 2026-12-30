package dev.mimir.app;

import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Asks for the local network, which Android 17 blocks until the user allows it. */
@CapacitorPlugin(
    name = "MimirNetwork",
    permissions = { @Permission(alias = "local", strings = { "android.permission.ACCESS_LOCAL_NETWORK" }) }
)
public class NetworkPlugin extends Plugin {

    @PluginMethod
    public void requestLocalNetwork(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 37 && getPermissionState("local") != PermissionState.GRANTED) {
            requestPermissionForAlias("local", call, "answered");
        } else {
            answer(call, true);
        }
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        answer(call, getPermissionState("local") == PermissionState.GRANTED);
    }

    private static void answer(PluginCall call, boolean granted) {
        JSObject result = new JSObject();
        result.put("granted", granted);
        call.resolve(result);
    }
}
