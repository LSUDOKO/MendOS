package app.mendos

import android.app.Application
import com.google.firebase.Firebase
import com.google.firebase.appcheck.appCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory
import com.google.firebase.initialize
import com.google.firebase.remoteconfig.remoteConfig
import com.google.firebase.remoteconfig.remoteConfigSettings

class MendApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Firebase.initialize(this)
        // App Check first: Firebase AI Logic rejects calls without a token.
        // Debug builds print a debug token to logcat ("DebugAppCheckProvider") to register in the console.
        Firebase.appCheck.installAppCheckProviderFactory(
            if (BuildConfig.DEBUG) DebugAppCheckProviderFactory.getInstance()
            else PlayIntegrityAppCheckProviderFactory.getInstance(),
        )
        Firebase.remoteConfig.apply {
            setConfigSettingsAsync(remoteConfigSettings { minimumFetchIntervalInSeconds = 3600 })
            setDefaultsAsync(RC_DEFAULTS)
            fetchAndActivate()
        }
    }

    companion object {
        // Same keys and defaults as apps/web/src/firebase/config.ts.
        val RC_DEFAULTS = mapOf(
            "cloud_model_fast" to "gemini-3.5-flash-lite",
            "commit_threshold" to 0.75,
            "uncertainty_escalate_threshold" to 0.6,
            "cloud_kill_switch" to false,
            "hazard_locked_classes" to "[]",
        )
    }
}
