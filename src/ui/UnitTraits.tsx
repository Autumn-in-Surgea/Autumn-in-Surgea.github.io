import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { HeroId, UnitSkill } from "../game/types";
import { HEROES } from "../game/story/heroes";
import { useWindowMotion } from "./interfaceMotion";

const traits: Record<UnitSkill, readonly [label: string, description: string, effect?: string]> = {
  dash: ["突进", "移动后仍可攻击。"],
  escape: ["撤离", "攻击后可再移动一次。"],
  fortify: ["驻防", "驻守己方城中心时提高防御。", "防御 ×1.5 · 有城墙时 ×4"],
  persist: ["连击", "击杀敌军后可继续攻击。"],
  stiff: ["被动防守", "受击时只承受伤害。"],
  static: ["固定兵阶", "始终保留初始兵阶。"],
  heal: ["治疗", "消耗完整行动，治疗所有相邻己方单位。", "每支最多恢复 4 点生命"],
  convert: ["劝降", "消耗完整行动，招降一支相邻的可见敌军。故事人物免疫。"],
  hide: ["隐蔽", "移动后隐身，直至被敌军发现。"],
  infiltrate: ["渗透", "消耗自身，夺取相邻敌城的收入。游击队从城心向外在空地集结，水上乘海盗船，空位不足时减员。", "城级 1 / 3 / 5 · 最多 2 / 3 / 4 支"],
  scout: ["侦察", "探索周围地形。", "探索半径 2 格"],
  creep: ["潜行", "可穿过敌军，无视地形减速。"],
  surprise: ["奇袭", "主动攻击时免受反击。"],
  independent: ["独立", "采用独立编制。", "人口占用 0"],
  water: ["水上", "可在浅水航行。进入深海需研究「航海」。"],
  navalOnly: ["远洋舰艇", "仅在水面航行，可通过桥下水道。"],
  carry: ["载运", "保留乘员的生命和兵阶。"],
  splash: ["溅射", "攻击波及目标相邻的敌军。", "各自承受一半伤害"],
  stomp: ["践踏", "移动结束时伤害相邻敌军。", "各自承受一半伤害"],
};

function UnitTraitDialog({ id, skill, heroId, anchor, dismiss }: {
  id: string;
  skill: UnitSkill;
  heroId?: HeroId;
  anchor: HTMLButtonElement;
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [label, description, effect] = traits[skill];
  const specialHeal = skill === "heal" && heroId === "eugene";
  useWindowMotion(ref, "trait");

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    const viewport = window.visualViewport;
    const place = () => {
      const margin = 10;
      const leftEdge = viewport?.offsetLeft ?? 0;
      const topEdge = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      dialog.style.maxWidth = `${width - 2 * margin}px`;
      dialog.style.maxHeight = `${height - 2 * margin}px`;
      const origin = anchor.getBoundingClientRect();
      // The entrance scale is visual and must not influence placement.
      const card = { width: dialog.offsetWidth, height: dialog.offsetHeight };
      const left = Math.max(leftEdge + margin,
        Math.min(origin.left + (origin.width - card.width) / 2, leftEdge + width - card.width - margin));
      const above = origin.top - card.height - 8;
      const top = above >= topEdge + margin ? above
        : Math.max(topEdge + margin, Math.min(origin.bottom + 8, topEdge + height - card.height - margin));
      dialog.style.left = `${left}px`;
      dialog.style.top = `${top}px`;
    };
    place();
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      if (dialog.open) dialog.close();
      if (anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);

  return createPortal(
    <dialog ref={ref} id={id} className="unit-trait-dialog" data-window-motion="" role="dialog" aria-modal="true"
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
    >
      <div className="unit-trait-card">
        <header>
          <h2 id={`${id}-title`}>{label}</h2>
          <button type="button" aria-label="关闭特性介绍" autoFocus onClick={dismiss}>
            <X size={17} aria-hidden="true" />
          </button>
        </header>
        <p id={`${id}-description`}>
          {specialHeal ? HEROES.eugene.description : description}
          {!specialHeal && effect && <strong>{effect}</strong>}
        </p>
      </div>
    </dialog>,
    anchor.closest(".app") ?? document.body,
  );
}

export function UnitTraits({ skills, heroId }: { skills: readonly UnitSkill[]; heroId?: HeroId }) {
  const [active, setActive] = useState<{ skill: UnitSkill; anchor: HTMLButtonElement } | null>(null);
  const id = useId();
  if (!skills.length) return "无";
  return (
    <span className="unit-traits">
      {skills.map(skill => (
        <button key={skill} type="button" className="unit-trait"
          aria-haspopup="dialog" aria-expanded={active?.skill === skill}
          aria-controls={active?.skill === skill ? id : undefined}
          onClick={event => setActive({ skill, anchor: event.currentTarget })}
        >
          {traits[skill][0]}
        </button>
      ))}
      {active && <UnitTraitDialog id={id} heroId={heroId} {...active} dismiss={() => setActive(null)} />}
    </span>
  );
}
