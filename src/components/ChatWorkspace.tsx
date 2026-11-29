import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  Video,
  Search,
  Pin,
  Archive,
  FolderOpen,
  Paperclip,
  Smile,
  Mic,
  Square,
  Send,
  MoreVertical,
  Reply,
  Forward,
  Edit3,
  Trash2,
  Copy,
  Check,
  CheckCheck,
  MapPin,
  UserSquare2,
  Timer,
  Pause,
  Play,
  X,
  FileText,
  Download,
  ShieldCheck,
  ArrowLeft,
  Sparkles,
  BellOff,
  Bell,
  ChevronDown,
  FileDown,
} from 'lucide-react';
import {
  ActiveTransfer,
  NovaChat,
  NovaContact,
  NovaMessage,
} from '../types/nova';
import { formatFileSize } from '../utils/novaCore';
import { GifItem, GifPanel } from './GifPanel';
import { MediaGalleryModal } from './MediaGalleryModal';
import { NovaChunkTransferIcon } from './NovaIcons';

interface ChatWorkspaceProps {
  chat: NovaChat | null;
  messages: NovaMessage[];
  myUid: string;
  myName: string;
  contacts: NovaContact[];
  transfers: ActiveTransfer[];
  chatBackground: 'default' | 'nebula' | 'aurora' | 'carbon';
  fontSize: 14 | 15 | 16;
  onBackMobile?: () => void;
  onSendText: (
    text: string,
    opts?: { replyTo?: NovaMessage; expiresInSec?: number; scheduledDelaySec?: number }
  ) => void;
  onSendGif: (gif: GifItem) => void;
  onSendSticker: (stickerText: string) => void;
  onSendLocation: () => void;
  onSendSharedContact: (contact: NovaContact) => void;
  onSendVoice: (durationSec: number, audioUrl?: string) => void;
  onUploadFiles: (files: FileList) => void;
  onPauseUpload: (uploadId: string) => void;
  onResumeUpload: (uploadId: string) => void;
  onCancelUpload: (uploadId: string) => void;
  onEditMessage: (messageId: string, newText: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onPinMessage: (messageId: string) => void;
  onReactMessage: (messageId: string, emoji: string) => void;
  onForwardMessage: (msg: NovaMessage, targetChatId: string) => void;
  allChats: NovaChat[];
  onTogglePinChat: (chatId: string) => void;
  onToggleArchiveChat: (chatId: string) => void;
  onToggleMuteChat?: (chatId: string) => void;
  onClearChat?: (chatId: string) => void;
  onStartCall: (type: 'audio' | 'video' | 'group') => void;
  onChangeChatBackground: (bg: 'default' | 'nebula' | 'aurora' | 'carbon') => void;
}

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '😂', '😮', '🎉', '🚀', '✨'];
const BASE_STICKERS = ['🚀 NOVA Launch', '🛡️ E2EE Verified', '🎥 WebRTC HD', '⚡ 2GB Fast'];

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  chat,
  messages,
  myUid,
  contacts,
  transfers,
  chatBackground,
  fontSize,
  onBackMobile,
  onSendText,
  onSendGif,
  onSendSticker,
  onSendLocation,
  onSendSharedContact,
  onSendVoice,
  onUploadFiles,
  onPauseUpload,
  onResumeUpload,
  onCancelUpload,
  onEditMessage,
  onDeleteMessage,
  onPinMessage,
  onReactMessage,
  onForwardMessage,
  allChats,
  onTogglePinChat,
  onToggleArchiveChat,
  onToggleMuteChat,
  onClearChat,
  onStartCall,
  onChangeChatBackground,
}) => {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<NovaMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<NovaMessage | null>(null);
  const [forwardingMsg, setForwardingMsg] = useState<NovaMessage | null>(null);
  const [showGifPanel, setShowGifPanel] = useState(false);
  const [showEmojiPanel, setShowEmojiPanel] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showMediaGallery, setShowMediaGallery] = useState(false);
  const [galleryFocusMsg, setGalleryFocusMsg] = useState<NovaMessage | null>(null);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [expiresInSec, setExpiresInSec] = useState<number>(0);
  const [scheduledDelaySec, setScheduledDelaySec] = useState<number>(0);
  const [customStickerText, setCustomStickerText] = useState('');
  const [customStickers, setCustomStickers] = useState<string[]>(BASE_STICKERS);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Voice recording & playback
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState<number>(0);
  const [voiceSpeed, setVoiceSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const streamContainerRef = useRef<HTMLDivElement | null>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const draftsByChatRef = useRef<Record<string, string>>({});
  const prevChatIdRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const voicePlayIntervalRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Preserve unsent draft per chat
  useEffect(() => {
    const prevId = prevChatIdRef.current;
    if (prevId && prevId !== chat?.chatId) {
      draftsByChatRef.current[prevId] = draft;
    }
    if (chat?.chatId && prevId !== chat.chatId) {
      setDraft(draftsByChatRef.current[chat.chatId] || '');
      setReplyTo(null);
      setEditingMsg(null);
      setShowChatMenu(false);
    }
    prevChatIdRef.current = chat?.chatId || null;
  }, [chat?.chatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.chatId, messages.length]);

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      if (voicePlayIntervalRef.current) clearInterval(voicePlayIntervalRef.current);
      audioPlayerRef.current?.pause();
    };
  }, []);

  if (!chat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
        <p className="font-display text-lg font-semibold text-slate-700 dark:text-slate-200">
          Выберите чат или создайте новый диалог
        </p>
        <p className="text-sm mt-1 max-w-sm">
          Поддерживаются личные чаты, группы, Избранное, голосовые сообщения, GIF и передача файлов до 2 ГБ.
        </p>
      </div>
    );
  }

  const chatTransfers = transfers.filter((t) => t.chatId === chat.chatId);
  const pinnedMsg = messages.find((m) => m.pinned && !m.deleted);
  const visibleMessages = chatSearchQuery.trim()
    ? messages.filter((m) =>
        `${m.text} ${m.fileName || ''} ${m.senderName}`
          .toLowerCase()
          .includes(chatSearchQuery.trim().toLowerCase())
      )
    : messages;

  const bgClass =
    chatBackground === 'nebula'
      ? 'bg-gradient-to-b from-violet-950/35 via-slate-950/40 to-blue-950/35'
      : chatBackground === 'aurora'
      ? 'bg-gradient-to-b from-cyan-950/30 via-slate-950/40 to-emerald-950/25'
      : chatBackground === 'carbon'
      ? 'bg-black'
      : 'bg-slate-50 dark:bg-[#0B0D14] amoled:bg-black';

  const handleSubmitMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (editingMsg) {
      onEditMessage(editingMsg.messageId, trimmed);
      setEditingMsg(null);
      setDraft('');
      return;
    }
    onSendText(trimmed, {
      replyTo: replyTo || undefined,
      expiresInSec: expiresInSec > 0 ? expiresInSec : undefined,
      scheduledDelaySec: scheduledDelaySec > 0 ? scheduledDelaySec : undefined,
    });
    setDraft('');
    setReplyTo(null);
    setScheduledDelaySec(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmitMessage();
    }
  };

  const startVoiceRecording = async () => {
    setVoiceSeconds(0);
    setRecordingVoice(true);
    voiceChunksRef.current = [];
    voiceTimerRef.current = window.setInterval(() => {
      setVoiceSeconds((s) => s + 1);
    }, 1000);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      mr.start();
    } catch {
      // Fallback timer-only recording when mic hardware isn't present in headless environment
    }
  };

  const stopAndSendVoice = (cancel = false) => {
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    const dur = Math.max(1, voiceSeconds);
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      mr.onstop = () => {
        mr.stream.getTracks().forEach((t) => t.stop());
        if (!cancel) {
          const blob = new Blob(voiceChunksRef.current, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          onSendVoice(dur, url);
        }
      };
      mr.stop();
    } else if (!cancel) {
      onSendVoice(dur);
    }
    setRecordingVoice(false);
    setVoiceSeconds(0);
  };

  const cycleSpeed = () => {
    const order: Array<0.5 | 1 | 1.5 | 2> = [0.5, 1, 1.5, 2];
    const next = order[(order.indexOf(voiceSpeed) + 1) % order.length];
    setVoiceSpeed(next);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = next;
    }
  };

  const togglePlayVoice = (msg: NovaMessage) => {
    if (voicePlayIntervalRef.current) {
      clearInterval(voicePlayIntervalRef.current);
      voicePlayIntervalRef.current = null;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    if (playingVoiceId === msg.messageId) {
      setPlayingVoiceId(null);
      setVoiceProgress(0);
      return;
    }

    setPlayingVoiceId(msg.messageId);
    setVoiceProgress(0);
    const totalMs = Math.max(1500, ((msg.voiceDurationSec || 6) * 1000) / voiceSpeed);
    const startedAt = Date.now();

    if (msg.fileUrl) {
      const audio = new Audio(msg.fileUrl);
      audio.playbackRate = voiceSpeed;
      audioPlayerRef.current = audio;
      audio.onended = () => {
        setPlayingVoiceId(null);
        setVoiceProgress(0);
      };
      void audio.play().catch(() => {});
    }

    voicePlayIntervalRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / totalMs) * 100);
      setVoiceProgress(pct);
      if (pct >= 100) {
        if (voicePlayIntervalRef.current) {
          clearInterval(voicePlayIntervalRef.current);
          voicePlayIntervalRef.current = null;
        }
        setPlayingVoiceId(null);
        setVoiceProgress(0);
      }
    }, 80);
  };

  const exportChatTxt = () => {
    const lines = messages
      .filter((m) => !m.deleted)
      .map((m) => {
        const dt = new Date(m.createdAtMs).toLocaleString('ru-RU');
        const body = m.text || m.fileName || m.type;
        return `[${dt}] ${m.senderName}: ${body}`;
      })
      .join('\n');
    const blob = new Blob([`NOVA MESSENGER — ${chat.title}\n\n${lines}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${chat.title.replace(/[^a-zA-Z0-9а-яА-Я_-]/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const jumpToMessage = (messageId: string) => {
    const el = messageRefs.current[messageId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(messageId);
      setTimeout(() => setHighlightedMsgId((cur) => (cur === messageId ? null : cur)), 1600);
    }
  };

  return (
    <div
      className="relative flex-1 flex flex-col min-w-0 h-full"
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer?.types.includes('Files')) setIsDraggingFiles(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFiles(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
          onUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {isDraggingFiles && (
        <div className="absolute inset-0 z-40 bg-violet-950/80 backdrop-blur-sm border-2 border-dashed border-cyan-400 m-3 rounded-2xl flex flex-col items-center justify-center gap-3 pointer-events-none">
          <NovaChunkTransferIcon className="w-12 h-12 text-cyan-300" />
          <p className="font-display text-lg font-semibold text-white">
            Отпустите файлы для отправки (до 2 ГБ)
          </p>
          <p className="text-xs text-slate-300">
            Автоматическая чанковая загрузка с проверкой SHA-256
          </p>
        </div>
      )}
      {/* Chat Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Назад к списку чатов"
              className="md:hidden p-2 -ml-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white font-semibold flex items-center justify-center shrink-0">
            {chat.title.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-sm sm:text-base truncate">{chat.title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {chat.type === 'saved'
                ? 'Личное хранилище заметок и файлов'
                : chat.type === 'group'
                ? `${chat.members?.length || 1} участников`
                : chat.online
                ? 'в сети'
                : 'был(а) недавно'}
              {chat.peerNovaId ? ` · ${chat.peerNovaId}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          <button
            type="button"
            onClick={() => setShowChatSearch((v) => !v)}
            aria-label="Поиск в чате"
            className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
          {chat.type !== 'saved' && (
            <>
              <button
                type="button"
                onClick={() => onStartCall('audio')}
                aria-label="Аудиозвонок"
                className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall(chat.type === 'group' ? 'group' : 'video')}
                aria-label="Видеозвонок"
                className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-cyan-600 dark:text-cyan-400 cursor-pointer"
              >
                <Video className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setGalleryFocusMsg(null);
              setShowMediaGallery(true);
            }}
            aria-label="Медиа и файлы чата"
            className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowChatMenu((v) => !v)}
            aria-label="Меню чата"
            className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showChatMenu && (
            <div className="absolute right-0 top-12 z-30 w-60 bg-white dark:bg-[#171A27] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1.5 text-xs space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onTogglePinChat(chat.chatId);
                  setShowChatMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Pin className="w-3.5 h-3.5" />
                {chat.pinned ? 'Открепить чат' : 'Закрепить чат'}
              </button>
              {onToggleMuteChat && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleMuteChat(chat.chatId);
                    setShowChatMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  {chat.muted ? <Bell className="w-3.5 h-3.5 text-cyan-500" /> : <BellOff className="w-3.5 h-3.5" />}
                  {chat.muted ? 'Включить уведомления' : 'Отключить уведомления'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  exportChatTxt();
                  setShowChatMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-violet-500" />
                Экспорт переписки (.txt)
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleArchiveChat(chat.chatId);
                  setShowChatMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                {chat.archived ? 'Вернуть из архива' : 'Архивировать чат'}
              </button>
              {onClearChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClearChat(chat.chatId);
                    setShowChatMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-500/10 text-rose-500 flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Очистить историю
                </button>
              )}
              <div className="px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-200 dark:border-slate-800 mt-1">
                Фон чата
              </div>
              <div className="grid grid-cols-2 gap-1 px-2 pb-1">
                {(['default', 'nebula', 'aurora', 'carbon'] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => {
                      onChangeChatBackground(bg);
                      setShowChatMenu(false);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] capitalize cursor-pointer ${
                      chatBackground === bg ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline Chat Search */}
      {showChatSearch && (
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#10121C] flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={chatSearchQuery}
            onChange={(e) => setChatSearchQuery(e.target.value)}
            placeholder="Поиск по сообщениям в этом чате..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setChatSearchQuery('');
              setShowChatSearch(false);
            }}
            aria-label="Закрыть поиск"
            className="p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pinned Message Banner (Clickable jump) */}
      {pinnedMsg && (
        <button
          type="button"
          onClick={() => jumpToMessage(pinnedMsg.messageId)}
          className="w-full text-left px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-violet-500/10 hover:bg-violet-500/15 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Pin className="w-3.5 h-3.5 text-violet-500 shrink-0" />
            <span className="font-medium text-violet-500 shrink-0">Закреплено:</span>
            <span className="truncate text-slate-700 dark:text-slate-300">{pinnedMsg.text}</span>
          </div>
        </button>
      )}

      {/* Message Stream */}
      <div
        ref={streamContainerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
          setShowScrollBottom(distFromBottom > 160);
        }}
        className={`relative flex-1 overflow-y-auto px-4 py-4 space-y-3 ${bgClass}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {visibleMessages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500">
            Сообщений пока нет. Напишите первым!
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine = msg.senderId === myUid;
            const timeStr = new Date(msg.createdAtMs).toLocaleTimeString('ru-RU', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={msg.messageId}
                ref={(el) => {
                  messageRefs.current[msg.messageId] = el;
                }}
                className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'} animate-nova-enter`}
              >
                <div
                  className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 space-y-1.5 transition-shadow ${
                    highlightedMsgId === msg.messageId ? 'ring-2 ring-cyan-400' : ''
                  } ${
                    isMine
                      ? 'bg-violet-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-[#1B1E2B] amoled:bg-[#121218] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800/80 rounded-bl-sm'
                  }`}
                >
                  {!isMine && chat.type === 'group' && (
                    <p className="text-xs font-semibold text-cyan-500">{msg.senderName}</p>
                  )}

                  {msg.forwardedFrom && (
                    <p className="text-[11px] opacity-80">Переслано от {msg.forwardedFrom}</p>
                  )}

                  {msg.replyPreview && (
                    <div className="text-xs px-2.5 py-1 rounded-lg bg-black/15 opacity-90 truncate">
                      Ответ: {msg.replyPreview}
                    </div>
                  )}

                  {msg.deleted ? (
                    <p className="italic opacity-70 text-sm">Сообщение удалено</p>
                  ) : (
                    <>
                      {msg.type === 'gif' && msg.gifUrl && (
                        <img
                          src={msg.gifUrl}
                          alt={msg.text || 'GIF'}
                          referrerPolicy="no-referrer"
                          onClick={() => {
                            setGalleryFocusMsg(msg);
                            setShowMediaGallery(true);
                          }}
                          className="rounded-xl max-h-52 object-cover cursor-pointer"
                        />
                      )}

                      {msg.type === 'image' && msg.fileUrl && (
                        <img
                          src={msg.fileUrl}
                          alt={msg.fileName || 'Фото'}
                          referrerPolicy="no-referrer"
                          onClick={() => {
                            setGalleryFocusMsg(msg);
                            setShowMediaGallery(true);
                          }}
                          className="rounded-xl max-h-60 object-cover cursor-pointer"
                        />
                      )}

                      {msg.type === 'video' && msg.fileUrl && (
                        <video src={msg.fileUrl} controls className="rounded-xl max-h-60 w-full bg-black" />
                      )}

                      {msg.type === 'voice' && (
                        <div className="flex items-center gap-3 min-w-[220px] py-1">
                          <button
                            type="button"
                            onClick={() => togglePlayVoice(msg)}
                            aria-label="Воспроизвести голосовое"
                            className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            {playingVoiceId === msg.messageId ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4" />
                            )}
                          </button>
                          <div className="flex-1 flex items-center gap-0.5 h-6">
                            {(msg.waveform || [30, 60, 45, 80, 50, 70, 40, 65, 85, 55, 35, 60]).map((h, idx, arr) => {
                              const barPct = ((idx + 1) / arr.length) * 100;
                              const isPlayed = playingVoiceId === msg.messageId && voiceProgress >= barPct;
                              return (
                                <span
                                  key={idx}
                                  className={`w-1 rounded-full transition-opacity ${
                                    isPlayed ? 'bg-cyan-300 opacity-100' : 'bg-current opacity-65'
                                  }`}
                                  style={{ height: `${Math.max(20, h)}%` }}
                                />
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            onClick={cycleSpeed}
                            className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/20 cursor-pointer"
                          >
                            {voiceSpeed}x
                          </button>
                          <span className="text-xs font-mono tabular-nums">
                            0:{String(msg.voiceDurationSec || 5).padStart(2, '0')}
                          </span>
                        </div>
                      )}

                      {msg.type === 'file' && (
                        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-black/15">
                          <FileText className="w-7 h-7 shrink-0 text-cyan-300" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{msg.fileName || 'Файл'}</p>
                            <p className="text-[11px] opacity-80 font-mono tabular-nums">
                              {formatFileSize(msg.fileSize || 0)}
                              {msg.fileSha256 ? ` · SHA-256 ${msg.fileSha256.slice(0, 8)}…` : ''}
                            </p>
                          </div>
                          {msg.fileUrl ? (
                            <a
                              href={msg.fileUrl}
                              download={msg.fileName || 'file'}
                              aria-label={`Скачать ${msg.fileName}`}
                              className="p-2 rounded-lg bg-white/15 hover:bg-white/25"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setGalleryFocusMsg(msg);
                                setShowMediaGallery(true);
                              }}
                              aria-label="Открыть информацию о файле"
                              className="p-2 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}

                      {msg.type === 'location' && msg.location && (
                        <div className="flex items-center gap-2 text-xs bg-black/15 px-3 py-2 rounded-xl">
                          <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
                          <span>
                            {msg.location.label} ({msg.location.lat.toFixed(4)}, {msg.location.lng.toFixed(4)})
                          </span>
                        </div>
                      )}

                      {msg.type === 'contact' && msg.sharedContact && (
                        <div className="flex items-center gap-2 text-xs bg-black/15 px-3 py-2 rounded-xl">
                          <UserSquare2 className="w-4 h-4 text-cyan-300 shrink-0" />
                          <span>
                            Контакт: {msg.sharedContact.displayName} · {msg.sharedContact.novaId}
                          </span>
                        </div>
                      )}

                      {msg.text && (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                      )}
                    </>
                  )}

                  {/* Meta line (no pills) */}
                  <div className="flex items-center justify-end gap-1.5 text-[11px] opacity-75 font-mono tabular-nums">
                    {msg.expiresInSec ? <span>⏱ {msg.expiresInSec}с</span> : null}
                    {msg.edited && <span>изм.</span>}
                    <span>{timeStr}</span>
                    {isMine &&
                      (msg.status === 'read' ? (
                        <CheckCheck className="w-3.5 h-3.5 text-cyan-300" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      ))}
                  </div>
                </div>

                {/* Reactions */}
                {Object.keys(msg.reactions).length > 0 && (
                  <div className="flex items-center gap-1.5 mt-1 px-1 text-xs">
                    {Object.entries(msg.reactions).map(([emoji, users]) =>
                      users.length > 0 ? (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReactMessage(msg.messageId, emoji)}
                          className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs cursor-pointer"
                        >
                          {emoji} {users.length}
                        </button>
                      ) : null
                    )}
                  </div>
                )}

                {/* Hover Quick Actions */}
                {!msg.deleted && (
                  <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-1 mt-1 text-slate-400 transition-opacity">
                    {['👍', '❤️', '🔥'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => onReactMessage(msg.messageId, em)}
                        className="px-1.5 py-0.5 text-xs hover:bg-slate-200 dark:hover:bg-slate-800 rounded cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      aria-label="Ответить"
                      className="p-1 hover:text-violet-400 cursor-pointer"
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForwardingMsg(msg)}
                      aria-label="Переслать"
                      className="p-1 hover:text-violet-400 cursor-pointer"
                    >
                      <Forward className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPinMessage(msg.messageId)}
                      aria-label="Закрепить"
                      className="p-1 hover:text-violet-400 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(msg.text || msg.fileName || '');
                        setCopiedMsgId(msg.messageId);
                        setTimeout(() => setCopiedMsgId(null), 1200);
                      }}
                      aria-label="Копировать"
                      className="p-1 hover:text-violet-400 cursor-pointer"
                    >
                      {copiedMsgId === msg.messageId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {isMine && msg.type === 'text' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsg(msg);
                          setDraft(msg.text);
                        }}
                        aria-label="Редактировать"
                        className="p-1 hover:text-violet-400 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(msg.messageId)}
                        aria-label="Удалить"
                        className="p-1 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
        {showScrollBottom && (
          <button
            type="button"
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
            aria-label="Прокрутить вниз"
            className="sticky bottom-3 left-full ml-auto w-9 h-9 rounded-full bg-violet-600 hover:bg-violet-500 text-white shadow-lg flex items-center justify-center cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Active 2GB Chunked Transfers */}
      {chatTransfers.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#10121C] space-y-2">
          {chatTransfers.map((tr) => {
            const pct = Math.min(100, Math.round((tr.uploadedBytes / Math.max(1, tr.sizeBytes)) * 100));
            return (
              <div key={tr.uploadId} className="text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{tr.fileName}</span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    {pct}% · {formatFileSize(tr.uploadedBytes)} / {formatFileSize(tr.sizeBytes)} ·{' '}
                    {tr.speedBps > 0 ? `${formatFileSize(tr.speedBps)}/с` : tr.state} · {tr.eta}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-300 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {tr.state === 'uploading' && (
                    <button
                      type="button"
                      onClick={() => onPauseUpload(tr.uploadId)}
                      aria-label="Пауза загрузки"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {tr.state === 'paused' && (
                    <button
                      type="button"
                      onClick={() => onResumeUpload(tr.uploadId)}
                      aria-label="Продолжить загрузку"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {tr.state !== 'completed' && tr.state !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => onCancelUpload(tr.uploadId)}
                      aria-label="Отменить загрузку"
                      className="p-1 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {tr.error && <p className="text-rose-400">{tr.error}</p>}
              </div>
            );
          })}
        </div>
      )}

      {/* Reply / Edit Banner */}
      {(replyTo || editingMsg) && (
        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12141E] flex items-center justify-between text-xs">
          <div className="truncate">
            <span className="font-semibold text-violet-500">
              {editingMsg ? 'Редактирование: ' : `Ответ для ${replyTo?.senderName}: `}
            </span>
            <span className="text-slate-500">{editingMsg ? editingMsg.text : replyTo?.text}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setReplyTo(null);
              setEditingMsg(null);
              setDraft('');
            }}
            aria-label="Отменить"
            className="p-1 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* GIF Panel */}
      {showGifPanel && (
        <GifPanel
          onSelectGif={(gif) => {
            onSendGif(gif);
            setShowGifPanel(false);
          }}
          onClose={() => setShowGifPanel(false)}
        />
      )}

      {/* Emoji & Custom Stickers Panel */}
      {showEmojiPanel && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10121C] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setDraft((d) => `${d}${em}`)}
                  className="text-lg px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowEmojiPanel(false)}
              aria-label="Закрыть панель эмодзи"
              className="p-1 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {customStickers.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  onSendSticker(st);
                  setShowEmojiPanel(false);
                }}
                className="px-2.5 py-1 rounded-lg bg-violet-600/15 text-violet-400 text-xs font-medium hover:bg-violet-600/25 cursor-pointer"
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={customStickerText}
              onChange={(e) => setCustomStickerText(e.target.value)}
              placeholder="Создать свой стикер (текст + эмодзи)..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!customStickerText.trim()) return;
                setCustomStickers((prev) => [...prev, customStickerText.trim()]);
                setCustomStickerText('');
              }}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-medium cursor-pointer"
            >
              Добавить стикер
            </button>
          </div>
        </div>
      )}

      {/* Attach Quick Menu */}
      {showAttachMenu && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10121C] px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              fileInputRef.current?.click();
              setShowAttachMenu(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 text-white font-medium cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5" /> Выбрать файлы (до 2 ГБ)
          </button>
          <button
            type="button"
            onClick={() => {
              onSendLocation();
              setShowAttachMenu(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-500" /> Геолокация
          </button>
          {contacts[0] && (
            <button
              type="button"
              onClick={() => {
                onSendSharedContact(contacts[0]);
                setShowAttachMenu(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
            >
              <UserSquare2 className="w-3.5 h-3.5 text-blue-500" /> Поделиться контактом ({contacts[0].displayName})
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700">
            <Timer className="w-3.5 h-3.5 text-amber-500" />
            <select
              aria-label="Таймер удаления сообщения"
              value={expiresInSec}
              onChange={(e) => setExpiresInSec(Number(e.target.value))}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value={0} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Исчезающие: Выкл</option>
              <option value={30} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Исчезнет через 30 сек</option>
              <option value={300} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Исчезнет через 5 мин</option>
            </select>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            <select
              aria-label="Отложенная отправка"
              value={scheduledDelaySec}
              onChange={(e) => setScheduledDelaySec(Number(e.target.value))}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value={0} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Отправить сейчас</option>
              <option value={5} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Запланировать (+5 сек)</option>
              <option value={30} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Запланировать (+30 сек)</option>
            </select>
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="px-3 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] flex items-end gap-2 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          onClick={() => {
            setShowAttachMenu((v) => !v);
            setShowGifPanel(false);
            setShowEmojiPanel(false);
          }}
          aria-label="Прикрепить файл до 2 ГБ"
          className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <Paperclip className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowGifPanel((v) => !v);
            setShowEmojiPanel(false);
            setShowAttachMenu(false);
          }}
          aria-label="Открыть панель GIF"
          className={`px-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 min-h-[44px] ${
            showGifPanel
              ? 'bg-violet-600 text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
          }`}
        >
          GIF
        </button>

        <button
          type="button"
          onClick={() => {
            setShowEmojiPanel((v) => !v);
            setShowGifPanel(false);
            setShowAttachMenu(false);
          }}
          aria-label="Эмодзи и стикеры"
          className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <Smile className="w-5 h-5" />
        </button>

        {recordingVoice ? (
          <div className="flex-1 flex items-center justify-between px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400">
            <span className="text-sm font-mono tabular-nums">
              Запись голоса · 0:{String(voiceSeconds).padStart(2, '0')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stopAndSendVoice(true)}
                className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => stopAndSendVoice(false)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-violet-600 text-white text-xs font-medium cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" /> Отправить
              </button>
            </div>
          </div>
        ) : (
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Написать сообщение... (Enter — отправить, Shift+Enter — перенос)"
            className="flex-1 resize-none px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D0F18] text-sm focus:outline-none focus:border-violet-500 max-h-32"
          />
        )}

        {!recordingVoice && (
          <>
            {draft.trim() ? (
              <button
                type="button"
                onClick={handleSubmitMessage}
                aria-label="Отправить сообщение"
                className="p-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white cursor-pointer shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <Send className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startVoiceRecording()}
                aria-label="Записать голосовое сообщение"
                className="p-2.5 rounded-xl bg-violet-600/15 hover:bg-violet-600/25 text-violet-500 cursor-pointer shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <Mic className="w-5 h-5" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Media Gallery Modal */}
      <MediaGalleryModal
        open={showMediaGallery}
        onClose={() => setShowMediaGallery(false)}
        chatTitle={chat.title}
        messages={messages}
        initialSelected={galleryFocusMsg}
        onForwardMessage={(m) => setForwardingMsg(m)}
      />

      {/* Forward Message Dialog */}
      {forwardingMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#12141E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">Переслать сообщение</h3>
              <button
                type="button"
                onClick={() => setForwardingMsg(null)}
                aria-label="Закрыть"
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-60 overflow-y-auto">
              {allChats.map((c) => (
                <button
                  key={c.chatId}
                  type="button"
                  onClick={() => {
                    onForwardMessage(forwardingMsg, c.chatId);
                    setForwardingMsg(null);
                  }}
                  className="w-full text-left py-2.5 px-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-sm cursor-pointer"
                >
                  {c.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
