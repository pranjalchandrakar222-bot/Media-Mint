import { Bell, Bookmark, Home, PlaySquare, Search } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: 'home' | 'video' | 'bookmarks' | 'alerts' | 'search';
  unreadAlerts: number;
  bookmarkCount: number;
  onSelect: (tab: 'home' | 'video' | 'bookmarks' | 'alerts' | 'search') => void;
}

export function MobileBottomNav({
  activeTab,
  unreadAlerts,
  bookmarkCount,
  onSelect,
}: MobileBottomNavProps) {
  const items: Array<{
    id: 'home' | 'video' | 'bookmarks' | 'alerts' | 'search';
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', label: 'होम', icon: Home },
    { id: 'video', label: 'वीडियो', icon: PlaySquare },
    { id: 'bookmarks', label: 'सेव करें', icon: Bookmark, badge: bookmarkCount },
    { id: 'alerts', label: 'अलर्ट', icon: Bell, badge: unreadAlerts },
    { id: 'search', label: 'खोजें', icon: Search },
  ];

  return (
    <nav
      aria-label="मोबाइल बॉटम नेविगेशन"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] no-print"
    >
      <div className="grid grid-cols-5 h-15">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-[#D90429]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#D90429] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
