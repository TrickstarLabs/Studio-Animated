import { SPRITE_COLLECTIONS, type SpriteId } from '../data/frames';

interface SpriteSwitcherProps {
  activeSpriteId: SpriteId;
  onSelectSprite: (id: SpriteId) => void;
}

export function SpriteSwitcher({ activeSpriteId, onSelectSprite }: SpriteSwitcherProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label="Seleccionar sprite de Zephyra"
        className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#E4E4EC] bg-white p-1"
      >
        {SPRITE_COLLECTIONS.map((sprite) => {
          const isActive = sprite.id === activeSpriteId;
          const countLabel = sprite.isDirectional
            ? `${sprite.frames.length} × 2`
            : `${sprite.frames.length}`;
          return (
            <button
              key={sprite.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectSprite(sprite.id)}
              className={`inline-flex whitespace-nowrap shrink-0 items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                isActive
                  ? 'bg-[#6D28D9] text-white'
                  : 'text-[#4A485C] hover:bg-[#F3F3F8] hover:text-[#171620]'
              }`}
            >
              <span>{sprite.shortName}</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  isActive ? 'text-white/80' : 'text-[#6B687D]'
                }`}
              >
                {countLabel}
              </span>
            </button>
          );
        })}
      </div>

      <p className="hidden text-xs text-[#6B687D] lg:block">
        {SPRITE_COLLECTIONS.find((s) => s.id === activeSpriteId)?.description}
      </p>
    </div>
  );
}
