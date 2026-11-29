import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { X, Copy, Check, Download, Camera, ShieldAlert, UserPlus, Users, Video } from 'lucide-react';
import { buildUserQrUri, parseQrPayload, ParsedQrPayload } from '../utils/novaCore';

interface QrModalProps {
  open: boolean;
  onClose: () => void;
  myNovaId: string;
  myDisplayName: string;
  onConfirmAddContact: (novaId: string) => void;
  onConfirmJoinGroup: (groupId: string) => void;
  onConfirmJoinCall: (callId: string) => void;
}

export const QrModal: React.FC<QrModalProps> = ({
  open,
  onClose,
  myNovaId,
  myDisplayName,
  onConfirmAddContact,
  onConfirmJoinGroup,
  onConfirmJoinCall,
}) => {
  const [tab, setTab] = useState<'my' | 'scan'>('my');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [parsed, setParsed] = useState<ParsedQrPayload | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const myUri = buildUserQrUri(myNovaId);

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(myUri, {
      width: 260,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, myUri]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
  }, []);

  if (!open) return null;

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      setCameraError('Камера недоступна или доступ запрещён. Используйте ручной ввод NOVA ID или ссылки.');
    }
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(myNovaId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCheckInput = (e: React.FormEvent) => {
    e.preventDefault();
    setParsed(parseQrPayload(manualInput));
  };

  const handleConfirmAction = () => {
    if (!parsed || !parsed.valid) return;
    if (parsed.kind === 'user') onConfirmAddContact(parsed.identifier);
    if (parsed.kind === 'group') onConfirmJoinGroup(parsed.identifier);
    if (parsed.kind === 'call') onConfirmJoinCall(parsed.identifier);
    stopCamera();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="QR-код NOVA"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#12141E] amoled:bg-[#0A0A0E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-lg font-semibold">QR-код и NOVA ID</h2>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Закрыть окно QR-кода"
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1.5 m-4 bg-slate-100 dark:bg-slate-900 rounded-xl">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setTab('my');
            }}
            className={`py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              tab === 'my'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Мой QR-код
          </button>
          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              tab === 'scan'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Сканировать / Ввести
          </button>
        </div>

        <div className="px-5 pb-6">
          {tab === 'my' ? (
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="p-4 bg-white rounded-2xl border border-slate-200">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR-код профиля ${myDisplayName}`}
                    className="w-52 h-52 object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-500">
                    Генерация QR...
                  </div>
                )}
              </div>

              <div>
                <p className="font-semibold text-base">{myDisplayName}</p>
                <p className="font-mono text-sm text-cyan-600 dark:text-cyan-400 mt-1">{myNovaId}</p>
                <p className="text-xs text-slate-500 mt-1 break-all">{myUri}</p>
              </div>

              <div className="flex items-center gap-2.5 w-full pt-2">
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Скопировано' : 'Копировать ID'}
                </button>
                {qrDataUrl && (
                  <a
                    href={qrDataUrl}
                    download={`${myNovaId}.png`}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Сохранить
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden">
                {cameraActive ? (
                  <div className="relative">
                    <video ref={videoRef} className="w-full h-44 object-cover" muted playsInline />
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="absolute bottom-2 right-2 px-3 py-1 rounded-lg bg-black/70 text-white text-xs cursor-pointer"
                    >
                      Выключить камеру
                    </button>
                  </div>
                ) : (
                  <div className="h-36 flex flex-col items-center justify-center gap-2 text-slate-400 p-4 text-center">
                    <Camera className="w-7 h-7 text-cyan-400" />
                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium cursor-pointer"
                    >
                      Включить камеру для сканирования
                    </button>
                    {cameraError && <p className="text-xs text-amber-400">{cameraError}</p>}
                  </div>
                )}
              </div>

              <form onSubmit={handleCheckInput} className="space-y-2.5">
                <label htmlFor="qr-manual-input" className="block text-xs font-medium text-slate-500">
                  Вставьте QR-ссылку (`nova://user/...`, `nova://group/...`) или NOVA ID
                </label>
                <div className="flex gap-2">
                  <input
                    id="qr-manual-input"
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="NOVA-3X8R-5L1W"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm font-mono focus:outline-none focus:border-violet-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
                  >
                    Проверить
                  </button>
                </div>
              </form>

              {parsed && !parsed.valid && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 flex items-start gap-2.5 text-xs text-rose-400">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Ссылка отклонена защитой от подделки ({parsed.reason}). Разрешены только проверенные адреса NOVA.
                  </span>
                </div>
              )}

              {parsed && parsed.valid && (
                <div className="p-3.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-sm font-medium">
                    {parsed.kind === 'user' && <UserPlus className="w-4 h-4 text-cyan-400" />}
                    {parsed.kind === 'group' && <Users className="w-4 h-4 text-cyan-400" />}
                    {parsed.kind === 'call' && <Video className="w-4 h-4 text-cyan-400" />}
                    <span>
                      {parsed.kind === 'user'
                        ? `Добавить контакт ${parsed.identifier}?`
                        : parsed.kind === 'group'
                        ? `Вступить в группу ${parsed.identifier}?`
                        : `Подключиться к звонку ${parsed.identifier}?`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{parsed.displayUri}</p>
                  <button
                    type="button"
                    onClick={handleConfirmAction}
                    className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium cursor-pointer"
                  >
                    Подтвердить действие
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
