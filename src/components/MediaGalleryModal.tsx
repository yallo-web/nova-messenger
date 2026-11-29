import React, { useState } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  Download,
  Forward,
  FileText,
  Music,
  Film,
  Image as ImageIcon,
  Repeat,
  Shuffle,
  ShieldCheck,
} from 'lucide-react';
import { NovaMessage } from '../types/nova';
import { formatFileSize } from '../utils/novaCore';

interface MediaGalleryModalProps {
  open: boolean;
  onClose: () => void;
  chatTitle: string;
  messages: NovaMessage[];
  initialSelected?: NovaMessage | null;
  onForwardMessage?: (msg: NovaMessage) => void;
}

export const MediaGalleryModal: React.FC<MediaGalleryModalProps> = ({
  open,
  onClose,
  chatTitle,
  messages,
  initialSelected,
  onForwardMessage,
}) => {
  const [filter, setFilter] = useState<'all' | 'media' | 'audio' | 'files'>('all');
  const [selected, setSelected] = useState<NovaMessage | null>(initialSelected || null);
  const [zoom, setZoom] = useState(1);
  const [repeatAudio, setRepeatAudio] = useState(false);
  const [shuffleAudio, setShuffleAudio] = useState(false);

  if (!open) return null;

  const mediaMessages = messages.filter((m) =>
    ['image', 'video', 'gif', 'audio', 'voice', 'file'].includes(m.type)
  );

  const filtered = mediaMessages.filter((m) => {
    if (filter === 'media') return ['image', 'video', 'gif'].includes(m.type);
    if (filter === 'audio') return ['audio', 'voice'].includes(m.type);
    if (filter === 'files') return m.type === 'file';
    return true;
  });

  const activeItem = selected || initialSelected || filtered[0] || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Медиа и файлы чата"
    >
      <div className="w-full max-w-4xl h-[82vh] flex flex-col bg-white dark:bg-[#12141E] amoled:bg-[#08080C] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold">Медиа и файлы · {chatTitle}</h2>
            <p className="text-xs text-slate-500">Вложений: {mediaMessages.length}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть просмотрщик медиа"
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-slate-200 dark:border-slate-800">
          {(
            [
              ['all', 'Все'],
              ['media', 'Фото и видео'],
              ['audio', 'Музыка и голос'],
              ['files', 'Документы и архивы'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                filter === id
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 grid md:grid-cols-12 min-h-0">
          {/* Attachment List */}
          <div className="md:col-span-5 border-r border-slate-200 dark:border-slate-800 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800/70">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                В этом разделе пока нет файлов
              </div>
            ) : (
              filtered.map((item) => (
                <button
                  key={item.messageId}
                  type="button"
                  onClick={() => {
                    setSelected(item);
                    setZoom(1);
                  }}
                  className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                    activeItem?.messageId === item.messageId ? 'bg-violet-500/10' : ''
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-violet-500">
                    {item.type === 'image' || item.type === 'gif' ? (
                      <ImageIcon className="w-5 h-5" />
                    ) : item.type === 'video' ? (
                      <Film className="w-5 h-5" />
                    ) : item.type === 'audio' || item.type === 'voice' ? (
                      <Music className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {item.fileName || (item.type === 'gif' ? 'GIF-анимация' : item.text || 'Медиафайл')}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {item.fileSize ? formatFileSize(item.fileSize) : item.type.toUpperCase()} · {item.senderName}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Preview Pane */}
          <div className="md:col-span-7 flex flex-col p-5 overflow-y-auto justify-between bg-slate-50 dark:bg-[#0B0D14]">
            {!activeItem ? (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                Выберите файл для предпросмотра
              </div>
            ) : (
              <>
                <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0">
                  {(activeItem.type === 'image' || activeItem.type === 'gif') &&
                    (activeItem.fileUrl || activeItem.gifUrl) && (
                      <div className="space-y-3 flex flex-col items-center">
                        <div className="overflow-auto max-h-[45vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-black/40">
                          <img
                            src={activeItem.fileUrl || activeItem.gifUrl}
                            alt={activeItem.fileName || 'Изображение'}
                            referrerPolicy="no-referrer"
                            style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
                            className="max-h-[42vh] object-contain transition-transform duration-150"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                            aria-label="Уменьшить"
                            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ZoomOut className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-mono tabular-nums px-2">{Math.round(zoom * 100)}%</span>
                          <button
                            type="button"
                            onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                            aria-label="Увеличить"
                            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ZoomIn className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                  {activeItem.type === 'video' && activeItem.fileUrl && (
                    <video
                      src={activeItem.fileUrl}
                      controls
                      className="w-full max-h-[44vh] rounded-xl bg-black"
                    />
                  )}

                  {(activeItem.type === 'audio' || activeItem.type === 'voice') && (
                    <div className="w-full max-w-md p-5 rounded-2xl bg-white dark:bg-[#12141E] border border-slate-200 dark:border-slate-800 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-violet-600/20 text-violet-400 flex items-center justify-center">
                          <Music className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">
                            {activeItem.fileName || 'Голосовое сообщение NOVA'}
                          </p>
                          <p className="text-xs text-slate-500">{activeItem.senderName}</p>
                        </div>
                      </div>
                      {activeItem.fileUrl ? (
                        <audio
                          src={activeItem.fileUrl}
                          controls
                          loop={repeatAudio}
                          className="w-full"
                        />
                      ) : (
                        <p className="text-xs text-slate-500">
                          Длительность: {activeItem.voiceDurationSec || 0} сек
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRepeatAudio((r) => !r)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                            repeatAudio
                              ? 'border-violet-500 text-violet-400 bg-violet-500/10'
                              : 'border-slate-300 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          <Repeat className="w-3.5 h-3.5" /> Повтор
                        </button>
                        <button
                          type="button"
                          onClick={() => setShuffleAudio((s) => !s)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                            shuffleAudio
                              ? 'border-cyan-500 text-cyan-400 bg-cyan-500/10'
                              : 'border-slate-300 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          <Shuffle className="w-3.5 h-3.5" /> Перемешивание
                        </button>
                      </div>
                    </div>
                  )}

                  {activeItem.type === 'file' && (
                    <div className="w-full max-w-md space-y-3">
                      {activeItem.fileMime === 'application/pdf' && activeItem.fileUrl ? (
                        <iframe
                          src={activeItem.fileUrl}
                          title={activeItem.fileName || 'PDF предпросмотр'}
                          className="w-full h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                        />
                      ) : (
                        <div className="p-6 rounded-2xl bg-white dark:bg-[#12141E] border border-slate-200 dark:border-slate-800 text-center space-y-2">
                          <FileText className="w-10 h-10 text-violet-500 mx-auto" />
                          <p className="font-semibold text-sm break-all">{activeItem.fileName}</p>
                          <p className="text-xs text-slate-500">
                            {activeItem.fileMime || 'Документ / Архив'} · {formatFileSize(activeItem.fileSize || 0)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* File Metadata & Actions */}
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Отправитель: </span>
                      <span className="font-medium">{activeItem.senderName}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Размер: </span>
                      <span className="font-mono tabular-nums">
                        {activeItem.fileSize ? formatFileSize(activeItem.fileSize) : '—'}
                      </span>
                    </div>
                    {activeItem.fileSha256 && (
                      <div className="col-span-2 flex items-center gap-1.5 text-[11px] font-mono text-emerald-500 truncate">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">SHA-256: {activeItem.fileSha256}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeItem.fileUrl && (
                      <a
                        href={activeItem.fileUrl}
                        download={activeItem.fileName || 'nova-file'}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" /> Скачать
                      </a>
                    )}
                    {onForwardMessage && (
                      <button
                        type="button"
                        onClick={() => {
                          onForwardMessage(activeItem);
                          onClose();
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" /> Переслать
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
