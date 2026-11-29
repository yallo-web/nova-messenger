import React, { useState } from 'react';
import {
  Users,
  Plus,
  MessageSquare,
  Lock,
  Globe,
  Shield,
  Copy,
  Check,
  History,
} from 'lucide-react';
import { GroupRole, NovaChat } from '../types/nova';

interface GroupsViewProps {
  groups: NovaChat[];
  onCreateGroup: (title: string, description: string, isPublic: boolean) => Promise<void> | void;
  onOpenGroupChat: (chatId: string) => void;
  onUpdateMemberRole: (chatId: string, memberUid: string, role: GroupRole) => void;
  onToggleMemberPermission: (
    chatId: string,
    memberUid: string,
    field: 'canSendMessages' | 'canSendFiles'
  ) => void;
}

export const GroupsView: React.FC<GroupsViewProps> = ({
  groups,
  onCreateGroup,
  onOpenGroupChat,
  onUpdateMemberRole,
  onToggleMemberPermission,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.chatId || '');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const selectedGroup = groups.find((g) => g.chatId === selectedGroupId) || groups[0] || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateGroup(title.trim(), description.trim(), isPublic);
    setTitle('');
    setDescription('');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Группы и роли</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Публичные и закрытые группы, приглашения по QR-коду, роли и права участников
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Create Group + Group List */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-semibold">Создать группу</h2>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Название группы"
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Описание группы..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-sm focus:outline-none focus:border-violet-500 resize-none"
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Тип доступа:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPublic(false)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer ${
                    !isPublic ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  <Lock className="w-3 h-3" /> Закрытая
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublic(true)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer ${
                    isPublic ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  <Globe className="w-3 h-3" /> Публичная
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Создать группу
            </button>
          </form>

          <div className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
            {groups.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">Нет активных групп</div>
            ) : (
              groups.map((grp) => (
                <div
                  key={grp.chatId}
                  onClick={() => setSelectedGroupId(grp.chatId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedGroupId(grp.chatId);
                  }}
                  className={`p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50 ${
                    selectedGroup?.chatId === grp.chatId ? 'bg-violet-500/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{grp.title}</p>
                      <p className="text-xs text-slate-500">
                        {grp.isPublic ? 'Публичная' : 'Закрытая'} · {grp.members?.length || 1} уч.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenGroupChat(grp.chatId);
                    }}
                    aria-label={`Открыть чат группы ${grp.title}`}
                    className="p-2 rounded-lg bg-violet-600 text-white hover:bg-violet-500 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Selected Group Management */}
        <div className="lg:col-span-7">
          {!selectedGroup ? (
            <div className="bg-white dark:bg-[#12141E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
              Выберите группу для управления участниками и правами
            </div>
          ) : (
            <div className="bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-semibold">{selectedGroup.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedGroup.description || 'Описание не задано'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const uri = `nova://group/${selectedGroup.inviteCode || selectedGroup.chatId}`;
                    void navigator.clipboard?.writeText(uri);
                    setCopiedCode(selectedGroup.chatId);
                    setTimeout(() => setCopiedCode(null), 1500);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  {copiedCode === selectedGroup.chatId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Пригласительная ссылка
                </button>
              </div>

              {/* Members & Roles */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-violet-500" /> Участники и роли
                </h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(selectedGroup.members || []).map((member) => (
                    <div
                      key={member.uid}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">{member.displayName}</p>
                        <p className="text-xs text-slate-500 font-mono">{member.novaId}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          aria-label={`Роль для ${member.displayName}`}
                          value={member.role}
                          disabled={member.role === 'creator'}
                          onChange={(e) =>
                            onUpdateMemberRole(
                              selectedGroup.chatId,
                              member.uid,
                              e.target.value as GroupRole
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                        >
                          <option value="creator" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Создатель</option>
                          <option value="admin" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Администратор</option>
                          <option value="moderator" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Модератор</option>
                          <option value="member" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Участник</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            onToggleMemberPermission(
                              selectedGroup.chatId,
                              member.uid,
                              'canSendMessages'
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                            member.canSendMessages
                              ? 'border-emerald-500/40 text-emerald-400'
                              : 'border-rose-500/40 text-rose-400'
                          }`}
                        >
                          {member.canSendMessages ? 'Чат: разрешён' : 'Чат: запрещён'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onToggleMemberPermission(
                              selectedGroup.chatId,
                              member.uid,
                              'canSendFiles'
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                            member.canSendFiles
                              ? 'border-cyan-500/40 text-cyan-400'
                              : 'border-rose-500/40 text-rose-400'
                          }`}
                        >
                          {member.canSendFiles ? 'Файлы: да' : 'Файлы: нет'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Group Audit Log */}
              {selectedGroup.historyLog && selectedGroup.historyLog.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> История изменений группы
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    {selectedGroup.historyLog.map((entry, idx) => (
                      <li key={idx}>· {entry}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
