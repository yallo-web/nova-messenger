import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  MonitorUp,
  MonitorOff,
  RefreshCw,
  Volume2,
  Minimize2,
  Maximize2,
  Users,
  ShieldAlert,
  Wifi,
} from 'lucide-react';

export interface ActiveCallSession {
  callId: string;
  chatId: string;
  peerName: string;
  type: 'audio' | 'video' | 'group';
  status: 'connecting' | 'active' | 'ended';
}

interface CallOverlayProps {
  call: ActiveCallSession | null;
  myName: string;
  onEndCall: (durationSec: number, wasScreenShared: boolean) => void;
}

export const CallOverlay: React.FC<CallOverlayProps> = ({ call, myName, onEndCall }) => {
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(call?.type === 'audio');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [audioOutput, setAudioOutput] = useState<'speaker' | 'headphones' | 'bluetooth'>('speaker');
  const [minimized, setMinimized] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [iceStatus, setIceStatus] = useState('STUN/TURN WebRTC');
  const [connectionQuality, setConnectionQuality] = useState<'good' | 'weak'>('good');
  const [screenSharing, setScreenSharing] = useState(false);
  const [showScreenConsent, setShowScreenConsent] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [wasScreenShared, setWasScreenShared] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!call) return;
    const callType = call.type;
    setDurationSec(0);
    setCameraOff(callType === 'audio');
    setScreenSharing(false);
    setWasScreenShared(false);

    let active = true;
    const timer = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);

    async function setupWebRtc() {
      try {
        const res = await fetch('/api/rtc/config');
        const cfg = (await res.json()) as {
          iceServers: RTCIceServer[];
          turnConfigured: boolean;
        };
        if (!active) return;
        setIceStatus(cfg.turnConfigured ? 'WebRTC STUN + TURN' : 'WebRTC P2P STUN');

        const pc = new RTCPeerConnection({ iceServers: cfg.iceServers });
        pcRef.current = pc;

        pc.oniceconnectionstatechange = () => {
          if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
            setConnectionQuality('weak');
          } else {
            setConnectionQuality('good');
          }
        };

        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: callType !== 'audio' ? { facingMode } : false,
          });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            void localVideoRef.current.play().catch(() => {});
          }
        } catch {
          // Graceful fallback when hardware camera/mic is unavailable in container
          setIceStatus('WebRTC Ready (без локальной камеры)');
        }
      } catch {
        setConnectionQuality('weak');
      }
    }

    void setupWebRtc();

    return () => {
      active = false;
      clearInterval(timer);
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
      localStreamRef.current = null;
      screenStreamRef.current = null;
      pcRef.current = null;
    };
  }, [call?.callId, facingMode]);

  if (!call) return null;

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    setCameraOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const startScreenShareWithConsent = async () => {
    setShowScreenConsent(false);
    setScreenError(null);
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      screenStreamRef.current = displayStream;
      setScreenSharing(true);
      setWasScreenShared(true);

      const screenTrack = displayStream.getVideoTracks()[0];
      if (screenTrack && pcRef.current) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pcRef.current.addTrack(screenTrack, displayStream);
        }
        screenTrack.onended = () => {
          stopScreenShare();
        };
      }

      setTimeout(() => {
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = displayStream;
          void screenVideoRef.current.play().catch(() => {});
        }
      }, 40);
    } catch {
      setScreenError('Демонстрация экрана отменена пользователем или недоступна в текущей среде.');
    }
  };

  const stopScreenShare = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenSharing(false);
    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    if (camTrack && pcRef.current) {
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) void sender.replaceTrack(camTrack);
    }
  };

  if (minimized) {
    return (
      <div className="fixed bottom-20 right-4 z-50 bg-[#12141E] border border-violet-500/50 rounded-2xl p-3 shadow-2xl flex items-center gap-3 text-white">
        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
        <div className="text-xs">
          <p className="font-semibold">{call.peerName}</p>
          <p className="font-mono tabular-nums text-slate-400">
            {formatTimer(durationSec)} {screenSharing ? '· Показ экрана' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          aria-label="Развернуть окно звонка"
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onEndCall(durationSec, wasScreenShared)}
          aria-label="Завершить звонок"
          className="p-2 rounded-lg bg-rose-600 hover:bg-rose-500 cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#07080D]/95 backdrop-blur-md text-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Активный звонок WebRTC"
    >
      {/* Top Call Bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <Wifi
            className={`w-4 h-4 ${connectionQuality === 'good' ? 'text-emerald-400' : 'text-amber-400'}`}
          />
          <div>
            <h2 className="font-display text-base font-semibold">{call.peerName}</h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              {iceStatus} · {formatTimer(durationSec)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowParticipants((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" /> Участники
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Свернуть звонок"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Screen Sharing Active Banner */}
      {screenSharing && (
        <div className="bg-cyan-600/20 border-b border-cyan-500/40 px-6 py-2 flex items-center justify-between text-xs text-cyan-200">
          <span>Идёт активная демонстрация вашего экрана через WebRTC MediaProjection</span>
          <button
            type="button"
            onClick={stopScreenShare}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
          >
            Остановить показ
          </button>
        </div>
      )}

      {screenError && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 px-6 py-2 text-xs text-amber-300">
          {screenError}
        </div>
      )}

      {/* Video Stage */}
      <div className="flex-1 relative flex items-center justify-center p-6 min-h-0">
        {screenSharing ? (
          <video
            ref={screenVideoRef}
            className="max-h-full max-w-full rounded-2xl border border-cyan-500/40 bg-black"
            muted
            playsInline
          />
        ) : (
          <div className="w-full max-w-3xl h-full max-h-[60vh] rounded-3xl bg-[#11131F] border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center text-3xl font-bold mb-4">
              {call.peerName.slice(0, 1).toUpperCase()}
            </div>
            <p className="font-display text-xl font-semibold">{call.peerName}</p>
            <p className="text-sm text-slate-400 mt-1">
              {call.type === 'group'
                ? 'Групповой звонок (SFU-маршрутизация)'
                : call.type === 'video'
                ? 'Защищённый видеоканал DTLS-SRTP'
                : 'Защищённый аудиоканал DTLS-SRTP'}
            </p>

            {/* Local Self Preview */}
            {!cameraOff && (
              <div className="absolute bottom-4 right-4 w-44 h-28 rounded-xl overflow-hidden border border-slate-700 bg-black">
                <video
                  ref={localVideoRef}
                  className="w-full h-full object-cover"
                  muted
                  playsInline
                />
                <span className="absolute bottom-1 left-2 text-[10px] text-white/80">{myName}</span>
              </div>
            )}
          </div>
        )}

        {showParticipants && (
          <div className="absolute top-6 right-6 w-64 bg-[#12141E] border border-slate-800 rounded-2xl p-4 space-y-2 shadow-xl">
            <h3 className="text-xs font-semibold text-slate-400">Участники звонка</h3>
            <div className="text-sm flex items-center justify-between py-1">
              <span>{myName} (Вы)</span>
              <span className="text-xs text-emerald-400">{micMuted ? 'Без звука' : 'Говорит'}</span>
            </div>
            <div className="text-sm flex items-center justify-between py-1">
              <span>{call.peerName}</span>
              <span className="text-xs text-cyan-400">Подключён</span>
            </div>
          </div>
        )}
      </div>

      {/* Controls Dock */}
      <div className="px-6 py-5 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleMic}
          className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
            micMuted ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40' : 'bg-slate-800 hover:bg-slate-700'
          }`}
        >
          {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {micMuted ? 'Вкл. микрофон' : 'Микрофон'}
        </button>

        <button
          type="button"
          onClick={toggleCamera}
          className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
            cameraOff ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40' : 'bg-slate-800 hover:bg-slate-700'
          }`}
        >
          {cameraOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
          {cameraOff ? 'Вкл. камеру' : 'Камера'}
        </button>

        <button
          type="button"
          onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          {facingMode === 'user' ? 'Передняя' : 'Задняя'}
        </button>

        <button
          type="button"
          onClick={() => {
            if (screenSharing) {
              stopScreenShare();
            } else {
              setShowScreenConsent(true);
            }
          }}
          className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
            screenSharing
              ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
              : 'bg-violet-600 hover:bg-violet-500 text-white'
          }`}
        >
          {screenSharing ? <MonitorOff className="w-4 h-4" /> : <MonitorUp className="w-4 h-4" />}
          {screenSharing ? 'Остановить экран' : 'Поделиться экраном'}
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 text-xs">
          <Volume2 className="w-4 h-4 text-cyan-400" />
          <select
            aria-label="Аудиоустройство"
            value={audioOutput}
            onChange={(e) => setAudioOutput(e.target.value as typeof audioOutput)}
            className="bg-transparent focus:outline-none cursor-pointer"
          >
            <option value="speaker" className="bg-slate-900">Громкая связь</option>
            <option value="headphones" className="bg-slate-900">Наушники</option>
            <option value="bluetooth" className="bg-slate-900">Bluetooth</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => onEndCall(durationSec, wasScreenShared)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" /> Завершить
        </button>
      </div>

      {/* Explicit Screen Sharing Privacy Consent Dialog */}
      {showScreenConsent && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4">
          <div className="max-w-md w-full bg-[#12141E] border border-slate-700 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-cyan-400">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h3 className="font-display text-lg font-semibold text-white">
                Разрешение на демонстрацию экрана
              </h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Собеседники увидят содержимое выбранного окна или всего экрана, включая всплывающие уведомления и личные сообщения. Скрытая запись не ведётся — вы можете остановить трансляцию в любой момент.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowScreenConsent(false)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => void startScreenShareWithConsent()}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold cursor-pointer"
              >
                Начать демонстрацию
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
