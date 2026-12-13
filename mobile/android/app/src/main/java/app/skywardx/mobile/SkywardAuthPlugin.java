package app.skywardx.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "SkywardAuth")
public class SkywardAuthPlugin extends Plugin {
    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "skywardx_session_key_v1";
    private static final String PREFS_NAME = "skywardx_secure_auth";
    private static final String PREF_TOKEN_KEY = "session_token_enc";
    private static final String AES_GCM = "AES/GCM/NoPadding";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private SecretKey getOrCreateKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) {
            KeyStore.Entry entry = ks.getEntry(KEY_ALIAS, null);
            if (entry instanceof KeyStore.SecretKeyEntry) {
                return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
            }
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build();
        kg.init(spec);
        return kg.generateKey();
    }

    private SharedPreferences securePrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private void storeEncryptedToken(String token) throws Exception {
        SecretKey key = getOrCreateKey();
        Cipher cipher = Cipher.getInstance(AES_GCM);
        cipher.init(Cipher.ENCRYPT_MODE, key);
        byte[] iv = cipher.getIV();
        byte[] ct = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
        String encoded = Base64.encodeToString(iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
        securePrefs().edit().putString(PREF_TOKEN_KEY, encoded).apply();
    }

    private String readEncryptedToken() {
        String encoded = securePrefs().getString(PREF_TOKEN_KEY, null);
        if (encoded == null || !encoded.contains(":")) return null;
        try {
            String[] parts = encoded.split(":", 2);
            byte[] iv = Base64.decode(parts[0], Base64.NO_WRAP);
            byte[] ct = Base64.decode(parts[1], Base64.NO_WRAP);
            SecretKey key = getOrCreateKey();
            Cipher cipher = Cipher.getInstance(AES_GCM);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
            byte[] pt = cipher.doFinal(ct);
            return new String(pt, StandardCharsets.UTF_8);
        } catch (Exception e) {
            clearStoredToken();
            return null;
        }
    }

    private void clearStoredToken() {
        securePrefs().edit().remove(PREF_TOKEN_KEY).apply();
    }

    @PluginMethod
    public void signInWithGoogle(PluginCall call) {
        String serverClientId = call.getString("serverClientId", "");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("google_unconfigured", "Google Web Client ID is not configured.");
            return;
        }
        String nonce = call.getString("nonce");
        GetGoogleIdOption.Builder builder = new GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(serverClientId.trim())
            .setAutoSelectEnabled(false);
        if (nonce != null && !nonce.trim().isEmpty()) {
            builder.setNonce(nonce.trim());
        }
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(builder.build())
            .build();
        CredentialManager cm = CredentialManager.create(getContext());
        cm.getCredentialAsync(
            getActivity(),
            request,
            null,
            executor,
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    Credential credential = result.getCredential();
                    if (credential instanceof CustomCredential &&
                        GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        try {
                            GoogleIdTokenCredential gid = GoogleIdTokenCredential.createFrom(credential.getData());
                            JSObject ret = new JSObject();
                            ret.put("idToken", gid.getIdToken());
                            ret.put("email", gid.getId());
                            ret.put("displayName", gid.getDisplayName() != null ? gid.getDisplayName() : "");
                            call.resolve(ret);
                        } catch (Exception e) {
                            call.reject("google_verify_failed", e.getMessage(), e);
                        }
                    } else {
                        call.reject("google_verify_failed", "Unexpected credential type.");
                    }
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        call.reject("google_cancelled", "Cancelled");
                    } else {
                        call.reject("google_verify_failed", e.getMessage(), e);
                    }
                }
            }
        );
    }

    @PluginMethod
    public void signOutGoogle(PluginCall call) {
        clearStoredToken();
        CredentialManager cm = CredentialManager.create(getContext());
        cm.clearCredentialStateAsync(
            new ClearCredentialStateRequest(),
            null,
            executor,
            new CredentialManagerCallback<Void, ClearCredentialException>() {
                @Override
                public void onResult(Void result) {
                    call.resolve();
                }

                @Override
                public void onError(@NonNull ClearCredentialException e) {
                    call.resolve();
                }
            }
        );
    }

    @PluginMethod
    public void saveSessionToken(PluginCall call) {
        String token = call.getString("token", "");
        if (token == null || token.trim().isEmpty()) {
            clearStoredToken();
            call.resolve();
            return;
        }
        try {
            storeEncryptedToken(token.trim());
            call.resolve();
        } catch (Exception e) {
            call.reject("keystore_error", e.getMessage(), e);
        }
    }

    @PluginMethod
    public void getSessionToken(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("token", readEncryptedToken());
        call.resolve(ret);
    }

    @PluginMethod
    public void clearSessionToken(PluginCall call) {
        clearStoredToken();
        call.resolve();
    }
}
