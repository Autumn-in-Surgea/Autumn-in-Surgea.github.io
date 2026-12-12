import { useState } from "react";
import {
  BookOpen, Building2, ChevronRight, Flag, LocateFixed, Route, UsersRound,
} from "lucide-react";
import { isUnitVisible, unitAt, type City, type GameState } from "../game";
import { WEAK_CONTROL } from "../game/rules/cityRates";
import { getCityControl, getDivertedIncome } from "../game/story/control";
import { roadCuts, type RoadCuts } from "../game/story/roadCuts";
import { getNation } from "../nations/registry";
import { Modal, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import type { Locate } from "./StoryHeroes";

type Control = NonNullable<ReturnType<typeof getCityControl>>;

function traffic(control: Control) {
  return control.besieged ? "被围" : control.blockaded ? "断路" : control.unconnected ? "未连通" : "畅通";
}

export function getDistricts(game: GameState, owner: number, cuts = roadCuts(game, owner)) {
  const districts = game.cities.flatMap(city => {
    if (city.owner !== owner) return [];
    const control = getCityControl(game, city, cuts);
    return control ? [{ city, control }] : [];
  });
  let isolated = 0, unsettled = 0, blockaded = 0, unconnected = 0, besieged = 0;
  let income = 0, lost = 0, seized = 0;
  for (const { control } of districts) {
    if (control.weak) isolated++;
    else if (control.band === "动摇") unsettled++;
    if (control.besieged) besieged++;
    else if (control.blockaded) blockaded++;
    else if (control.unconnected) unconnected++;
    income += control.retained;
    lost += control.lost;
    seized += control.tax;
  }
  districts.sort(({ control: a }, { control: b }) =>
    Number(b.besieged) - Number(a.besieged) || Number(b.blockaded) - Number(a.blockaded) ||
    b.tax - a.tax || b.lost - a.lost || a.value - b.value || a.delta - b.delta);
  const transport = [
    besieged && `${besieged} 城被围`, blockaded && `${blockaded} 城断路`,
    unconnected && `${unconnected} 城未连通`,
  ].filter(Boolean).join(" · ") || "全境畅通";
  const summary = [
    isolated && `${isolated} 城失联`, unsettled && `${unsettled} 城动摇`,
  ].filter(Boolean).join(" · ") || "全境稳固";
  return { districts, isolated, unsettled, blockaded, unconnected, besieged, summary, transport, income, lost, seized };
}

export function Districts({ game, owner, busy, onLocate, cuts }: {
  game: GameState;
  owner: number;
  busy: boolean;
  onLocate: Locate;
  cuts: RoadCuts;
}) {
  const { districts, summary, transport, income, lost, seized } = getDistricts(game, owner, cuts);
  const intercepted = getDivertedIncome(game, owner, cuts);
  return (
    <details className="story-districts">
      <summary>
        <ChevronRight size={17} aria-hidden="true" />
        <strong>辖区</strong><span>{summary}</span>
        <b>城税 {income}<ResourceIcon size={13} /></b>
      </summary>
      <div className="district-totals">
        <span>{transport}</span>
        {lost > 0 && <span>流失 {lost} 星</span>}
        {seized > 0 && <span>被截 {seized} 星</span>}
        {intercepted > 0 && <span>截税 +{intercepted} 星</span>}
      </div>
      <div className="district-row district-labels" aria-hidden="true">
        <span>城市</span><span>人口</span><span>税收</span><span>控制</span><span>交通</span>
      </div>
      {districts.map(({ city, control }) => (
        <button key={city.id} type="button" className="district-row" disabled={busy} data-weak={control.weak}
          aria-label={`定位${city.name}，人口 ${control.population}/${control.needed}，税收 ${control.retained} 星，控制 ${control.value}%，${traffic(control)}`}
          onClick={() => onLocate(city.y * game.options.size + city.x)}>
          <strong>{city.name}</strong>
          <span>{control.population}/{control.needed}</span>
          <span>{control.retained}</span>
          <span data-band={control.band}>{control.value}%</span>
          <span data-cut={control.besieged || control.blockaded}>{traffic(control)}</span>
          <LocateFixed size={15} aria-hidden="true" />
        </button>
      ))}
    </details>
  );
}

function CityRules({ rates }: Pick<Control, "rates">) {
  return (
    <dl className="city-rules" aria-label="城市规则">
      <div><dt>人口</dt><dd>满额升 1 级，每级税基 +{rates.taxPerLevel}</dd></div>
      <div><dt>通路</dt><dd>接通首都，两城人口各 +{rates.connectionPopulation}。临时断路不扣人口。</dd></div>
      <div><dt>税收</dt><dd>税基 × 控制度，逐城向下取整</dd></div>
      <div><dt>控制恢复</dt><dd>通路或城中心驻军每轮 +{rates.recovery}，两者兼有 +{rates.combinedRecovery}。断路或被围时暂停。</dd></div>
      <div><dt>控制上限</dt><dd>畅通 {rates.control}% · 未连通 {rates.unconnected}%<br />断路 {rates.blockaded}% · 被围 0%</dd></div>
      <div><dt>截税</dt><dd>敌军占路或占桥，切断全部首都通路时截取税基的 {rates.interception}%。</dd></div>
      <div><dt>失联</dt><dd>控制低于 {WEAK_CONTROL}% 时仅征国民步兵，不增加研究费用，不计入任务进度。</dd></div>
    </dl>
  );
}

function CityStatus({ game, control, locateRoad }: {
  game: GameState;
  control: Control;
  locateRoad?: () => void;
}) {
  const { population, needed, units, capacity, base, retained, lost, tax, value, limit, delta, band, recipient } = control;
  return (
    <article className="story-control-info" aria-label="城市状态">
      <dl className="city-ledger">
        <div>
          <dt><UsersRound aria-hidden="true" />人口</dt>
          <dd><b>{population}</b> / {needed}</dd>
          <dd>编制 {units} / {capacity}</dd>
        </div>
        <div>
          <dt><ResourceIcon size={18} />税收</dt>
          <dd><b>{retained}</b> 星</dd>
          <dd>税基 {base} 星</dd>
        </div>
        <div>
          <dt><Flag aria-hidden="true" />控制{control.garrison && " · 驻军"}</dt>
          <dd data-band={band}><b>{value}%</b> {band}</dd>
          <dd>下轮 {value + delta}%{delta > 0 && ` (+${delta})`}</dd>
        </div>
        <div>
          <dt><Route aria-hidden="true" />交通</dt>
          <dd data-cut={control.besieged || control.blockaded}><b>{traffic(control)}</b></dd>
          <dd>控制上限 {limit}%</dd>
        </div>
      </dl>
      <section className="city-receipts" aria-label="税款去向">
        <div className="receipt-legend">
          <span>实收 <b>{retained}</b></span>
          {recipient !== null && <span data-tax>截税 <b>{tax}</b></span>}
          <span data-lost>流失 <b>{lost}</b></span>
        </div>
        <div className="receipt-bar" aria-hidden="true">
          <i style={{ flex: retained }} /><i data-tax style={{ flex: tax }} /><i data-lost style={{ flex: lost }} />
        </div>
        {recipient !== null && (
          <div className="city-road-cut">
            <strong>{game.players[recipient].name}截税 {tax} 星</strong>
            <button type="button" className="story-locate-road" disabled={!locateRoad} onClick={locateRoad}>
              <LocateFixed size={17} aria-hidden="true" />定位断路点
            </button>
          </div>
        )}
      </section>
    </article>
  );
}

export function CityControlButton({ game, city, control, upkeep, onLocate }: {
  game: GameState;
  city: City;
  control: Control;
  upkeep?: number;
  onLocate?: Locate;
}) {
  const [page, setPage] = useState<"city" | "rules" | null>(null);
  const owner = game.players[city.owner!];
  const nation = getNation(owner.civilization);
  const { roadId } = control;
  function locateRoad() {
    if (!onLocate || roadId === undefined) return;
    const unit = unitAt(game, game.tiles[roadId]);
    setPage(null);
    onLocate(roadId, unit && isUnitVisible(game, unit, 0) ? unit.id : undefined);
  }
  return (
    <>
      <button className="hud-order-fee story-control" type="button" aria-haspopup="dialog"
        data-warning={control.weak} onClick={() => setPage("city")}>
        <strong>城市详情</strong>
        <span>控制 {control.value}% · {traffic(control)}</span>
        <ChevronRight size={17} aria-hidden="true" />
        {!!upkeep && <small>交付后维护费 {upkeep} 星 / 单位 / 回合</small>}
      </button>
      {page && (
        <Modal title={city.name} onClose={() => setPage(null)} menuSurface>
          <div className="city-sheet">
            <header>
              <div className="city-owner">
                {nation && <NationEmblem nation={nation} />}
                <strong>{owner.name}</strong><span>{control.level} 级</span>
              </div>
              <nav aria-label="城市详情">
                <button type="button" aria-pressed={page === "city"} onClick={() => setPage("city")}>
                  <Building2 size={17} aria-hidden="true" />城市
                </button>
                <button type="button" aria-pressed={page === "rules"} onClick={() => setPage("rules")}>
                  <BookOpen size={17} aria-hidden="true" />规则
                </button>
              </nav>
            </header>
            {page === "city"
              ? <CityStatus game={game} control={control} locateRoad={onLocate && roadId !== undefined ? locateRoad : undefined} />
              : <CityRules rates={control.rates} />}
          </div>
        </Modal>
      )}
    </>
  );
}
