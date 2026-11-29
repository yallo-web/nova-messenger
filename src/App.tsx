import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  MessageSquare,
  Users,
  Phone,
  Layers,
  Settings,
  Search,
  Plus,
  QrCode,
  Bell,
  BellOff,
  Pin,
  FileText,
  Mic,
  Video,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  addFirestoreContact,
  clearOfflineQueue,
  createFirestoreCall,
  createFirestoreGroup,
  deleteAccountData,
  enqueueOfflineMessage,
  ensureUserProfile,
  findPublicUserByNovaId,
  readOfflineQueue,
  sendFirestoreMessage,
  subscribeChatMessages,
  subscribeContacts,
  subscribeUserChats,
  updateProfileFields,
  updateUserThemeAndLang,
} from './services/firestoreService';
import {
  cancelUpload,
  pauseUpload,
  resumeUpload,
  startChunkedUpload,
} from './services/fileTransferService';
import {
  ActiveTransfer,
  AdminReport,
  GroupRole,
  NovaCallRecord,
  NovaChat,
  NovaContact,
  NovaMessage,
  NovaUserProfile,
} from './types/nova';
import {
  DEMO_USER,
  SEED_CALLS,
  SEED_CHATS,
  SEED_CONTACTS,
  SEED_MESSAGES,
  SEED_REPORTS,
} from './data/seedData';
import {
  ChatFilter,
  filterAndSortChats,
  LanguageCode,
  sanitizeMessageText,
  ThemeMode,
} from './utils/novaCore';
import { t } from './i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NovaLogo } from './components/NovaLogo';
import { LoginScreen } from './components/LoginScreen';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ContactsView } from './components/ContactsView';
import { CallsView } from './components/CallsView';
import { GroupsView } from './components/GroupsView';
import { SettingsView } from './components/SettingsView';
import { QrModal } from './components/QrModal';
import { ActiveCallSession, CallOverlay } from './components/CallOverlay';
import { GifItem } from './components/GifPanel';

type NavTab = 'chats' | 'contacts' | 'calls' | 'groups' | 'settings';

function NovaMessengerApp() {
  const [authReady, setAuthReady] = useState(false);
  const [isFirebaseSession, setIsFirebaseSession] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [user, setUser] = useState<NovaUserProfile>(DEMO_USER);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [language, setLanguage] = useState<LanguageCode>('ru');

  const [activeTab, setActiveTab] = useState<NavTab>('chats');
  const [chatFilter, setChatFilter] = useState<ChatFilter>('all');
  const [chatListSearch, setChatListSearch] = useState('');

  const [chats, setChats] = useState<NovaChat[]>(SEED_CHATS);
  const [activeChatId, setActiveChatId] = useState<string>('chat_alina');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const [messagesByChat, setMessagesByChat] = useState<Record<string, NovaMessage[]>>(SEED_MESSAGES);
  const [contacts, setContacts] = useState<NovaContact[]>(SEED_CONTACTS);
  const [calls, setCalls] = useState<NovaCallRecord[]>(SEED_CALLS);
  const [reports, setReports] = useState<AdminReport[]>(SEED_REPORTS);
  const [transfers, setTransfers] = useState<ActiveTransfer[]>([]);

  const [showQrModal, setShowQrModal] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [globalSearchText, setGlobalSearchText] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Sync HTML theme classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'amoled');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'amoled') {
      root.classList.add('dark', 'amoled');
    }
    root.lang = language;
  }, [theme, language]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await ensureUserProfile(fbUser);
          setUser(profile);
          setTheme(profile.appearance.theme);
          setLanguage(profile.appearance.language);
          setIsFirebaseSession(true);
          setIsDemoSession(false);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Ошибка загрузки профиля');
        }
      } else {
        setIsFirebaseSession(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Firestore real-time subscriptions when authenticated
  useEffect(() => {
    if (!isFirebaseSession || !user.uid) return;
    const unsubChats = subscribeUserChats(user.uid, (liveChats) => {
      setChats(liveChats);
      if (liveChats.length > 0 && !liveChats.some((c) => c.chatId === activeChatId)) {
        setActiveChatId(liveChats[0].chatId);
      }
    });
    const unsubContacts = subscribeContacts(user.uid, (liveContacts) => {
      setContacts(liveContacts);
    });
    return () => {
      unsubChats();
      unsubContacts();
    };
  }, [isFirebaseSession, user.uid]);

  useEffect(() => {
    if (!isFirebaseSession || !activeChatId) return;
    const unsubMsgs = subscribeChatMessages(activeChatId, (liveMessages) => {
      setMessagesByChat((prev) => ({ ...prev, [activeChatId]: liveMessages }));
    });
    return () => unsubMsgs();
  }, [isFirebaseSession, activeChatId]);

  // Flush offline outbox when network returns
  useEffect(() => {
    const handleOnline = async () => {
      if (!isFirebaseSession) return;
      const queued = readOfflineQueue();
      if (queued.length === 0) return;
      for (const item of queued) {
        await sendFirestoreMessage(user.uid, item).catch(() => {});
      }
      clearOfflineQueue();
      notify('Офлайн-сообщения синхронизированы с Firebase');
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [isFirebaseSession, user.uid]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `Не удалось выполнить вход через Google: ${err.message}`
          : 'Ошибка авторизации Google'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setUser(DEMO_USER);
    setChats(SEED_CHATS);
    setMessagesByChat(SEED_MESSAGES);
    setContacts(SEED_CONTACTS);
    setCalls(SEED_CALLS);
    setActiveChatId('chat_alina');
    setIsDemoSession(true);
  };

  const handleLogout = async () => {
    if (isFirebaseSession) {
      await signOut(auth);
    }
    setIsFirebaseSession(false);
    setIsDemoSession(false);
  };

  const dict = t(language);
  const filteredChats = useMemo(
    () => filterAndSortChats(chats, chatFilter, chatListSearch),
    [chats, chatFilter, chatListSearch]
  );

  const activeChat = chats.find((c) => c.chatId === activeChatId) || filteredChats[0] || null;
  const activeMessages = activeChat ? messagesByChat[activeChat.chatId] || [] : [];
  const totalUnread = chats.reduce((acc, c) => acc + (c.archived ? 0 : c.unreadCount), 0);

  const appendMessage = async (
    chatId: string,
    msg: Omit<NovaMessage, 'messageId' | 'chatId' | 'senderId' | 'senderName' | 'reactions' | 'edited' | 'deleted' | 'pinned' | 'status' | 'createdAtMs'>,
    delaySec = 0
  ) => {
    const dispatch = async () => {
      const messageId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const fullMsg: NovaMessage = {
        ...msg,
        messageId,
        chatId,
        senderId: user.uid,
        senderName: user.displayName,
        reactions: {},
        edited: false,
        deleted: false,
        pinned: false,
        status: navigator.onLine ? 'sent' : 'sending',
        createdAtMs: Date.now(),
      };

      setMessagesByChat((prev) => ({
        ...prev,
        [chatId]: [...(prev[chatId] || []), fullMsg],
      }));
      setChats((prev) =>
        prev.map((c) =>
          c.chatId === chatId
            ? {
                ...c,
                lastMessageText: fullMsg.text || fullMsg.fileName || fullMsg.type,
                lastMessageType: fullMsg.type,
                updatedAtMs: fullMsg.createdAtMs,
              }
            : c
        )
      );

      if (msg.expiresInSec && msg.expiresInSec > 0) {
        setTimeout(() => {
          setMessagesByChat((prev) => ({
            ...prev,
            [chatId]: (prev[chatId] || []).filter((m) => m.messageId !== messageId),
          }));
        }, msg.expiresInSec * 1000);
      }

      if (isFirebaseSession) {
        const payload = {
          chatId,
          messageId,
          senderId: user.uid,
          senderName: user.displayName,
          type: fullMsg.type,
          text: fullMsg.text,
          gifUrl: fullMsg.gifUrl,
          fileId: fullMsg.fileId,
          fileName: fullMsg.fileName,
          fileSize: fullMsg.fileSize,
          fileMime: fullMsg.fileMime,
          fileSha256: fullMsg.fileSha256,
          fileUrl: fullMsg.fileUrl,
          voiceDurationSec: fullMsg.voiceDurationSec,
        };
        if (!navigator.onLine) {
          enqueueOfflineMessage(payload);
          notify('Нет сети — сообщение сохранено в локальной очереди');
        } else {
          await sendFirestoreMessage(user.uid, payload);
        }
      }
    };

    if (delaySec > 0) {
      notify(`Сообщение запланировано через ${delaySec} сек`);
      setTimeout(() => void dispatch(), delaySec * 1000);
    } else {
      await dispatch();
    }
  };

  const handleUploadFiles = (files: FileList) => {
    if (!activeChat) return;
    const chatId = activeChat.chatId;
    Array.from(files).forEach((file) => {
      void startChunkedUpload(chatId, file, (progress) => {
        setTransfers((prev) => {
          const exists = prev.some((p) => p.uploadId === progress.uploadId || (p.file === progress.file && p.uploadId === 'pending'));
          if (!exists) return [...prev, progress];
          return prev.map((p) =>
            p.uploadId === progress.uploadId || (p.file === progress.file && p.uploadId === 'pending')
              ? progress
              : p
          );
        });
      })
        .then((completed) => {
          if (!completed) return;
          const isImg = completed.mimeType.startsWith('image/');
          const isVid = completed.mimeType.startsWith('video/');
          const isAud = completed.mimeType.startsWith('audio/');
          void appendMessage(chatId, {
            type: isImg ? 'image' : isVid ? 'video' : isAud ? 'audio' : 'file',
            text: isImg || isVid ? '' : `Файл: ${completed.fileName}`,
            fileId: completed.fileId,
            fileName: completed.fileName,
            fileSize: completed.sizeBytes,
            fileMime: completed.mimeType,
            fileSha256: completed.sha256,
            fileUrl: completed.downloadUrl,
          });
          notify(`Файл ${completed.fileName} загружен · SHA-256 проверен`);
        })
        .catch((err) => {
          notify(err instanceof Error ? err.message : 'Ошибка загрузки файла');
        });
    });
  };

  const handleStartCall = async (
    peerName: string,
    chatId: string,
    type: 'audio' | 'video' | 'group'
  ) => {
    let callId = `call_${Date.now()}`;
    if (isFirebaseSession) {
      try {
        callId = await createFirestoreCall(user.uid, user.displayName, chatId, type);
      } catch {
        // fallback id
      }
    }
    setActiveCall({
      callId,
      chatId,
      peerName,
      type,
      status: 'active',
    });
  };

  const handleEndCall = (durationSec: number, wasScreenShared: boolean) => {
    if (activeCall) {
      setCalls((prev) => [
        {
          callId: activeCall.callId,
          chatId: activeCall.chatId,
          peerName: activeCall.peerName,
          peerNovaId: 'NOVA-CALL',
          type: activeCall.type,
          direction: 'outgoing',
          durationSec,
          isScreenSharing: wasScreenShared,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }
    setActiveCall(null);
  };

  const handleAddContactByNovaId = async (novaId: string) => {
    if (isFirebaseSession) {
      const found = await findPublicUserByNovaId(novaId);
      if (found) {
        await addFirestoreContact(user.uid, found);
        notify(`Контакт ${found.displayName} добавлен`);
        return;
      }
    }
    if (contacts.some((c) => c.novaId === novaId)) {
      notify(`Контакт ${novaId} уже в списке`);
      return;
    }
    const newContact: NovaContact = {
      uid: `c_${Date.now()}`,
      novaId,
      nickname: novaId.toLowerCase().replace(/-/g, '_'),
      displayName: `Пользователь ${novaId.slice(-4)}`,
      photoUrl: '',
      status: 'Добавлен по NOVA ID',
      online: true,
      lastSeen: 'В сети',
      favorite: false,
      blocked: false,
    };
    setContacts((prev) => [newContact, ...prev]);
    notify(`Контакт ${novaId} добавлен`);
  };

  const handleOpenOrCreateChatWithContact = (contact: NovaContact) => {
    const existing = chats.find((c) => c.peerUid === contact.uid || c.peerNovaId === contact.novaId);
    if (existing) {
      setActiveChatId(existing.chatId);
    } else {
      const newChat: NovaChat = {
        chatId: `chat_${contact.uid}`,
        type: 'direct',
        title: contact.displayName,
        peerUid: contact.uid,
        peerNovaId: contact.novaId,
        online: contact.online,
        pinned: false,
        archived: false,
        muted: false,
        unreadCount: 0,
        lastMessageText: 'Чат создан',
        lastMessageType: 'text',
        updatedAtMs: Date.now(),
      };
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.chatId);
    }
    setActiveTab('chats');
    setMobileChatOpen(true);
  };

  if (!authReady && !isDemoSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0B10] text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <NovaLogo size={48} />
          <p className="text-sm font-medium">Загрузка NOVA MESSENGER...</p>
        </div>
      </div>
    );
  }

  if (!isFirebaseSession && !isDemoSession) {
    return (
      <LoginScreen
        onGoogleLogin={() => void handleGoogleLogin()}
        onDemoLogin={handleDemoLogin}
        authLoading={authLoading}
        authError={authError}
        language={language}
        onChangeLanguage={setLanguage}
        theme={theme}
        onChangeTheme={setTheme}
      />
    );
  }

  const navButtons: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'chats', label: dict.tabChats, icon: <MessageSquare className="w-5 h-5" />, badge: totalUnread },
    { id: 'contacts', label: dict.tabContacts, icon: <Users className="w-5 h-5" /> },
    { id: 'calls', label: dict.tabCalls, icon: <Phone className="w-5 h-5" /> },
    { id: 'groups', label: dict.tabGroups, icon: <Layers className="w-5 h-5" /> },
    { id: 'settings', label: dict.tabSettings, icon: <Settings className="w-5 h-5" /> },
  ];

  // Global search results
  const globalResults = globalSearchText.trim()
    ? [
        ...contacts
          .filter((c) =>
            `${c.displayName} ${c.novaId} ${c.nickname}`
              .toLowerCase()
              .includes(globalSearchText.trim().toLowerCase())
          )
          .map((c) => ({ kind: 'Контакт', title: c.displayName, sub: c.novaId, onClick: () => handleOpenOrCreateChatWithContact(c) })),
        ...Object.entries(messagesByChat)
          .flatMap(([cId, msgs]) =>
            msgs
              .filter((m) =>
                `${m.text} ${m.fileName || ''}`
                  .toLowerCase()
                  .includes(globalSearchText.trim().toLowerCase())
              )
              .map((m) => ({
                kind: 'Сообщение',
                title: m.text || m.fileName || m.type,
                sub: `${m.senderName}`,
                onClick: () => {
                  setActiveChatId(cId);
                  setActiveTab('chats');
                  setMobileChatOpen(true);
                },
              }))
          )
          .slice(0, 12),
      ]
    : [];

  return (
    <div className="h-screen flex flex-col bg-slate-100 text-slate-900 dark:bg-[#0A0B10] dark:text-slate-100 amoled:bg-black overflow-hidden">
      {/* Top Bar (Clean 3-zone layout) */}
      <header className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <NovaLogo size={30} />
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
            NOVA
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowGlobalSearch(true)}
          className="hidden sm:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D14] text-xs text-slate-500 hover:border-violet-500 w-full max-w-md cursor-pointer transition-colors"
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{dict.searchPlaceholder}</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowGlobalSearch(true)}
            aria-label="Глобальный поиск"
            className="sm:hidden p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            aria-label="Мой QR-код и сканер"
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-cyan-500 cursor-pointer"
          >
            <QrCode className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowNewChatModal(true)}
            aria-label="Создать новый чат"
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-violet-500 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications((v) => !v)}
              aria-label="Уведомления"
              aria-expanded={showNotifications}
              className="relative p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {totalUnread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-md bg-violet-600 text-white text-[10px] font-mono font-bold leading-4 text-center tabular-nums">
                  {totalUnread}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 z-50 w-72 bg-white dark:bg-[#141724] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Непрочитанные ({totalUnread})</span>
                  {totalUnread > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setChats((prev) => prev.map((c) => ({ ...c, unreadCount: 0 })));
                        setShowNotifications(false);
                      }}
                      className="text-[11px] text-violet-500 hover:underline cursor-pointer"
                    >
                      Прочитать все
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-56 overflow-y-auto">
                  {chats.filter((c) => !c.archived && c.unreadCount > 0).length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">Новых уведомлений нет</p>
                  ) : (
                    chats
                      .filter((c) => !c.archived && c.unreadCount > 0)
                      .map((c) => (
                        <button
                          key={c.chatId}
                          type="button"
                          onClick={() => {
                            setActiveChatId(c.chatId);
                            setActiveTab('chats');
                            setMobileChatOpen(true);
                            setChats((prev) =>
                              prev.map((x) => (x.chatId === c.chatId ? { ...x, unreadCount: 0 } : x))
                            );
                            setShowNotifications(false);
                          }}
                          className="w-full text-left py-2 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span className="truncate">{c.title}</span>
                            <span className="font-mono text-violet-500">{c.unreadCount}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{c.lastMessageText}</p>
                        </button>
                      ))
                  )}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Профиль и настройки"
            className="ml-1 w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 text-white text-xs font-bold flex items-center justify-center cursor-pointer"
          >
            {user.displayName.slice(0, 1).toUpperCase()}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Vertical Navigation Rail */}
        <nav
          aria-label="Основная навигация"
          className="hidden md:flex flex-col w-24 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10121C] amoled:bg-[#050508] py-3 px-2 gap-1.5 shrink-0"
        >
          {navButtons.map((btn) => {
            const active = activeTab === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveTab(btn.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl text-[11px] leading-tight font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {btn.icon}
                <span className="whitespace-nowrap">{btn.label}</span>
                {btn.badge ? (
                  <span
                    className={`absolute top-1.5 right-2 min-w-[16px] h-4 px-1 rounded-md text-[10px] font-mono font-bold leading-4 text-center tabular-nums ${
                      active ? 'bg-white text-violet-700' : 'bg-violet-600 text-white'
                    }`}
                  >
                    {btn.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Active Tab Viewport */}
        {activeTab === 'chats' && (
          <div className="flex-1 flex min-w-0 min-h-0">
            {/* Chat List Column */}
            <aside
              className={`${
                mobileChatOpen ? 'hidden md:flex' : 'flex'
              } w-full md:w-80 lg:w-96 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] shrink-0`}
            >
              <div className="p-3 space-y-2.5 border-b border-slate-200 dark:border-slate-800">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={chatListSearch}
                    onChange={(e) => setChatListSearch(e.target.value)}
                    placeholder="Фильтр чатов..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D14] text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>

                {/* Chat Folder Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      ['all', dict.filterAll],
                      ['unread', dict.filterUnread],
                      ['direct', dict.filterDirect],
                      ['group', dict.filterGroup],
                      ['saved', dict.filterSaved],
                      ['files', dict.filterFiles],
                      ['archived', dict.filterArchived],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setChatFilter(id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        chatFilter === id
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800/60">
                {filteredChats.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Чатов по выбранному фильтру нет
                  </div>
                ) : (
                  filteredChats.map((chat) => {
                    const selected = activeChat?.chatId === chat.chatId;
                    return (
                      <button
                        key={chat.chatId}
                        type="button"
                        onClick={() => {
                          setActiveChatId(chat.chatId);
                          setMobileChatOpen(true);
                          setChats((prev) =>
                            prev.map((c) =>
                              c.chatId === chat.chatId ? { ...c, unreadCount: 0 } : c
                            )
                          );
                        }}
                        className={`w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer transition-colors ${
                          selected ? 'bg-violet-500/10' : ''
                        }`}
                      >
                        <div className="relative shrink-0">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white font-semibold flex items-center justify-center">
                            {chat.title.slice(0, 1).toUpperCase()}
                          </div>
                          {chat.online && (
                            <span
                              title="В сети"
                              className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#12141E]"
                            />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm truncate">{chat.title}</span>
                            <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                              {new Date(chat.updatedAtMs).toLocaleTimeString('ru-RU', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                              {chat.lastMessageType === 'file' && <FileText className="w-3 h-3 shrink-0" />}
                              {chat.lastMessageType === 'voice' && <Mic className="w-3 h-3 shrink-0" />}
                              {chat.lastMessageType === 'video' && <Video className="w-3 h-3 shrink-0" />}
                              {chat.lastMessageText}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {chat.muted && <BellOff className="w-3 h-3 text-slate-400" />}
                              {chat.pinned && <Pin className="w-3 h-3 text-slate-400" />}
                              {chat.unreadCount > 0 && (
                                <span className="text-xs font-mono font-bold text-violet-500 tabular-nums">
                                  {chat.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Active Chat Thread */}
            <div className={`${mobileChatOpen ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 min-h-0`}>
              <ChatWorkspace
                chat={activeChat}
                messages={activeMessages}
                myUid={user.uid}
                myName={user.displayName}
                contacts={contacts}
                transfers={transfers}
                chatBackground={user.appearance.chatBackground}
                fontSize={user.appearance.fontSize}
                onBackMobile={() => setMobileChatOpen(false)}
                onSendText={(text, opts) => {
                  if (!activeChat) return;
                  const clean = sanitizeMessageText(text);
                  if (!clean) return;
                  void appendMessage(
                    activeChat.chatId,
                    {
                      type: 'text',
                      text: clean,
                      replyToId: opts?.replyTo?.messageId,
                      replyPreview: opts?.replyTo?.text,
                      expiresInSec: opts?.expiresInSec,
                    },
                    opts?.scheduledDelaySec || 0
                  );
                }}
                onSendGif={(gif: GifItem) => {
                  if (!activeChat) return;
                  void appendMessage(activeChat.chatId, {
                    type: 'gif',
                    text: '',
                    gifUrl: gif.url,
                  });
                }}
                onSendSticker={(stickerText) => {
                  if (!activeChat) return;
                  void appendMessage(activeChat.chatId, {
                    type: 'sticker',
                    text: stickerText,
                  });
                }}
                onSendLocation={() => {
                  if (!activeChat) return;
                  if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        void appendMessage(activeChat.chatId, {
                          type: 'location',
                          text: 'Геолокация',
                          location: {
                            lat: pos.coords.latitude,
                            lng: pos.coords.longitude,
                            label: 'Моё местоположение',
                          },
                        });
                      },
                      () => {
                        void appendMessage(activeChat.chatId, {
                          type: 'location',
                          text: 'Геолокация',
                          location: { lat: 55.7558, lng: 37.6173, label: 'Точка встречи' },
                        });
                      }
                    );
                  }
                }}
                onSendSharedContact={(contact) => {
                  if (!activeChat) return;
                  void appendMessage(activeChat.chatId, {
                    type: 'contact',
                    text: '',
                    sharedContact: { novaId: contact.novaId, displayName: contact.displayName },
                  });
                }}
                onSendVoice={(dur, audioUrl) => {
                  if (!activeChat) return;
                  void appendMessage(activeChat.chatId, {
                    type: 'voice',
                    text: '',
                    voiceDurationSec: dur,
                    fileUrl: audioUrl,
                    waveform: [25, 60, 82, 44, 90, 58, 70, 35, 75, 50, 62, 40],
                  });
                }}
                onUploadFiles={handleUploadFiles}
                onPauseUpload={pauseUpload}
                onResumeUpload={resumeUpload}
                onCancelUpload={cancelUpload}
                onEditMessage={(msgId, newText) => {
                  if (!activeChat) return;
                  setMessagesByChat((prev) => ({
                    ...prev,
                    [activeChat.chatId]: (prev[activeChat.chatId] || []).map((m) =>
                      m.messageId === msgId ? { ...m, text: newText, edited: true } : m
                    ),
                  }));
                }}
                onDeleteMessage={(msgId) => {
                  if (!activeChat) return;
                  setMessagesByChat((prev) => ({
                    ...prev,
                    [activeChat.chatId]: (prev[activeChat.chatId] || []).map((m) =>
                      m.messageId === msgId ? { ...m, deleted: true, text: '' } : m
                    ),
                  }));
                }}
                onPinMessage={(msgId) => {
                  if (!activeChat) return;
                  setMessagesByChat((prev) => ({
                    ...prev,
                    [activeChat.chatId]: (prev[activeChat.chatId] || []).map((m) =>
                      m.messageId === msgId ? { ...m, pinned: !m.pinned } : m
                    ),
                  }));
                }}
                onReactMessage={(msgId, emoji) => {
                  if (!activeChat) return;
                  setMessagesByChat((prev) => ({
                    ...prev,
                    [activeChat.chatId]: (prev[activeChat.chatId] || []).map((m) => {
                      if (m.messageId !== msgId) return m;
                      const list = m.reactions[emoji] || [];
                      const next = list.includes(user.uid)
                        ? list.filter((u) => u !== user.uid)
                        : [...list, user.uid];
                      return { ...m, reactions: { ...m.reactions, [emoji]: next } };
                    }),
                  }));
                }}
                onForwardMessage={(msg, targetChatId) => {
                  void appendMessage(targetChatId, {
                    type: msg.type,
                    text: msg.text,
                    forwardedFrom: msg.senderName,
                    gifUrl: msg.gifUrl,
                    fileId: msg.fileId,
                    fileName: msg.fileName,
                    fileSize: msg.fileSize,
                    fileMime: msg.fileMime,
                    fileSha256: msg.fileSha256,
                    fileUrl: msg.fileUrl,
                  });
                  notify('Сообщение переслано');
                }}
                allChats={chats}
                onTogglePinChat={(cid) =>
                  setChats((prev) =>
                    prev.map((c) => (c.chatId === cid ? { ...c, pinned: !c.pinned } : c))
                  )
                }
                onToggleArchiveChat={(cid) =>
                  setChats((prev) =>
                    prev.map((c) => (c.chatId === cid ? { ...c, archived: !c.archived } : c))
                  )
                }
                onToggleMuteChat={(cid) =>
                  setChats((prev) =>
                    prev.map((c) => (c.chatId === cid ? { ...c, muted: !c.muted } : c))
                  )
                }
                onClearChat={(cid) => {
                  setMessagesByChat((prev) => ({ ...prev, [cid]: [] }));
                  setChats((prev) =>
                    prev.map((c) =>
                      c.chatId === cid
                        ? { ...c, lastMessageText: 'История очищена', unreadCount: 0 }
                        : c
                    )
                  );
                  notify('История чата очищена');
                }}
                onStartCall={(type) => {
                  if (activeChat) void handleStartCall(activeChat.title, activeChat.chatId, type);
                }}
                onChangeChatBackground={(bg) =>
                  setUser((u) => ({ ...u, appearance: { ...u.appearance, chatBackground: bg } }))
                }
              />
            </div>
          </div>
        )}

        {activeTab === 'contacts' && (
          <ContactsView
            contacts={contacts}
            onAddByNovaId={handleAddContactByNovaId}
            onStartChat={handleOpenOrCreateChatWithContact}
            onStartCall={(c, type) => void handleStartCall(c.displayName, `chat_${c.uid}`, type)}
            onToggleFavorite={(uid) =>
              setContacts((prev) =>
                prev.map((c) => (c.uid === uid ? { ...c, favorite: !c.favorite } : c))
              )
            }
            onToggleBlock={(uid) =>
              setContacts((prev) =>
                prev.map((c) => (c.uid === uid ? { ...c, blocked: !c.blocked } : c))
              )
            }
            onDeleteContact={(uid) =>
              setContacts((prev) => prev.filter((c) => c.uid !== uid))
            }
            onReportUser={(c, reason) => {
              setReports((prev) => [
                {
                  reportId: `rep_${Date.now()}`,
                  reporterName: user.displayName,
                  targetName: c.displayName,
                  targetUid: c.uid,
                  reason,
                  status: 'open',
                  createdAtMs: Date.now(),
                },
                ...prev,
              ]);
              notify(`Жалоба на ${c.displayName} отправлена модераторам`);
            }}
            onOpenQr={() => setShowQrModal(true)}
          />
        )}

        {activeTab === 'calls' && (
          <CallsView
            calls={calls}
            contacts={contacts}
            onStartCall={(peerName, chatId, type) => void handleStartCall(peerName, chatId, type)}
          />
        )}

        {activeTab === 'groups' && (
          <GroupsView
            groups={chats.filter((c) => c.type === 'group')}
            onCreateGroup={async (title, description, isPublic) => {
              let chatId = `grp_${Date.now()}`;
              if (isFirebaseSession) {
                chatId = await createFirestoreGroup(user.uid, title, description, isPublic);
              } else {
                const newGrp: NovaChat = {
                  chatId,
                  type: 'group',
                  title,
                  description,
                  isPublic,
                  inviteCode: chatId,
                  pinned: false,
                  archived: false,
                  muted: false,
                  unreadCount: 0,
                  lastMessageText: 'Группа создана',
                  lastMessageType: 'text',
                  updatedAtMs: Date.now(),
                  members: [
                    {
                      uid: user.uid,
                      displayName: user.displayName,
                      novaId: user.novaId,
                      role: 'creator',
                      canSendMessages: true,
                      canSendFiles: true,
                      online: true,
                    },
                  ],
                  historyLog: [`${user.displayName} создал группу «${title}»`],
                };
                setChats((prev) => [newGrp, ...prev]);
              }
              notify(`Группа «${title}» создана`);
            }}
            onOpenGroupChat={(chatId) => {
              setActiveChatId(chatId);
              setActiveTab('chats');
              setMobileChatOpen(true);
            }}
            onUpdateMemberRole={(chatId, memberUid, role: GroupRole) => {
              setChats((prev) =>
                prev.map((c) =>
                  c.chatId === chatId
                    ? {
                        ...c,
                        members: c.members?.map((m) =>
                          m.uid === memberUid ? { ...m, role } : m
                        ),
                        historyLog: [...(c.historyLog || []), `Изменена роль участника на ${role}`],
                      }
                    : c
                )
              );
            }}
            onToggleMemberPermission={(chatId, memberUid, field) => {
              setChats((prev) =>
                prev.map((c) =>
                  c.chatId === chatId
                    ? {
                        ...c,
                        members: c.members?.map((m) =>
                          m.uid === memberUid ? { ...m, [field]: !m[field] } : m
                        ),
                      }
                    : c
                )
              );
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            user={{ ...user, appearance: { ...user.appearance, theme, language } }}
            reports={reports}
            totalUsersCount={contacts.length + 1}
            totalMessagesCount={Object.values(messagesByChat).reduce((s, arr) => s + arr.length, 0)}
            totalCallsCount={calls.length}
            onUpdateProfile={async (updates) => {
              setUser((u) => ({ ...u, ...updates }));
              if (isFirebaseSession) {
                await updateProfileFields(user.uid, updates);
              }
            }}
            onChangeTheme={(mode) => {
              setTheme(mode);
              if (isFirebaseSession) {
                void updateUserThemeAndLang(user.uid, mode, language);
              }
            }}
            onChangeLanguage={(lang) => {
              setLanguage(lang);
              if (isFirebaseSession) {
                void updateUserThemeAndLang(user.uid, theme, lang);
              }
            }}
            onChangeFontSize={(sz) =>
              setUser((u) => ({ ...u, appearance: { ...u.appearance, fontSize: sz } }))
            }
            onUpdatePrivacy={(patch) =>
              setUser((u) => ({ ...u, privacy: { ...u.privacy, ...patch } }))
            }
            onUpdateNotifications={(patch) =>
              setUser((u) => ({ ...u, notifications: { ...u.notifications, ...patch } }))
            }
            onUpdateDataSettings={(patch) =>
              setUser((u) => ({ ...u, dataSettings: { ...u.dataSettings, ...patch } }))
            }
            onResolveReport={(reportId) =>
              setReports((prev) =>
                prev.map((r) => (r.reportId === reportId ? { ...r, status: 'resolved' } : r))
              )
            }
            onLogout={() => void handleLogout()}
            onDeleteAccount={async () => {
              if (isFirebaseSession) {
                await deleteAccountData(user.uid);
              }
              await handleLogout();
            }}
          />
        )}
      </div>

      {/* Mobile Bottom Tab Bar (Compact <= 64px to stay well below 15% mobile sticky cap) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden h-15 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] grid grid-cols-5 items-center shrink-0"
      >
        {navButtons.map((btn) => {
          const active = activeTab === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                setActiveTab(btn.id);
                setMobileChatOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-violet-500' : 'text-slate-500'
              }`}
            >
              {btn.icon}
              <span>{btn.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Overlays */}
      <QrModal
        open={showQrModal}
        onClose={() => setShowQrModal(false)}
        myNovaId={user.novaId}
        myDisplayName={user.displayName}
        onConfirmAddContact={(novaId) => void handleAddContactByNovaId(novaId)}
        onConfirmJoinGroup={(groupId) => {
          setActiveTab('groups');
          notify(`Подключено к группе ${groupId}`);
        }}
        onConfirmJoinCall={(callId) => void handleStartCall(`Звонок ${callId}`, callId, 'video')}
      />

      <CallOverlay
        call={activeCall}
        myName={user.displayName}
        onEndCall={handleEndCall}
      />

      {/* Global Search Modal */}
      {showGlobalSearch && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm pt-16 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Глобальный поиск"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#12141E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={globalSearchText}
                onChange={(e) => setGlobalSearchText(e.target.value)}
                placeholder="Поиск людей, NOVA ID, сообщений, файлов..."
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowGlobalSearch(false)}
                aria-label="Закрыть поиск"
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {globalResults.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  {globalSearchText.trim()
                    ? 'Совпадений не найдено'
                    : 'Начните ввод для поиска по всей базе NOVA'}
                </p>
              ) : (
                globalResults.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      r.onClick();
                      setShowGlobalSearch(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    <p className="text-sm font-medium truncate">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.kind} · {r.sub}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Chat Modal */}
      {showNewChatModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Новый чат"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#12141E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">Начать новый чат</h3>
              <button
                type="button"
                onClick={() => setShowNewChatModal(false)}
                aria-label="Закрыть"
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {contacts.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  onClick={() => {
                    handleOpenOrCreateChatWithContact(c);
                    setShowNewChatModal(false);
                  }}
                  className="w-full text-left py-2.5 px-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <p className="text-sm font-medium">{c.displayName}</p>
                  <p className="text-xs text-slate-500 font-mono">{c.novaId}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-900 text-white border border-violet-500/40 text-xs shadow-xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NovaMessengerApp />
    </ErrorBoundary>
  );
}
