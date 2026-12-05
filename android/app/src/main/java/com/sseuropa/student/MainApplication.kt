package com.sseuropa.student

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Reloads the app after a switch to or from Urdu (right-to-left layout).
          add(AppRestartPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
    createNotificationChannel()
  }

  /** Push notifications arrive on this channel (its id is in firebase.json). Shown as pop-ups with sound. */
  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel("sseuropa_notifications", getString(R.string.notification_channel_name), NotificationManager.IMPORTANCE_HIGH)
    channel.description = getString(R.string.notification_channel_description)
    getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }
}
