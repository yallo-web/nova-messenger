import React from 'react';
import {
  Phone,
  Video,
  Users,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  MonitorUp,
} from 'lucide-react';
import { NovaCallRecord, NovaContact } from '../types/nova';

interface CallsViewProps {
  calls: NovaCallRecord[];
  contacts: NovaContact[];
  onStartCall: (peerName: string, chatId: string, type: 'audio' | 'video' | 'group') => void;
}

export const CallsView: React.FC<CallsViewProps> = ({ calls, contacts, onStartCall }) => {
  const formatDuration = (sec: number) => {
    if (sec <= 0) return 'Пропущен';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m} мин ${s} с`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Звонки и WebRTC</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Аудио-, видеозвонки, групповые конференции и демонстрация экрана
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onStartCall(contacts[0]?.displayName || 'Алина Соколова', 'chat_alina', 'video')
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium cursor-pointer"
          >
            <Video className="w-4 h-4" /> Новый видеозвонок
          </button>
          <button
            type="button"
            onClick={() => onStartCall('NOVA Core Engineering', 'chat_core_group', 'group')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium cursor-pointer"
          >
            <Users className="w-4 h-4 text-cyan-500" /> Групповой звонок
          </button>
        </div>
      </div>

      {/* Quick Contacts Call Strip */}
      <div className="grid sm:grid-cols-3 gap-3">
        {contacts.slice(0, 3).map((c) => (
          <div
            key={c.uid}
            className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{c.displayName}</p>
              <p className="text-xs text-slate-500 font-mono">{c.novaId}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onStartCall(c.displayName, `chat_${c.uid}`, 'audio')}
                aria-label={`Позвонить ${c.displayName}`}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-violet-600 hover:text-white cursor-pointer transition-colors"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall(c.displayName, `chat_${c.uid}`, 'video')}
                aria-label={`Видеозвонок ${c.displayName}`}
                className="p-2 rounded-xl bg-cyan-600/15 text-cyan-500 hover:bg-cyan-600 hover:text-white cursor-pointer transition-colors"
              >
                <Video className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Call History */}
      <div className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
        {calls.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">История звонков пуста</div>
        ) : (
          calls.map((call) => (
            <div key={call.callId} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    call.direction === 'missed'
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-violet-500/15 text-violet-400'
                  }`}
                >
                  {call.direction === 'incoming' ? (
                    <PhoneIncoming className="w-4 h-4" />
                  ) : call.direction === 'outgoing' ? (
                    <PhoneOutgoing className="w-4 h-4" />
                  ) : (
                    <PhoneMissed className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm truncate">{call.peerName}</p>
                    {call.isScreenSharing && (
                      <MonitorUp className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {call.type === 'video' ? 'Видео' : call.type === 'group' ? 'Группа' : 'Аудио'} ·{' '}
                    {formatDuration(call.durationSec)} ·{' '}
                    {new Date(call.createdAtMs).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartCall(call.peerName, call.chatId, call.type)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-violet-600 hover:text-white text-xs font-medium cursor-pointer transition-colors"
              >
                Перезвонить
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
