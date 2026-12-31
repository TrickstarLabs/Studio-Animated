import { Download, Loader2 } from 'lucide-react';

export type StudioTab = 'escenario' | 'archivos' | 'spritesheet' | 'prueba';

interface HeaderProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  onDownloadZip: () => void;
  isExportingZip: boolean;
  enabledCount: number;
}

const NAV_ITEMS: Array<{ id: StudioTab; label: string; mobileLabel: string }> = [
  { id: 'escenario', label: 'Escenario', mobileLabel: 'Escena' },
  { id: 'archivos', label: 'Archivos', mobileLabel: 'Archivos' },
  { id: 'spritesheet', label: 'Hoja de sprites', mobileLabel: 'Sprites' },
  { id: 'prueba', label: 'Modo prueba', mobileLabel: 'Prueba' },
];

export function Header({
  activeTab,
  onTabChange,
  onDownloadZip,
  isExportingZip,
  enabledCount,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4EC] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-2 px-2.5 sm:h-16 sm:gap-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onTabChange('escenario')}
          className="font-display whitespace-nowrap shrink-0 text-sm font-bold tracking-tight text-[#171620] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2 sm:text-lg"
        >
          <span className="hidden sm:inline">Estudio Zephyra</span>
          <span className="sm:hidden">Zephyra</span>
        </button>

        <nav aria-label="Secciones del estudio" className="flex items-center gap-2.5 sm:gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative whitespace-nowrap shrink-0 py-1.5 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2 sm:text-sm ${
                  isActive
                    ? 'text-[#6D28D9]'
                    : 'text-[#5A586B] hover:text-[#171620]'
                }`}
              >
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.mobileLabel}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#6D28D9] sm:-bottom-[17px]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isExportingZip || enabledCount === 0}
          className="inline-flex whitespace-nowrap shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#5B21B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
        >
          {isExportingZip ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin sm:h-4 sm:w-4" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Descargar ZIP</span>
          <span className="sm:hidden">ZIP</span>
        </button>
      </div>
    </header>
  );
}
