import React, { useState } from 'react';
import {
  Search,
  UserPlus,
  QrCode,
  MessageSquare,
  Phone,
  Video,
  Star,
  Ban,
  Trash2,
  Flag,
} from 'lucide-react';
import { NovaContact } from '../types/nova';

interface ContactsViewProps {
  contacts: NovaContact[];
  onAddByNovaId: (novaId: string) => Promise<void> | void;
  onStartChat: (contact: NovaContact) => void;
  onStartCall: (contact: NovaContact, type: 'audio' | 'video') => void;
  onToggleFavorite: (uid: string) => void;
  onToggleBlock: (uid: string) => void;
  onDeleteContact: (uid: string) => void;
  onReportUser: (contact: NovaContact, reason: string) => void;
  onOpenQr: () => void;
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  contacts,
  onAddByNovaId,
  onStartChat,
  onStartCall,
  onToggleFavorite,
  onToggleBlock,
  onDeleteContact,
  onReportUser,
  onOpenQr,
}) => {
  const [search, setSearch] = useState('');
  const [addNovaId, setAddNovaId] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'favorites' | 'blocked'>('all');

  const filtered = contacts.filter((c) => {
    if (filter === 'favorites' && !c.favorite) return false;
    if (filter === 'blocked' && !c.blocked) return false;
    if (filter === 'all' && c.blocked) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.nickname.toLowerCase().includes(q) ||
        c.novaId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const cleaned = addNovaId.trim().toUpperCase();
    if (!/^NOVA-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleaned)) {
      setAddError('Введите корректный NOVA ID в формате NOVA-XXXX-XXXX');
      return;
    }
    await onAddByNovaId(cleaned);
    setAddNovaId('');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Контакты</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Поиск по NOVA ID, никнейму и быстрое добавление через QR-код
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQr}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium cursor-pointer"
        >
          <QrCode className="w-4 h-4" /> Мой QR и сканер
        </button>
      </div>

      {/* Add by NOVA ID + Search */}
      <div className="grid md:grid-cols-2 gap-4">
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5"
        >
          <label htmlFor="add-nova-id" className="text-xs font-semibold text-slate-500">
            Добавить по NOVA ID
          </label>
          <div className="flex gap-2">
            <input
              id="add-nova-id"
              type="text"
              value={addNovaId}
              onChange={(e) => setAddNovaId(e.target.value)}
              placeholder="NOVA-3X8R-5L1W"
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm font-mono focus:outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium cursor-pointer"
            >
              <UserPlus className="w-4 h-4" /> Добавить
            </button>
          </div>
          {addError && <p className="text-xs text-rose-400">{addError}</p>}
        </form>

        <div className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
          <label htmlFor="search-contacts" className="text-xs font-semibold text-slate-500">
            Фильтр и поиск
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="search-contacts"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Имя, @никнейм или NOVA ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {(
          [
            ['all', 'Все контакты'],
            ['favorites', 'Избранные'],
            ['blocked', 'Чёрный список'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              filter === id
                ? 'bg-violet-600 text-white'
                : 'bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Contacts List */}
      <div className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Список пуст. Добавьте собеседника по NOVA ID или через QR-код.
          </div>
        ) : (
          filtered.map((contact) => (
            <div
              key={contact.uid}
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 text-white font-semibold flex items-center justify-center shrink-0">
                  {contact.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{contact.displayName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    @{contact.nickname} · <span className="font-mono">{contact.novaId}</span> ·{' '}
                    {contact.online ? 'в сети' : contact.lastSeen}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!contact.blocked && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartChat(contact)}
                      aria-label={`Написать ${contact.displayName}`}
                      className="p-2.5 rounded-xl bg-violet-600/15 text-violet-500 hover:bg-violet-600 hover:text-white cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(contact, 'audio')}
                      aria-label={`Аудиозвонок ${contact.displayName}`}
                      className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(contact, 'video')}
                      aria-label={`Видеозвонок ${contact.displayName}`}
                      className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-cyan-500 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onToggleFavorite(contact.uid)}
                  aria-label="Избранный контакт"
                  className={`p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                    contact.favorite ? 'text-amber-400' : 'text-slate-400'
                  }`}
                >
                  <Star className={`w-4 h-4 ${contact.favorite ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleBlock(contact.uid)}
                  aria-label={contact.blocked ? 'Разблокировать' : 'Заблокировать'}
                  className={`p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                    contact.blocked ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  <Ban className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onReportUser(contact, 'Нарушение правил сообщества')}
                  aria-label={`Пожаловаться на ${contact.displayName}`}
                  className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteContact(contact.uid)}
                  aria-label={`Удалить контакт ${contact.displayName}`}
                  className="p-2.5 rounded-xl hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
