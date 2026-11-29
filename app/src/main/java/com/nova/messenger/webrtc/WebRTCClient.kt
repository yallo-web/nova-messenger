package com.nova.messenger.webrtc

import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjection
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.ScreenCapturerAndroid
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoTrack

class WebRTCClient(
    private val context: Context,
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val eglBase = EglBase.create()
    private val peerConnectionFactory: PeerConnectionFactory
    private var peerConnection: PeerConnection? = null
    private var screenCapturer: ScreenCapturerAndroid? = null
    private var screenTrack: VideoTrack? = null

    init {
        PeerConnectionFactory.initialize(
            PeerConnectionFactory.InitializationOptions.builder(context)
                .createInitializationOptions()
        )
        peerConnectionFactory = PeerConnectionFactory.builder()
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(eglBase.eglBaseContext, true, true))
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(eglBase.eglBaseContext))
            .createPeerConnectionFactory()
    }

    fun startCallSession(callId: String, turnUrl: String? = null, turnUser: String? = null, turnPass: String? = null) {
        val iceServers = mutableListOf(
            PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer(),
            PeerConnection.IceServer.builder("stun:stun1.l.google.com:19302").createIceServer()
        )
        if (!turnUrl.isNullOrBlank()) {
            iceServers.add(
                PeerConnection.IceServer.builder(turnUrl)
                    .setUsername(turnUser)
                    .setPassword(turnPass)
                    .createIceServer()
            )
        }

        val config = PeerConnection.RTCConfiguration(iceServers)
        peerConnection = peerConnectionFactory.createPeerConnection(config, object : PeerConnection.Observer {
            override fun onIceCandidate(candidate: IceCandidate?) {
                candidate ?: return
                db.collection("calls").document(callId)
                    .update("updatedAt", FieldValue.serverTimestamp())
            }
            override fun onSignalingChange(p0: PeerConnection.SignalingState?) {}
            override fun onIceConnectionChange(p0: PeerConnection.IceConnectionState?) {}
            override fun onIceConnectionReceivingChange(p0: Boolean) {}
            override fun onIceGatheringChange(p0: PeerConnection.IceGatheringState?) {}
            override fun onIceCandidatesRemoved(p0: Array<out IceCandidate>?) {}
            override fun onAddStream(p0: MediaStream?) {}
            override fun onRemoveStream(p0: MediaStream?) {}
            override fun onDataChannel(p0: DataChannel?) {}
            override fun onRenegotiationNeeded() {}
        })

        peerConnection?.createOffer(object : SdpObserver {
            override fun onCreateSuccess(sdp: SessionDescription?) {
                sdp ?: return
                peerConnection?.setLocalDescription(this, sdp)
                db.collection("calls").document(callId).update(
                    mapOf("offerSdp" to sdp.description, "updatedAt" to FieldValue.serverTimestamp())
                )
            }
            override fun onSetSuccess() {}
            override fun onCreateFailure(p0: String?) {}
            override fun onSetFailure(p0: String?) {}
        }, MediaConstraints())
    }

    fun startScreenShare(mediaProjectionData: Intent, width: Int, height: Int, fps: Int = 30) {
        context.startForegroundService(Intent(context, ScreenCaptureService::class.java))
        val helper = SurfaceTextureHelper.create("NovaScreenThread", eglBase.eglBaseContext)
        val source = peerConnectionFactory.createVideoSource(true)
        screenCapturer = ScreenCapturerAndroid(mediaProjectionData, object : MediaProjection.Callback() {
            override fun onStop() {
                stopScreenShare()
            }
        })
        screenCapturer?.initialize(helper, context, source.capturerObserver)
        screenCapturer?.startCapture(width, height, fps)
        screenTrack = peerConnectionFactory.createVideoTrack("NOVA_SCREEN", source)
        screenTrack?.let { peerConnection?.addTrack(it) }
    }

    fun stopScreenShare() {
        screenCapturer?.stopCapture()
        screenCapturer?.dispose()
        screenCapturer = null
        screenTrack?.dispose()
        screenTrack = null
        context.startService(
            Intent(context, ScreenCaptureService::class.java).setAction(ScreenCaptureService.ACTION_STOP)
        )
    }

    fun release() {
        stopScreenShare()
        peerConnection?.close()
        peerConnection = null
        eglBase.release()
    }
}
