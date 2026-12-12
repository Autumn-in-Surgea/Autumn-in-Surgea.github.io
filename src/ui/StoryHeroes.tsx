import { useLayoutEffect, useRef, useState } from "react";
import { LocateFixed, Maximize2, Minus, Plus, X } from "lucide-react";
import { isUnitVisible, UNITS } from "../game";
import type { GameState, HeroId } from "../game/types";
import { getHeroStatus, HEROES, HERO_IDS } from "../game/story/heroes";
import { getNation } from "../nations/registry";

export function HeroFace({ id }: { id: HeroId }) {
  return <img className="story-face" src={`./portraits/${id}-face.webp`} alt="" draggable={false} />;
}

export type Locate = (tileId: number, unitId?: string) => void;

interface HeroArt {
  name: string;
  src: string;
  label: "设定图" | "立绘";
}

function SheetViewer({ name, src, label, close }: HeroArt & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const standing = label === "立绘";
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  // The game locks browser zoom. Keep the inspected part in view on each step.
  function magnify(next: number) {
    const pane = viewer.current!;
    const x = (pane.scrollLeft + pane.clientWidth / 2) / pane.scrollWidth;
    const y = (pane.scrollTop + pane.clientHeight / 2) / pane.scrollHeight;
    setZoom(next);
    requestAnimationFrame(() => {
      pane.scrollLeft = pane.scrollWidth * x - pane.clientWidth / 2;
      pane.scrollTop = pane.scrollHeight * y - pane.clientHeight / 2;
    });
  }

  return (
    <dialog ref={dialog} className="story-viewer" aria-label={`${name}${label}`} data-window-motion=""
      onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); close(); }}>
      <header>
        <strong>{name}{standing && " · 立绘"}</strong>
        <button type="button" aria-label="缩小" disabled={zoom <= 1} onClick={() => magnify(zoom - 1)}><Minus /></button>
        <output>{zoom}×</output>
        <button type="button" aria-label="放大" disabled={zoom >= 5} onClick={() => magnify(zoom + 1)}><Plus /></button>
        <button type="button" aria-label={`关闭${label}`} autoFocus onClick={close}><X /></button>
      </header>
      <div ref={viewer} tabIndex={0} className="story-sheet-scroll" data-standing={standing || undefined}
        onPointerDown={event => {
          if (event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const pane = event.currentTarget;
          if (!pane.hasPointerCapture(event.pointerId) || event.pointerType !== "mouse") return;
          pane.scrollBy(-event.movementX, -event.movementY);
        }}
      >
        <img src={src} alt={`${name}角色${label}`} draggable={false} style={{
          width: `${100 * zoom}%`,
          maxHeight: `${100 * zoom}%`,
          // Keep the 2:3 portrait inside its scroll area without pannable side margins.
          maxWidth: standing ? `calc(${100 * zoom}cqh * 2 / 3)` : undefined,
        }} />
      </div>
    </dialog>
  );
}

function HeroArtwork({ id }: { id: HeroId }) {
  const [viewing, setViewing] = useState(false);
  const [standing, setStanding] = useState(false);
  const name = HEROES[id].name;
  const label = standing ? "立绘" : "设定图";
  const src = standing ? "./portraits/yuqian-standing.webp" : `./portraits/${id}.webp`;
  const preview = (
    <button type="button" className="story-sheet" aria-haspopup="dialog" data-standing={standing || undefined}
      aria-label={`查看${name}${label}`} onClick={() => setViewing(true)}>
      <img src={src} alt={`${name}角色${label}`} draggable={false} />
      <span><Maximize2 size={16} aria-hidden="true" />查看{label}</span>
    </button>
  );
  return <>
    {id === "yuqian" ? (
      <div className="story-artwork">
        <div className="story-art-switch" role="group" aria-label="切换人物图">
          <button type="button" aria-pressed={!standing} onClick={() => setStanding(false)}>设定图</button>
          <button type="button" aria-pressed={standing} onClick={() => setStanding(true)}>立绘</button>
        </div>
        {preview}
      </div>
    ) : preview}
    {viewing && <SheetViewer name={name} src={src} label={label} close={() => setViewing(false)} />}
  </>;
}

export function StoryHeroes({ game, id, onChange, onLocate, busy }: {
  game: GameState;
  id: HeroId;
  onChange: (next: HeroId) => void;
  onLocate: Locate;
  busy: boolean;
}) {
  const hero = HEROES[id];
  const unit = game.units.find(item => item.heroId === id);
  const visible = unit && isUnitVisible(game, unit, 0);
  const nation = getNation(hero.nation);
  const own = game.players[0].civilization;
  const roster = [...HERO_IDS].sort((a, b) => Number(HEROES[b].nation === own) - Number(HEROES[a].nation === own));
  return (
    <section aria-label="人物册">
      <div className="story-roster" role="group" aria-label="选择人物">
        {roster.map(key => {
          const name = HEROES[key].name;
          return (
            <button type="button" key={key} aria-pressed={id === key} aria-label={name} title={name}
              data-absent={!game.units.some(item => item.heroId === key)} onClick={() => onChange(key)}>
              <HeroFace id={key} /><span>{name.split("·")[0]}</span>
            </button>
          );
        })}
      </div>
      <div className="story-profile" key={id}>
        <div className="story-profile-bio">
          <header>
            <div><span className="story-kicker">{nation?.name}</span><h3>{hero.name}</h3></div>
            {visible && (
              <button className="primary" type="button" disabled={busy}
                onClick={() => onLocate(unit.y * game.options.size + unit.x, unit.id)}>
                <LocateFixed size={18} aria-hidden="true" />定位兵人
              </button>
            )}
          </header>
          <p>{hero.role}</p>
          <dl className="story-facts">
            <div><dt>状态</dt><dd>{visible ? `${UNITS[unit.type].name} · 生命 ${unit.hp} / ${unit.maxHp}` : unit ? "暂不可见" : "已离场"}</dd></div>
            <div><dt>编制</dt><dd>独立 · 免维护 · 不受劝降</dd></div>
          </dl>
          <h4>{hero.skill}</h4>
          <p>{hero.description}</p>
          {visible && <strong className="story-status">当前 · {getHeroStatus(game, unit)}</strong>}
        </div>
        <HeroArtwork id={id} />
      </div>
    </section>
  );
}
