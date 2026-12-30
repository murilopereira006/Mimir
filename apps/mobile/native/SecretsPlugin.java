package dev.mimir.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

/**
 * Keeps the refresh token of each server, encrypted with a key that never leaves the Android Keystore.
 * The empty slot name is the single server of earlier versions.
 */
@CapacitorPlugin(name = "MimirSecrets")
public class SecretsPlugin extends Plugin {

    private static final String ALIAS = "mimir-refresh";
    private static final String STORE = "mimir-secrets";

    @PluginMethod
    public void set(PluginCall call) {
        try {
            String value = call.getString("value");
            String slot = slot(call);
            SharedPreferences.Editor editor = preferences().edit();
            if (value == null) {
                editor.remove("iv" + slot).remove("value" + slot);
            } else {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, key());
                editor.putString("iv" + slot, encode(cipher.getIV()));
                editor.putString("value" + slot, encode(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8))));
            }
            if (!editor.commit()) throw new IllegalStateException("The token was not written");
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    @PluginMethod
    public void get(PluginCall call) {
        JSObject answer = new JSObject();
        try {
            String iv = preferences().getString("iv" + slot(call), null);
            String value = preferences().getString("value" + slot(call), null);
            if (iv == null || value == null) {
                answer.put("value", JSONObject.NULL);
            } else {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, decode(iv)));
                answer.put("value", new String(cipher.doFinal(decode(value)), StandardCharsets.UTF_8));
            }
            call.resolve(answer);
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    private static String slot(PluginCall call) {
        String key = call.getString("key", "");
        return key.isEmpty() ? "" : "." + key;
    }

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }

    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(
            new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        );
        return generator.generateKey();
    }

    private static String encode(byte[] bytes) {
        return Base64.encodeToString(bytes, Base64.NO_WRAP);
    }

    private static byte[] decode(String text) {
        return Base64.decode(text, Base64.NO_WRAP);
    }
}
