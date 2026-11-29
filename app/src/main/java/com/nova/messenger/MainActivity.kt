package com.nova.messenger

import android.app.Activity
import android.content.Context
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.*
import androidx.lifecycle.lifecycleScope
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.nova.messenger.navigation.NovaNavHost
import com.nova.messenger.services.AuthService
import com.nova.messenger.services.NotificationService
import com.nova.messenger.webrtc.WebRTCClient
import com.nova.messenger.workers.UploadWorker
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val authService = AuthService()
    private lateinit var webRTCClient: WebRTCClient

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        NotificationService.ensureChannels(this)
        webRTCClient = WebRTCClient(this)

        setContent {
            var signedIn by remember { mutableStateOf(authService.currentUid() != null) }
            var isScreenSharing by remember { mutableStateOf(false) }
            var activeUploadChatId by remember { mutableStateOf("chat_saved") }

            val filePickerLauncher = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.OpenMultipleDocuments()
            ) { uris ->
                uris.forEach { uri ->
                    val req = OneTimeWorkRequestBuilder<UploadWorker>()
                        .setInputData(
                            workDataOf(
                                UploadWorker.KEY_FILE_URI to uri.toString(),
                                UploadWorker.KEY_CHAT_ID to activeUploadChatId
                            )
                        )
                        .build()
                    WorkManager.getInstance(this).enqueue(req)
                }
            }

            val projectionManager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val screenShareLauncher = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.StartActivityForResult()
            ) { result ->
                if (result.resultCode == Activity.RESULT_OK && result.data != null) {
                    webRTCClient.startScreenShare(result.data!!, 1280, 720, 30)
                    isScreenSharing = true
                }
            }

            MaterialTheme(colorScheme = darkColorScheme()) {
                NovaNavHost(
                    isSignedIn = signedIn,
                    novaId = "NOVA-${(authService.currentUid() ?: "LOCAL").take(4).uppercase()}-0001",
                    isScreenSharing = isScreenSharing,
                    onGoogleSignIn = {
                        lifecycleScope.launch {
                            val res = authService.signInWithGoogle(this@MainActivity)
                            if (res.isSuccess) signedIn = true
                        }
                    },
                    onPickFile = { cid ->
                        activeUploadChatId = cid
                        filePickerLauncher.launch(arrayOf("*/*"))
                    },
                    onRequestScreenShare = {
                        screenShareLauncher.launch(projectionManager.createScreenCaptureIntent())
                    },
                    onStopScreenShare = {
                        webRTCClient.stopScreenShare()
                        isScreenSharing = false
                    },
                    onLogout = {
                        authService.signOut()
                        signedIn = false
                    }
                )
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        webRTCClient.release()
    }
}
