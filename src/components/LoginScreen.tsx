import React from 'react';
import { QrCode, ArrowRight, Globe } from 'lucide-react';
import { NovaLogo } from './NovaLogo';
import { NovaChunkTransferIcon, NovaScreenShareIcon, NovaShieldIcon } from './NovaIcons';
import { LanguageCode, ThemeMode } from '../utils/novaCore';
import { LANGUAGE_LABELS, t } from '../i18n';

interface LoginScreenProps {
  onGoogleLogin: () => void;
  onDemoLogin: () => void;
  authLoading: boolean;
  authError: string | null;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onGoogleLogin,
  onDemoLogin,
  authLoading,
  authError,
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
}) => {
  const dict = t(language);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0A0B10] dark:text-slate-100 amoled:bg-black transition-colors">
      {/* Minimal 3-zone header */}
      <header className="flex items-center justify-between gap-6 px-6 py-4 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-3 shrink-0">
          <NovaLogo size={32} />
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
            {dict.appName}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label htmlFor="login-lang" className="sr-only">
            Язык интерфейса
          </label>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <select
              id="login-lang"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                <option key={code} value={code} className="bg-white dark:bg-slate-900">
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(['dark', 'light', 'amoled'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeTheme(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  theme === mode
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode === 'dark' ? 'Тёмная' : mode === 'light' ? 'Светлая' : 'AMOLED'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="max-w-5xl w-full grid lg:grid-cols-12 gap-10 items-center">
          {/* Left focal block */}
          <div className="lg:col-span-7 space-y-6 animate-nova-enter">
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>Android Kotlin &amp; Compose</span>
              <span aria-hidden="true">·</span>
              <span>Firebase Auth &amp; Firestore</span>
              <span aria-hidden="true">·</span>
              <span>WebRTC HD</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-balance">
              Общение без границ: звонки, экраны и файлы до 2 ГБ
            </h1>

            <p className="text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {dict.tagline}. Единый аккаунт Google для Android и Web, мгновенный обмен по QR-коду и сквозная проверка целостности SHA-256.
            </p>

            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400 text-sm"
              >
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold text-sm shadow-lg shadow-violet-600/20 transition-all cursor-pointer whitespace-nowrap min-h-[46px]"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {authLoading ? 'Выполняется вход...' : dict.signInGoogle}
              </button>

              <button
                type="button"
                onClick={onDemoLogin}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-cyan-500 text-slate-800 dark:text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap min-h-[46px]"
              >
                {dict.demoMode}
                <ArrowRight className="w-4 h-4 text-cyan-500" />
              </button>
            </div>
          </div>

          {/* Right structured capability list (single elevation, no nested card sandwiches) */}
          <div className="lg:col-span-5 bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold">Ключевые модули NOVA</h2>

            <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
              <div className="py-3.5 first:pt-0 flex items-start gap-3.5">
                <NovaScreenShareIcon className="w-5 h-5 text-cyan-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">WebRTC звонки и показ экрана</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Аудио, видео 1-на-1, групповые сессии и захват экрана с явным разрешением
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3.5">
                <NovaChunkTransferIcon className="w-5 h-5 text-violet-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Передача файлов до 2 ГБ</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Чанковая загрузка, пауза, возобновление и контроль целостности SHA-256
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3.5">
                <QrCode className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">NOVA ID и защищённые QR-коды</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Добавление контактов, групп и звонков с защитой от поддельных ссылок
                  </p>
                </div>
              </div>

              <div className="py-3.5 last:pb-0 flex items-start gap-3.5">
                <NovaShieldIcon className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Приватность и Firebase Rules</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Изоляция личных данных, офлайн-очередь отправки и локальные ключи E2EE
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
