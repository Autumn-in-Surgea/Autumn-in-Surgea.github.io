import type { CSSProperties, KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getUnitUpkeep, nationalStart, TECHNOLOGIES, UNITS } from "../game";
import type { GameOptions } from "../game/types";
import type { NationPack } from "../nations/registry";
import { AnimatedNumber, useNumberMotion } from "./AnimatedNumber";
import { Cap, Citadel, FieldBook } from "./BoardInsignia";
import { ResourceIcon } from "./Common";
import capitals from "../assets/opening-capitals.webp";

// Roving focus keeps long rows of choices a single Tab stop.
export function chooseAdjacent(event: KeyboardEvent<HTMLElement>) {
  const directions: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
  const direction = directions[event.key];
  if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  const index = items.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  const next = direction === Infinity ? items.length - 1 :
    direction === -Infinity ? 0 : index + direction;
  if (!items[next]) return;
  event.preventDefault();
  items[next].focus();
  items[next].click();
}

type Setting = number | string;
type RowProps<T extends Setting> = {
  label: string;
  value: T;
  values: readonly T[];
  render: (item: T) => string;
  select: (item: T) => void;
  description?: string;
};

export function ChoiceRow<T extends Setting>({label, value, values, render, select, description}: RowProps<T>) {
  return (
    <div role="group" data-step-row="" className="opening-choice" aria-label={label} aria-describedby={description} onKeyDown={chooseAdjacent}>
      <span aria-hidden="true">{label}</span>
      <div>
        {values.map(item =>
          <button key={item} type="button" tabIndex={value === item ? 0 : -1} aria-pressed={value === item}
            onClick={() => { if (item !== value) select(item); }}>{render(item)}</button>)}
      </div>
    </div>
  );
}

// Step one place with an arrow, or open the platform picker by pressing the value.
export function StepRow<T extends Setting>({label, value, values, render, select}: RowProps<T>) {
  const index = values.indexOf(value);
  const ref = useNumberMotion<HTMLSelectElement>(index);
  const advance = (by: number) => select(values[(index + by + values.length) % values.length]);
  return (
    <div className="opening-step">
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => advance(-1)} aria-label={`上一个${label}`}><ChevronLeft size={19} /></button>
        <select ref={ref} aria-label={label} value={value} onChange={event => select(values[event.target.selectedIndex])}>
          {values.map(item => <option key={item} value={item}>{render(item)}</option>)}
        </select>
        <button type="button" onClick={() => advance(1)} aria-label={`下一个${label}`}><ChevronRight size={19} /></button>
      </div>
    </div>
  );
}

// The five cutouts use the board meshes and national terrain.
const frames = { imperia: 0, determia: 1, nosta: 2, ida: 3, rina: 4 };
const tideTraits = {
  imperia: "颁历 · 三轮一期，顺势增收",
  determia: "隔潮 · 可免本轮增减益",
  nosta: "留时 · 沿用上轮潮相",
  ida: "放大 · 激情增收，麻木减收",
  rina: "听潮 · 预报两轮后的潮相",
};

export function OpeningNation({ nation, options }: { nation: NationPack; options: GameOptions }) {
  const { unit, stars, cityLevel, technologies } = nationalStart(nation, options).opening;
  const reserve = getUnitUpkeep({ options }, { type: unit });
  const fair = options.scenario === "fair";
  return (
    <section className="nation-intro" aria-label="开局配置" style={{ "--civ": nation.color } as CSSProperties}>
      <div className="opening-scene">
        <div className="opening-diorama" aria-hidden="true" key={nation.id} style={{
          backgroundImage: `url("${capitals}")`, backgroundPosition: `${25 * frames[nation.id]}% 50%`,
        }} />
        <div className="opening-title">
          <span lang="en">{nation.english}</span>
          <h3>{nation.name}</h3>
          <p>{fair ? tideTraits[nation.id] : nation.notices.firstContact.message}</p>
        </div>
      </div>
      <dl className="nation-opening">
        <div>
          <dt><FieldBook size={21} />科技</dt>
          <dd>{technologies.map(id => TECHNOLOGIES.find(tech => tech.id === id)?.name ?? id).join("、") || "无"}</dd>
        </div>
        <div><dt><Cap size={21} />单位</dt><dd>{UNITS[unit].name}</dd></div>
        <div><dt><Citadel size={21} />首都</dt><dd>{nation.capital} · <AnimatedNumber value={cityLevel} /> 级</dd></div>
        <div><dt><ResourceIcon size={17} />国库</dt><dd>
          {fair && !reserve && "可用 "}<AnimatedNumber value={stars} /> 星
          {reserve > 0 && <span className="opening-spendable">可用 {Math.max(0, stars - reserve)}</span>}
        </dd></div>
      </dl>
    </section>
  );
}
