import React, { useEffect, useState } from 'react';
import {
  User,
  Shield,
  Bell,
  Palette,
  HardDrive,
  Lock,
  ShieldAlert,
  LogOut,
  Trash2,
  KeyRound,
  Smartphone,
  Check,
  Copy,
} from 'lucide-react';
import { AdminReport, NovaUserProfile } from '../types/nova';
import { formatFileSize, LanguageCode, ThemeMode } from '../utils/novaCore';
import { LANGUAGE_LABELS } from '../i18n';
import { NovaLogo } from './NovaLogo';
import { NovaApkIcon } from './NovaIcons';

interface SettingsViewProps {
  user: NovaUserProfile;
  reports: AdminReport[];
  totalUsersCount: number;
  totalMessagesCount: number;
  totalCallsCount: number;
  onUpdateProfile: (updates: {
    displayName: string;
    nickname: string;
    status: string;
    bio: string;
  }) => Promise<void> | void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeFontSize: (size: 14 | 15 | 16) => void;
  onUpdatePrivacy: (patch: Partial<NovaUserProfile['privacy']>) => void;
  onUpdateNotifications: (patch: Partial<NovaUserProfile['notifications']>) => void;
  onUpdateDataSettings: (patch: Partial<NovaUserProfile['dataSettings']>) => void;
  onResolveReport: (reportId: string) => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
}

type SettingsTab =
  | 'account'
  | 'privacy'
  | 'notifications'
  | 'appearance'
  | 'storage'
  | 'security'
  | 'admin';

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  reports,
  totalUsersCount,
  totalMessagesCount,
  totalCallsCount,
  onUpdateProfile,
  onChangeTheme,
  onChangeLanguage,
  onChangeFontSize,
  onUpdatePrivacy,
  onUpdateNotifications,
  onUpdateDataSettings,
  onResolveReport,
  onLogout,
  onDeleteAccount,
}) => {
  const [section, setSection] = useState<SettingsTab>('account');
  const [displayName, setDisplayName] = useState(user.displayName);
  const [nickname, setNickname] = useState(user.nickname);
  const [status, setStatus] = useState(user.status);
  const [bio, setBio] = useState(user.bio);
  const [savedNotice, setSavedNotice] = useState(false);
  const [storageStats, setStorageStats] = useState<{ fileCount: number; totalBytes: number }>({
    fileCount: 0,
    totalBytes: 0,
  });
  const [e2eeFingerprint, setE2eeFingerprint] = useState(user.privacy.e2eeFingerprint);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    fetch('/api/admin/storage-stats')
      .then((r) => r.json())
      .then((d: { fileCount?: number; totalBytes?: number }) => {
        setStorageStats({
          fileCount: d.fileCount || 0,
          totalBytes: d.totalBytes || 0,
        });
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({ displayName, nickname, status, bio });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const regenerateLocalE2eeKey = async () => {
    try {
      const kp = await crypto.subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        ['deriveKey']
      );
      const raw = await crypto.subtle.exportKey('raw', kp.publicKey);
      const digest = await crypto.subtle.digest('SHA-256', raw);
      const hex = Array.from(new Uint8Array(digest))
        .slice(0, 12)
        .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
        .join('')
        .replace(/(.{4})/g, '$1 ')
        .trim();
      setE2eeFingerprint(hex);
      onUpdatePrivacy({ e2eeFingerprint: hex });
    } catch {
      // ignore if subtle crypto blocked
    }
  };

  const navItems: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'account', label: 'Аккаунт', icon: <User className="w-4 h-4" /> },
    { id: 'privacy', label: 'Приватность', icon: <Shield className="w-4 h-4" /> },
    { id: 'notifications', label: 'Уведомления', icon: <Bell className="w-4 h-4" /> },
    { id: 'appearance', label: 'Внешний вид', icon: <Palette className="w-4 h-4" /> },
    { id: 'storage', label: 'Данные и память', icon: <HardDrive className="w-4 h-4" /> },
    { id: 'security', label: 'Безопасность', icon: <Lock className="w-4 h-4" /> },
  ];

  if (user.isAdmin) {
    navItems.push({
      id: 'admin',
      label: 'Админ-панель',
      icon: <ShieldAlert className="w-4 h-4 text-amber-400" />,
    });
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold">Настройки</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Управление профилем Google, приватностью, темой, локальным кэшем и безопасностью
        </p>
      </div>

      <div className="grid md:grid-cols-12 gap-6">
        {/* Left Sections Menu */}
        <div className="md:col-span-4 lg:col-span-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer transition-colors ${
                section === item.id
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Выйти из аккаунта
            </button>
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="md:col-span-8 lg:col-span-9 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          {section === 'account' && (
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <NovaLogo size={42} />
                  <div>
                    <h2 className="font-display text-lg font-semibold">Профиль NOVA</h2>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span>{user.novaId} · {user.email}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(user.novaId);
                          setCopiedId(true);
                          setTimeout(() => setCopiedId(false), 1500);
                        }}
                        aria-label="Скопировать NOVA ID"
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-violet-500 cursor-pointer"
                      >
                        {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-500 font-medium">
                    <Check className="w-3.5 h-3.5" /> Сохранено
                  </span>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prof-name" className="text-xs font-medium text-slate-500">
                    Имя отображения
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="prof-nick" className="text-xs font-medium text-slate-500">
                    Никнейм
                  </label>
                  <input
                    id="prof-nick"
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prof-status" className="text-xs font-medium text-slate-500">
                  Статус
                </label>
                <input
                  id="prof-status"
                  type="text"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prof-bio" className="text-xs font-medium text-slate-500">
                  Биография
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500 resize-none"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium cursor-pointer"
              >
                Сохранить изменения
              </button>
            </form>
          )}

          {section === 'privacy' && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold">Приватность и E2EE</h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                  <span>Скрывать статус «в сети»</span>
                  <input
                    type="checkbox"
                    checked={user.privacy.hideOnline}
                    onChange={(e) => onUpdatePrivacy({ hideOnline: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                  <span>Скрывать время последней активности</span>
                  <input
                    type="checkbox"
                    checked={user.privacy.hideLastSeen}
                    onChange={(e) => onUpdatePrivacy({ hideLastSeen: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span>Кто может звонить</span>
                  <select
                    value={user.privacy.allowCallsFrom}
                    onChange={(e) =>
                      onUpdatePrivacy({
                        allowCallsFrom: e.target.value as NovaUserProfile['privacy']['allowCallsFrom'],
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  >
                    <option value="everyone" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Все пользователи</option>
                    <option value="contacts" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Только контакты</option>
                    <option value="nobody" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Никто</option>
                  </select>
                </div>
                <div className="py-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-cyan-500" />
                      Локальный ключ ECDH P-256 (без передачи на сервер)
                    </span>
                    <button
                      type="button"
                      onClick={() => void regenerateLocalE2eeKey()}
                      className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs cursor-pointer"
                    >
                      Обновить ключ
                    </button>
                  </div>
                  <p className="font-mono text-xs text-cyan-500">{e2eeFingerprint}</p>
                </div>
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold">Уведомления (FCM)</h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Включить push-уведомления</span>
                  <input
                    type="checkbox"
                    checked={user.notifications.enabled}
                    onChange={(e) => onUpdateNotifications({ enabled: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Только личные сообщения</span>
                  <input
                    type="checkbox"
                    checked={user.notifications.directOnly}
                    onChange={(e) => onUpdateNotifications({ directOnly: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Звук и вибрация</span>
                  <input
                    type="checkbox"
                    checked={user.notifications.sound}
                    onChange={(e) => onUpdateNotifications({ sound: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Предпросмотр текста в уведомлении</span>
                  <input
                    type="checkbox"
                    checked={user.notifications.preview}
                    onChange={(e) => onUpdateNotifications({ preview: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
              </div>
            </div>
          )}

          {section === 'appearance' && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold">Внешний вид и язык</h2>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">Тема оформления</p>
                <div className="grid grid-cols-3 gap-3">
                  {(['dark', 'light', 'amoled'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeTheme(mode)}
                      className={`py-3 px-4 rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                        user.appearance.theme === mode
                          ? 'border-violet-500 bg-violet-600/15 text-violet-700 dark:text-violet-300'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {mode === 'dark' ? 'Тёмная' : mode === 'light' ? 'Светлая' : 'AMOLED Black'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="settings-lang" className="text-xs font-medium text-slate-500 block">
                  Язык интерфейса
                </label>
                <select
                  id="settings-lang"
                  value={user.appearance.language}
                  onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                  className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm"
                >
                  {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                    <option key={code} value={code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                      {LANGUAGE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">Размер текста сообщений</p>
                <div className="flex gap-2">
                  {([14, 15, 16] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onChangeFontSize(sz)}
                      className={`px-4 py-2 rounded-xl border text-xs font-mono cursor-pointer ${
                        user.appearance.fontSize === sz
                          ? 'border-violet-500 bg-violet-600 text-white'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'storage' && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold">Данные и хранилище (до 2 ГБ)</h2>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Файлов на сервере</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">{storageStats.fileCount}</p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Объём хранилища</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">
                    {formatFileSize(storageStats.totalBytes)}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Лимит 1 файла</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">2.00 ГБ</p>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Автозагрузка фотографий</span>
                  <input
                    type="checkbox"
                    checked={user.dataSettings.autoDownloadPhotos}
                    onChange={(e) =>
                      onUpdateDataSettings({ autoDownloadPhotos: e.target.checked })
                    }
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Автозагрузка видео</span>
                  <input
                    type="checkbox"
                    checked={user.dataSettings.autoDownloadVideos}
                    onChange={(e) =>
                      onUpdateDataSettings({ autoDownloadVideos: e.target.checked })
                    }
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
                <label className="py-3 flex items-center justify-between cursor-pointer">
                  <span>Разрешить передачу по мобильной сети</span>
                  <input
                    type="checkbox"
                    checked={user.dataSettings.useMobileData}
                    onChange={(e) => onUpdateDataSettings({ useMobileData: e.target.checked })}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
              </div>
            </div>
          )}

          {section === 'security' && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold">Устройства, Android APK и удаление аккаунта</h2>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-cyan-500 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Текущая сессия Web / Android Sync</p>
                    <p className="text-xs text-slate-500">Firebase Auth · Активна сейчас</p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3.5">
                <NovaApkIcon className="w-6 h-6 text-violet-500 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-semibold">Сборка Android APK через GitHub Actions</p>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                    Пакет <span className="font-mono text-slate-700 dark:text-slate-300">com.nova.messenger</span> настроен в{' '}
                    <span className="font-mono text-violet-500">.github/workflows/build-apk.yml</span> с адаптивной иконкой и поддержкой WebRTC, MediaProjection и файлов до 2 ГБ.
                    Запустите workflow «Build NOVA Messenger APK &amp; AAB» во вкладке Actions на GitHub и скачайте артефакт <span className="font-mono">nova-messenger-apk</span>.
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-sm font-medium cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Удалить аккаунт и данные
                  </button>
                ) : (
                  <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 space-y-3">
                    <p className="text-sm text-rose-300">
                      Подтвердить удаление профиля NOVA и выход из сессии?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={onDeleteAccount}
                        className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Удалить навсегда
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-4 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'admin' && user.isAdmin && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold">Административная панель NOVA</h2>
                <p className="text-xs text-slate-500">
                  Статистика платформы, модерация жалоб и контроль хранилища (защищено Firestore Rules)
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Пользователи</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">{totalUsersCount}</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Сообщений</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">{totalMessagesCount}</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Звонков WebRTC</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">{totalCallsCount}</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500">Хранилище</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">
                    {formatFileSize(storageStats.totalBytes)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-500">Жалобы пользователей</h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {reports.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">Открытых жалоб нет</p>
                  ) : (
                    reports.map((rep) => (
                      <div key={rep.reportId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-medium">
                            {rep.targetName} — {rep.reason}
                          </p>
                          <p className="text-slate-500">Отправитель: {rep.reporterName} · Статус: {rep.status}</p>
                        </div>
                        {rep.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => onResolveReport(rep.reportId)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium cursor-pointer"
                          >
                            Закрыть жалобу
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
