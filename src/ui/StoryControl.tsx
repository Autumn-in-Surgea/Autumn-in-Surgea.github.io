import { useState } from "react";
import { ChevronRight, LocateFixed, MapPinned } from "lucide-react";
import { getCityBaseIncome, getCityIncome, type City, type GameState } from "../game";
import { getCityControl, getDivertedIncome, retainedTax } from "../game/story/control";
import { Modal } from "./Common";
import type { Locate } from "./StoryHeroes";

type Control = NonNullable<ReturnType<typeof getCityControl>>;
const signed = (n: number) => n < 0 ? `−${-n}` : `+${n}`;

function pressureNote(game: GameState, control: Control) {
  if (control.recipient !== null && control.tax > 0)
    return `${game.players[control.recipient].name}截税 ${control.tax} 星`;
  return control.pressure !== null ? `${game.players[control.pressure].name}施压` : null;
}

export function getDistricts(game: GameState, owner: number) {
  const districts = game.cities.flatMap(city => {
    if (city.owner !== owner) return [];
    const control = getCityControl(game, city);
    if (!control) return [];
    const income = getCityIncome(game, city.id);
    return [{ city, control, income, loss: getCityBaseIncome(game, city.id) - income }];
  });
  const isolated = districts.filter(({ control }) => control.value < 30).length;
  const unsettled = districts.filter(({ control }) => control.value >= 30 && control.value < 60).length;
  const income = districts.reduce((n, d) => n + d.income, 0);
  const loss = districts.reduce((n, d) => n + d.loss, 0);
  const seized = districts.reduce((n, d) => n + d.control.tax, 0);
  // Current and threatened tax losses come before less urgent improvements.
  districts.sort((a, b) => b.control.tax - a.control.tax ||
    Number(b.control.pressure !== null) - Number(a.control.pressure !== null) || b.loss - a.loss ||
    a.control.value - b.control.value || a.control.delta - b.control.delta);
  return { districts, isolated, unsettled, income, loss, seized };
}

export function Districts({ game, owner, busy, onLocate }: {
  game: GameState;
  owner: number;
  busy: boolean;
  onLocate: Locate;
}) {
  const { districts, isolated, unsettled, income, loss, seized } = getDistricts(game, owner);
  const intercepted = getDivertedIncome(game, owner);
  return (
    <details className="story-districts">
      <summary>辖区控制度 · {isolated + unsettled === 0 ? "全境稳固" :
        [isolated && `${isolated} 城失联`, unsettled && `${unsettled} 城动摇`].filter(Boolean).join(" · ")}
        {seized > 0 && ` · 被截税 ${seized} 星`}
        {intercepted > 0 && ` · 截税 +${intercepted} 星`}
      </summary>
      <p>每回合实收 {income} 星。{loss > 0 && `全境稳固可多收 ${loss} 星。`}点选城市后，点击控制度查看成因和对策。</p>
      <div>{districts.map(({ city, control, income, loss }) => {
        const pressure = pressureNote(game, control);
        return (
          <button key={city.id} type="button" disabled={busy} data-weak={control.value < 30}
            onClick={() => onLocate(city.y * game.options.size + city.x)}>
            <strong>{city.name} · {city.level} 级</strong>
            <span data-warning={control.value < 60}>{control.label}{!!control.delta && ` (${signed(control.delta)})`}</span>
            <span>{income} 星</span>
            <LocateFixed size={16} aria-hidden="true" />
            {(pressure || loss > 0) && <small>{[pressure, loss > 0 && `稳固后 +${loss} 星`].filter(Boolean).join(" · ")}</small>}
          </button>
        );
      })}</div>
    </details>
  );
}

export function CityControlButton({ game, city, control, upkeep }: {
  game: GameState;
  city: City;
  control: Control;
  upkeep?: number;
}) {
  const [open, setOpen] = useState(false);
  const { value, label, delta, reason, advice } = control;
  const income = getCityIncome(game, city.id);
  const base = getCityBaseIncome(game, city.id);
  const pressure = pressureNote(game, control);
  const owner = game.players[city.owner!].name;
  const next = value + delta;
  const forecast = retainedTax(base, next);
  const diversion = control.pressure !== null && forecast < base ? game.players[control.pressure] : null;
  const forecastDiffers = forecast !== income || (diversion && base - forecast !== control.tax);
  return (
    <>
      <button className="hud-order-fee story-control" type="button" aria-haspopup="dialog"
        data-warning={value < 60} onClick={() => setOpen(true)}>
        <strong>控制度 · {label}{!!delta && ` (${signed(delta)})`}</strong>
        <span>{pressure ?? (value < 30 ? "仅征国民步兵" : value < 60 ? "税收减半" : "查看详情")}</span>
        <ChevronRight size={17} aria-hidden="true" />
        {!!upkeep && <small>交付后每个单位维护费 {upkeep} 星 / 回合</small>}
      </button>
      {open && (
        <Modal title={`${city.name} · 控制度`} onClose={() => setOpen(false)} menuSurface>
          <article className="story-content story-control-info">
            <span className="story-kicker">{owner} · {city.level} 级城 · 第 {game.round} 回合</span>
            <h3>{label}</h3>
            <div className="story-gauge" aria-hidden="true"><i style={{ left: `${value}%` }} /></div>
            <strong>下回合预计 {next}{!!delta && `（${signed(delta)}）`}</strong>
            <p>{reason}</p>
            <section className="story-objective">
              <header><MapPinned size={18} aria-hidden="true" /><strong>治城方略</strong></header>
              <p>{advice}</p>
            </section>
            <h4>每回合税收</h4>
            <p>{owner}实收 {income} 星{control.tax > 0 && <strong className="story-warning">，{pressure}</strong>}。</p>
            {forecastDiffers && <p>预计下回合{owner}实收 {forecast} 星
              {diversion && <strong className="story-warning">，{diversion.name}截走 {base - forecast} 星</strong>}。
            </p>}
            {base > income && <strong className="story-status">恢复稳固后可多收 {base - income} 星。</strong>}
            <h4>控制度规则</h4>
            <dl>
              <div><dt>0–29 · 失联</dt><dd>城主收不到税，只能征召国民步兵。城市不增加研究费用，城级和设施暂不计入任务进度。</dd></div>
              <div><dt>30–59 · 动摇</dt><dd>税收减半，向下取整。恢复常规征兵，计入研究费用。</dd></div>
              <div><dt>60–100 · 稳固</dt><dd>按正常税额征收。</dd></div>
            </dl>
            <p>城中心被围时停税。控制度低于 60 时，若敌军留驻至回合结束，且只有一国在辖区内占优，该国就能截走城主少收的税款。撤军、议和或派兵抵消其优势都能中止截税。</p>
          </article>
        </Modal>
      )}
    </>
  );
}
