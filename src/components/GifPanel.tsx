import React, { useEffect, useState } from 'react';
import { Search, Star, Clock, X, Pause, Play } from 'lucide-react';

export interface GifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  category?: string;
}

const GIF_CATEGORIES = [
  'Популярные',
  'Смешные',
  'Котики',
  'Реакции',
  'Игры',
  'Приветствия',
  'Эмоции',
  'Праздники',
  'Мемы',
];

interface GifPanelProps {
  onSelectGif: (gif: GifItem) => void;
  onClose: () => void;
}

export const GifPanel: React.FC<GifPanelProps> = ({ onSelectGif, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Популярные');
  const [items, setItems] = useState<GifItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [autoplay, setAutoplay] = useState(true);
  const [favorites, setFavorites] = useState<GifItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('nova_fav_gifs') || '[]') as GifItem[];
    } catch {
      return [];
    }
  });
  const [recents, setRecents] = useState<GifItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('nova_recent_gifs') || '[]') as GifItem[];
    } catch {
      return [];
    }
  });
  const [subTab, setSubTab] = useState<'browse' | 'recent' | 'fav'>('browse');

  const loadGifs = async (searchTerm: string) => {
    setLoading(true);
    try {
      const endpoint =
        searchTerm && searchTerm !== 'Популярные'
          ? `/api/giphy/search?q=${encodeURIComponent(searchTerm)}&limit=16`
          : '/api/giphy/trending?limit=16';
      const res = await fetch(endpoint);
      const data = (await res.json()) as { configured: boolean; items: GifItem[] };
      setConfigured(Boolean(data.configured));
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGifs(activeCategory);
  }, [activeCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubTab('browse');
    void loadGifs(query.trim() || activeCategory);
  };

  const handlePick = (gif: GifItem) => {
    const nextRecents = [gif, ...recents.filter((r) => r.id !== gif.id)].slice(0, 12);
    setRecents(nextRecents);
    try {
      localStorage.setItem('nova_recent_gifs', JSON.stringify(nextRecents));
    } catch {
      // ignore
    }
    onSelectGif(gif);
  };

  const toggleFavorite = (e: React.MouseEvent, gif: GifItem) => {
    e.stopPropagation();
    const exists = favorites.some((f) => f.id === gif.id);
    const next = exists ? favorites.filter((f) => f.id !== gif.id) : [gif, ...favorites].slice(0, 20);
    setFavorites(next);
    try {
      localStorage.setItem('nova_fav_gifs', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const displayedItems =
    subTab === 'recent' ? recents : subTab === 'fav' ? favorites : items;

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10121C] amoled:bg-[#08080C] p-3 space-y-2.5 animate-nova-enter">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('browse')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
              subTab === 'browse' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            GIPHY
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recent')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
              subTab === 'recent' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3 h-3" /> Недавние
          </button>
          <button
            type="button"
            onClick={() => setSubTab('fav')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
              subTab === 'fav' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Star className="w-3 h-3" /> Избранные
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoplay((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {autoplay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {autoplay ? 'Пауза' : 'Авто'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель GIF"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {subTab === 'browse' && (
        <>
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск GIF по ключевым словам..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium cursor-pointer"
            >
              Найти
            </button>
          </form>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {GIF_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveCategory(cat);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeCategory === cat
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </>
      )}

      {!configured && subTab === 'browse' && (
        <p className="text-[11px] text-slate-500">
          Серверный прокси GIPHY готов (добавьте GIPHY_API_KEY в Secrets для внешнего каталога; показана локальная коллекция NOVA).
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
        {loading ? (
          <div className="col-span-full py-8 text-center text-xs text-slate-500">Загрузка GIF...</div>
        ) : displayedItems.length === 0 ? (
          <div className="col-span-full py-8 text-center text-xs text-slate-500">Ничего не найдено</div>
        ) : (
          displayedItems.map((gif) => {
            const isFav = favorites.some((f) => f.id === gif.id);
            return (
              <div
                key={gif.id}
                onClick={() => handlePick(gif)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handlePick(gif);
                }}
                className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 cursor-pointer aspect-[16/10]"
              >
                <img
                  src={autoplay ? gif.url : gif.previewUrl}
                  alt={gif.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150"
                />
                <button
                  type="button"
                  onClick={(e) => toggleFavorite(e, gif)}
                  aria-label="Добавить в избранные GIF"
                  className={`absolute top-1.5 right-1.5 p-1 rounded-md bg-black/60 text-white cursor-pointer ${
                    isFav ? 'text-amber-400' : 'opacity-70 group-hover:opacity-100'
                  }`}
                >
                  <Star className="w-3 h-3 fill-current" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
