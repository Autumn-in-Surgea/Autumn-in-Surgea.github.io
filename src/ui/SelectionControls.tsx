import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  ArrowLeftRight, Award, BriefcaseMedical, ChartNoAxesColumnIncreasing, Eye, Hammer, RotateCcw, RouteOff, Trash2, UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  BUILDINGS, LOGGING_YIELDS, NAVAL_UPGRADES, UNITS, VETERAN_KILLS_REQUIRED,
  canPlaceBuilding, canRemoveRoad, canCancelNavalUpgrade, canCancelTraining, canEditNavalUpgrade, canEditTraining,
  loggingHorizon, getMovement, getTerrainDefense, getBuildingCost, getRecoveryAmount,
  getNavalUpgradeOrderCost, getNavalUpgradeRefund, getTrainingOrderCost, getTrainingRefund,
  getTrainingRounds, getUnitTrainingRounds, getUnitUpkeep, getUnitSightTiles, guerrillaLimit,
  getUpgradeRewards, getVisibleResource, hasTech, isTerritoryResourceHarvestable, isUnitVisible,
  previewCombat, validateAction,
} from "../game";
import type { Action, City, GameState, HeroId, Resource, Reward, Terrain, Tile, Unit, UnitType } from "../game";
import { getHeroSkill, getHeroStatus, getHeroUnitName as unitName, HEROES } from "../game/story/heroes";
import { roadOccupier } from "../game/rules/roadAccess";
import { getIndustryLevel, isProcessor, processorDevelopment } from "../game/rules/cityEconomy";
import { facilityTier } from "../scene/buildingVisualTier";
import { boardColorForOwner } from "../scene/factionModels";
import { getNation } from "../nations/registry";
import { AnimatedNumber, AnimatedNumbersInText } from "./AnimatedNumber";
import { Cost, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import { BurningField, Citadel, ClaimFlag } from "./BoardInsignia";
import { TechSeal } from "./TechSeal";
import { UnitPortrait } from "./UnitPortrait";
import { OrderArt } from "./OrderArt";
import { OrderPreview, OrderRail, useOrderPreview } from "./OrderRail";
import { UnitTraits } from "./UnitTraits";
import { HeroFace, type Locate } from "./StoryHeroes";
import { CitySlots, getCityDisplay, RoadLocator } from "./StoryCities";
import "./selection-details.css";

export function HudAction({
  icon: Icon = Hammer, label, onClick, badge, title, disabled, pressed, variant, className, ariaLabel, secondaryText, upkeep, art, shortcut, preview,
}: {
  icon?: LucideIcon | ComponentType<{ size: number }>;
  label: string;
  onClick: () => void;
  badge?: ReactNode;
  title?: string;
  disabled?: boolean;
  pressed?: boolean;
  variant?: "accent";
  className?: string;
  ariaLabel?: string;
  secondaryText?: string;
  upkeep?: number;
  art?: ReactNode;
  shortcut?: string;
  preview?: { note?: string; reason: string | null; piece?: UnitType; fee?: string; carriedHealth?: string };
}) {
  const { anchor, handlers, setAnchor } = useOrderPreview(!!(preview?.note || preview?.reason || preview?.piece));
  const def = preview?.piece && UNITS[preview.piece];
  const stats = def && preview && [
    ["生命", preview.carriedHealth ?? def.hp], ["攻击", def.attack],
    ["防御", def.defense], ["移动", def.movement], ["射程", def.range],
  ];
  const thumbnail = art ?? <Icon size={21} aria-hidden="true" />;
  return (
    <>
      <button
        {...handlers}
        type="button"
        className={className ? `hud-action ${className}` : "hud-action"}
        data-variant={variant}
        title={title}
        aria-keyshortcuts={shortcut}
        data-order={preview ? (def ? "unit" : "action") : undefined}
        aria-description={preview && ([preview.reason, preview.note, stats?.map(row => row.join(" ")).join("，")].filter(Boolean).join(" ") || undefined)}
        disabled={disabled}
        aria-pressed={pressed}
        aria-label={ariaLabel ?? label}
        onClick={onClick}
      >
        {badge === undefined ? thumbnail : (
          <span className="hud-action-icon-row">
            {thumbnail}
            <span className="hud-action-badge">{badge}</span>
          </span>
        )}
        <span className="hud-action-label">{label}</span>
        {secondaryText && <span className="hud-action-secondary"><AnimatedNumbersInText text={secondaryText} /></span>}
        {upkeep !== undefined && <span className="hud-action-upkeep">维护 <AnimatedNumber value={upkeep} /> 星/回合</span>}
      </button>
      {anchor && preview && <OrderPreview button={anchor} close={() => setAnchor(null)}>
        <header>{thumbnail}<strong>{label}</strong>{badge}<small>{secondaryText}</small></header>
        {preview.reason && <p className="hud-order-unavailable">{preview.reason}</p>}
        {stats && <dl>{stats.map(([name, value]) =>
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
        {preview.note && <p>{preview.note}</p>}
        {preview.fee && <p>{preview.fee}</p>}
      </OrderPreview>}
    </>
  );
}

const terrainNames: Record<Terrain, string> = {
  plain: "田野",
  forest: "森林",
  mountain: "山脉",
  shallow: "浅水",
  deep: "海洋",
};
const resourceNames: Record<Resource, string> = {
  fruit: "水果",
  animal: "动物",
  crop: "作物",
  ore: "金属",
  fish: "鱼",
  starfish: "海星",
};
const rewards: Record<Reward, { title: string; note: string; art?: ReactNode }> = {
  income: { title: "工坊", note: "税收 +1", art: <TechSeal id="smithery" /> },
  explore: { title: "探索者", note: "探索 15 步", art: <TechSeal id="navigation" /> },
  resources: { title: "资源", note: "立即 +5 星", art: <TechSeal id="organization" /> },
  defense: { title: "城墙", note: "城市防御提升", art: <TechSeal id="strategy" /> },
  population: { title: "城市发展度", note: "+3", art: <TechSeal id="construction" /> },
  territory: { title: "边界扩张", note: "领土扩大 1 格", art: <ClaimFlag /> },
  park: { title: "公园", note: "+250 分", art: <TechSeal id="spiritualism" /> },
  giant: { title: UNITS.giant.name, note: "立即部署" },
};

interface Command {
  action: Action;
  label: string;
  icon?: LucideIcon;
  art?: ReactNode;
  cost?: number;
  note?: string;
  variant?: "accent";
  secondaryText?: string;
  industryLevel?: number;
  upkeep?: number;
}

function loggingSchedule(game: GameState, paid = 0) {
  return LOGGING_YIELDS.slice(paid, paid + loggingHorizon(game, 0));
}

function loggingSummary(game: GameState) {
  const schedule = loggingSchedule(game);
  if (!schedule.length) return "本局无收益";
  if (schedule.length < LOGGING_YIELDS.length) return `仅收 ${schedule.join("/")} 星`;
  return `${schedule.join("/")} 星`;
}

function tileDevelopment(game: GameState, tile: Tile) {
  const candidates: Command[] = [];
  const player = game.players[0];
  if (hasTech(player, "roads") && (tile.owner === null || tile.owner === 0) &&
    !tile.road && !tile.cityId && ["forest", "plain"].includes(tile.terrain)) {
    candidates.push({ action: { type: "ROAD", tileId: tile.id }, label: "道路", art: <TechSeal id="roads" />, cost: 3 });
  }
  if (tile.owner !== 0 && tile.resource !== "starfish") return candidates;
  const resource = getVisibleResource(game, tile, 0);
  const harvestAvailable = resource === "starfish"
    ? !tile.building && hasTech(player, "navigation")
    : isTerritoryResourceHarvestable(game, tile, 0);
  if (resource && harvestAvailable) {
    candidates.push({
      action: { type: "HARVEST", tileId: tile.id },
      label: `采集${resourceNames[resource]}`,
      cost: resource === "starfish" ? undefined : 2,
      secondaryText: resource === "starfish" ? "+8 星" : "发展度 +1",
    });
  }
  if (tile.owner === 0 && !tile.building && !tile.cityId && !tile.ruin) {
    for (const building of Object.values(BUILDINGS)) {
      // Hide impossible placements, but keep a legal site's price visible while saving up.
      if (!canPlaceBuilding(game, tile, building.id, player)) continue;
      const action = { type: "BUILD", tileId: tile.id, building: building.id } as const;
      const logging = building.id === "lumberHut";
      const industryLevel = getIndustryLevel(game, tile, building.id);
      candidates.push({
        action, label: building.name, cost: getBuildingCost(game, 0, building.id),
        industryLevel,
        note: logging && resource === "animal" ? building.description + "。建造会移除动物，可先采集。" : building.description,
        secondaryText: logging ? loggingSummary(game) : undefined,
      });
    }
  }
  return candidates;
}

function tileManagement(game: GameState, tile: Tile) {
  const player = game.players[0];
  const tileId = tile.id;
  const candidates: Command[] = [];
  if (canRemoveRoad(game, tile, player)) {
    candidates.push({
      action: { type: "REMOVE_ROAD", tileId }, label: "移除道路", icon: RouteOff,
      note: "免费移除路面，保留同格建筑，不返还星星。断开首都连接会扣回相应发展度。",
    });
  }
  if (tile.owner !== 0) return candidates;
  if (!tile.building && !tile.cityId && !tile.ruin) {
    if (tile.terrain === "forest" && hasTech(player, "construction")) {
      candidates.push({ action: { type: "BURN_FOREST", tileId }, label: "烧毁", art: <BurningField />, cost: 3 });
    }
    if (tile.terrain === "plain" && !tile.resource && hasTech(player, "spiritualism")) {
      candidates.push({ action: { type: "GROW_FOREST", tileId }, label: "种植森林", art: <TechSeal id="spiritualism" />, cost: 5 });
    }
  }
  if (tile.building && !BUILDINGS[tile.building].monument && hasTech(player, "chivalry")) {
    const logging = tile.building === "lumberHut";
    candidates.push({
      action: { type: "DESTROY", tileId }, label: tile.road ? "拆除建筑" : "拆除", icon: Trash2,
      secondaryText: logging ? (tile.loggingTurns ? "同时清林" : "保留森林") : undefined,
      note: logging ? "拆除后将放弃剩余伐木收入" : undefined,
    });
  }
  return candidates;
}

function unitCommands(game: GameState, unit: Unit, tile: Tile, city?: City | null): Command[] {
  const unitId = unit.id;
  if (unit.upkeep === "suspended") return [];
  if (unit.upkeep === "reactivation") {
    return [{
      action: { type: "REACTIVATE", unitId }, label: "重新激活", icon: RotateCcw,
      cost: getUnitUpkeep(game, unit), note: "恢复行动 · 回合末收维护费", variant: "accent",
    }];
  }
  if (unit.navalTraining) return navalCommands(game, unit);
  const commands: Command[] = [];
  // On narrow screens show refits before low-frequency maintenance actions.
  if (!unit.heroId && unit.type === "raft") commands.push(...navalCommands(game, unit));
  const skills = UNITS[unit.type].skills;
  if (city && city.owner !== 0 && !skills.includes("water") && (city.owner === null || !skills.includes("infiltrate"))) {
    commands.push({ action: { type: "CAPTURE", unitId }, label: "占领", art: <ClaimFlag />, variant: "accent" });
  }
  if (tile.resource === "starfish" && skills.includes("water") && hasTech(game.players[0], "navigation")) {
    commands.push({ action: { type: "HARVEST", tileId: tile.id }, label: "采集海星", secondaryText: "+8 星" });
  }
  if (tile.ruin) commands.push({ action: { type: "EXAMINE", unitId }, label: "探索遗迹", art: <TechSeal id="navigation" /> });
  if (unit.hp < unit.maxHp) commands.push({
    action: { type: "HEAL", unitId }, label: "恢复", art: <TechSeal id="philosophy" />,
    secondaryText: game.tides ? `生命 +${getRecoveryAmount(game, unit)}` : undefined,
  });
  if (skills.includes("heal")) commands.push({ action: { type: "HEAL_OTHERS", unitId }, label: "治疗友军", art: <TechSeal id="philosophy" /> });
  if (!unit.heroId && unit.kills >= VETERAN_KILLS_REQUIRED && !unit.veteran && !skills.includes("static")) {
    commands.push({ action: { type: "PROMOTE", unitId }, label: "晋升老兵", icon: Award });
  }
  if (skills.includes("infiltrate")) {
    for (const c of game.cities) {
      if (c.owner === null || c.owner === 0 || Math.max(Math.abs(c.x - tile.x), Math.abs(c.y - tile.y)) > 1) continue;
      if (!game.players[0].visible.includes(c.y * game.options.size + c.x)) continue;
      commands.push({ action: { type: "INFILTRATE", unitId, cityId: c.id }, label: `渗透${c.name}`, icon: Eye, secondaryText: `最多 ${guerrillaLimit(c.level)} 支游击队` });
    }
  }
  if (!unit.heroId && hasTech(game.players[0], "freeSpirit")) {
    commands.push({ action: { type: "DISBAND", unitId }, label: "解散", icon: Trash2 });
  }
  return commands;
}

function orderTerms(game: GameState, type: UnitType, rounds: number, cost: number) {
  if (game.options.quickMode !== false) return { cost };
  return {
    cost,
    secondaryText: rounds === 0 ? "即时出场" : `需 ${rounds} 回合`,
    upkeep: getUnitUpkeep(game, { type }),
  };
}

function navalCommands(game: GameState, unit: Unit): Command[] {
  const pending = unit.navalTraining;
  const unitId = unit.id;
  const commands: Command[] = pending && canCancelNavalUpgrade(game, unit) ? [{
    action: { type: "CANCEL_NAVAL_UPGRADE", unitId }, label: "取消改装", icon: RotateCcw,
    secondaryText: `返还 ${getNavalUpgradeRefund(game, unit)} 星`,
  }] : [];
  if (pending && !canEditNavalUpgrade(game, unit)) return commands;
  for (const unitType of NAVAL_UPGRADES) {
    const def = UNITS[unitType];
    if (pending?.unitType === unitType || (def.tech && !hasTech(game.players[0], def.tech))) continue;
    const cost = getNavalUpgradeOrderCost(game, unit, unitType);
    commands.push({
      action: { type: "UPGRADE_NAVAL", unitId, unitType },
      label: def.name,
      ...orderTerms(game, unitType, getUnitTrainingRounds(game, unitType), cost),
    });
  }
  return commands;
}

function cityCommands(game: GameState, city: City) {
  const player = game.players[0];
  const commands: Command[] = [];
  const training = city.training;
  if (training && canCancelTraining(game, city)) {
    commands.push({
      action: { type: "CANCEL_TRAINING", cityId: city.id },
      label: "取消训练",
      icon: RotateCcw,
      secondaryText: `返还 ${getTrainingRefund(game, city)} 星`,
    });
  }
  if (training && !canEditTraining(game, city)) return commands;
  for (const def of Object.values(UNITS)) {
    if (def.id === training?.unitType || !def.trainable || (def.tech && !hasTech(player, def.tech))) continue;
    const rounds = getTrainingRounds(game, city, def.id);
    const cost = getTrainingOrderCost(game, city, def.id);
    commands.push({
      action: { type: "TRAIN", cityId: city.id, unitType: def.id },
      label: training ? `改训${def.name}` : def.name,
      note: def.description,
      ...orderTerms(game, def.id, rounds, cost),
    });
  }
  return commands;
}

function Details({ rows }: { rows: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <dl className="selection-detail-grid">
      {rows.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{typeof value === "number" ? <AnimatedNumber value={value} /> : value}</dd></div>
      ))}
    </dl>
  );
}

function CityReadout({ game, city, crest, onLocate }: {
  game: GameState;
  city: City;
  crest: ReactNode;
  onLocate?: Locate;
}) {
  const { level, population, needed, units, capacity, retained, blockaded, roadId } = getCityDisplay(game, city);
  const training = city.owner === 0 ? city.training : undefined;
  const remaining = training ? training.readyRound - game.round : 0;
  return (
    <div className="hud-selection-details" data-city role="region" aria-label="所选对象详情">
      <div className="city-context">
        {crest}
        <strong className="hud-selection-title">{city.name}<small><AnimatedNumber value={level} /> 级</small></strong>
        {training && (
          <span className="city-training">
            <span>{UNITS[training.unitType].name}</span>
            <span>{remaining > 0
              ? <>{canEditTraining(game, city) ? "计划" : "剩余"} <AnimatedNumber value={remaining} /> 回合</>
              : "等待交付"}</span>
          </span>
        )}
        <RoadLocator game={game} blockaded={blockaded} roadId={roadId} onLocate={onLocate} />
      </div>
      <dl className="city-stat-grid">
        <div>
          <dt><ChartNoAxesColumnIncreasing size={16} aria-hidden="true" />城市发展度</dt>
          <dd><AnimatedNumber value={population} /><span>/<AnimatedNumber value={needed} /></span></dd>
        </div>
        <div>
          <dt><UsersRound size={15} aria-hidden="true" />人口上限</dt>
          <dd>
            <CitySlots population={population} needed={needed} units={units} />
            {units !== undefined
              ? <><AnimatedNumber value={units} /><span>/<AnimatedNumber value={capacity} /></span></>
              : <AnimatedNumber value={capacity} />}
          </dd>
        </div>
        <div>
          <dt><ResourceIcon size={16} />税收</dt>
          <dd><AnimatedNumber value={retained} /><span> 星</span></dd>
        </div>
      </dl>
    </div>
  );
}

function HeroCommands({ game, unit, onHero }: { game: GameState; unit: Unit; onHero: (id: HeroId) => void }) {
  if (!unit.heroId) return null;
  const ids = unit.companionId ? [unit.heroId, unit.companionId] : [unit.heroId];
  return ids.map(id => {
    const { skill, description } = getHeroSkill(game, id);
    return (
      <button key={id} type="button" className="hud-action story-skill" data-pair={!!unit.companionId}
        data-variant="accent" aria-haspopup="dialog" aria-label={`${HEROES[id].name}，${skill}`}
        title={description} onClick={() => onHero(id)}>
        <HeroFace id={id} />
        <span><span>{skill}</span>
          {unit.companionId ? <small>{HEROES[id].name}</small>
            : unit.owner === 0 && <small>{getHeroStatus(game, unit, id)}</small>}
        </span>
      </button>
    );
  });
}

function CombatSide({ game, unit, incoming, enemy = false }: {
  game: GameState;
  unit: Unit;
  incoming: number;
  enemy?: boolean;
}) {
  const remaining = Math.max(0, unit.hp - incoming);
  return (
    <dl className="hud-combat-side" data-enemy={enemy} data-transport={!!unit.carried || undefined}>
      <dt>
        {unit.heroId ? <HeroFace id={unit.heroId} /> :
          <UnitPortrait type={unit.type} color={boardColorForOwner(game.players, unit.owner)} nation={getNation(game.players[unit.owner].civilization)?.id} />}
        <span>{enemy ? "目标" : "我方"}</span><strong>{unitName(unit)}</strong>
      </dt>
      <dd>
        <strong><span className="hud-combat-health-label">生命 </span>
          <AnimatedNumber value={unit.hp} /> → <AnimatedNumber value={remaining} />
        </strong>
        <span>{enemy ? "预计伤害" : "预计反击"} <b><AnimatedNumber value={incoming} /></b></span>
        <span aria-hidden="true" className="hud-combat-meter">
          <i style={{ width: 100 * remaining / unit.maxHp + "%" }} />
          <i style={{ width: 100 * (unit.hp - remaining) / unit.maxHp + "%" }} />
        </span>
      </dd>
    </dl>
  );
}

export function SelectionControls({
  game, tileId, unit, city, target, busy = false, openTraining, onCommand, hasDestinations, onSelectCity, onLocate, onHero,
}: {
  game: GameState;
  tileId: number;
  unit?: Unit | null;
  city?: City | null;
  target?: Unit | null;
  openTraining?: boolean;
  busy?: boolean;
  hasDestinations: boolean;
  onSelectCity: () => void;
  onLocate: Locate;
  onHero: (id: HeroId) => void;
  onCommand: (action: Action) => void;
}) {
  const tile = game.tiles[tileId];
  const player = game.players[0];
  // Hidden occupants must not change the available buttons or reveal their auras.
  const observed = useMemo(() => ({
    ...game, units: game.units.filter(candidate => isUnitVisible(game, candidate, 0)),
  }), [game]);
  const explored = player.explored.includes(tileId);
  const unitVisible = explored && unit && isUnitVisible(game, unit, 0) ? unit : null;
  const knownCity = explored ? city : null;
  const selectedCity = unitVisible ? null : knownCity;
  const owner = explored ? (unitVisible?.owner ?? (knownCity ? knownCity.owner : tile.owner)) : null;
  const faction = owner === null ? undefined : game.players[owner];
  const nation = faction && getNation(faction.civilization);
  const canAct = !busy && game.currentPlayer === 0 && game.status === "playing";

  const disabledReason = (action: Action) => game.status !== "playing" ? "对局已结束。"
    : !canAct ? "等待己方回合。" : validateAction(observed, action);

  function commandButton({ action, label, icon, art, cost, note, variant, secondaryText, upkeep, industryLevel }: Command,
    reason = disabledReason(action)) {
    if (!reason && industryLevel !== undefined && action.type === "BUILD") {
      const value = isProcessor(action.building) ? `发展度 +${processorDevelopment(action.building, industryLevel)}` : `+${industryLevel} 星/回合`;
      secondaryText = `${industryLevel} 级 · ${value}`;
    }
    const fee = upkeep !== undefined ? `交付后维护费每回合 ${upkeep} 星，出场当回合免收` : undefined;
    const price = cost ? (cost < 0 ? `返还 ${-cost} 星` : `${cost} 星`) : undefined;
    const ariaLabel = [label, price, secondaryText, fee]
      .filter(Boolean).join("，");
    const piece = action.type === "TRAIN" || action.type === "UPGRADE_NAVAL" ? action.unitType :
      action.type === "CITY_REWARD" && action.reward === "giant" ? "giant" : undefined;
    const own = getNation(player.civilization);
    const graphic = piece ? <UnitPortrait nation={own?.id} type={piece} color={boardColorForOwner(game.players, 0)} /> :
      action.type === "BUILD" ? <OrderArt building={action.building} nation={own?.id}
        tier={facilityTier(3, industryLevel)} color={boardColorForOwner(game.players, 0)} /> :
      action.type === "HARVEST" && tile.resource ? <OrderArt resource={tile.resource} color={player.color} /> : undefined;
    const carriedHealth = action.type === "UPGRADE_NAVAL" && unitVisible
      ? `${unitVisible.hp}/${unitVisible.maxHp}` : undefined;
    return (
      <HudAction
        key={JSON.stringify(action)}
        icon={icon}
        label={label}
        badge={cost ? <>{cost < 0 && "退"}<Cost value={Math.abs(cost)} /></> : undefined}
        ariaLabel={ariaLabel}
        art={graphic ?? art}
        className={action.type === "DESTROY" || action.type === "REMOVE_ROAD" || action.type === "DISBAND" ? "hud-destructive" : undefined}
        preview={{ note: note ?? (piece ? UNITS[piece].description : undefined), reason, piece, fee, carriedHealth }}
        variant={variant}
        secondaryText={secondaryText}
        upkeep={upkeep}
        disabled={reason !== null}
        onClick={() => onCommand(action)}
      />
    );
  }

  const visibleTarget = canAct && unitVisible?.owner === 0 && target &&
    isUnitVisible(game, target, 0) ? target : null;
  const swapping = visibleTarget?.owner === 0;
  // For an identified target, forecast the actual exchange without naming unseen support.
  const preview = unitVisible && visibleTarget ? targetPreview(game, unitVisible, visibleTarget) : null;
  const occupier = !preview && explored ? roadOccupier(observed, tile, 0) : null;
  let commands: Command[] = [];
  let railKey = "orders";
  if (unitVisible?.owner === 0) {
    if (!preview) commands = unitCommands(observed, unitVisible, tile, knownCity);
    // An observer may be standing on the very resource it made actionable.
    if (!preview && !knownCity && tile.owner === 0 && tile.resource && tile.resource !== "starfish" &&
        player.visible.includes(tileId)) {
      commands.push(...tileDevelopment(observed, tile).filter(({ action }) =>
        action.type === "HARVEST" || (action.type === "BUILD" && BUILDINGS[action.building].resource === tile.resource)));
    }
  } else if (selectedCity?.owner === 0) {
    commands = cityCommands(observed, selectedCity);
  } else if ((!unitVisible || player.peaceWith.includes(unitVisible.owner)) && !knownCity && explored && player.visible.includes(tileId)) {
    commands = [
      ...tileDevelopment(observed, tile),
      ...tileManagement(observed, tile),
    ];
    // A transformed plot starts at its first option. Keep the current scroll
    // position when only prices, disabled states or unrelated tiles change.
    const options = commands.map(({ action }) => action.type === "BUILD" ? action.building : action.type);
    railKey = [tile.id, tile.terrain, tile.resource, tile.building, ...options].join(":");
  }

  const title = !explored ? "未探索地块"
    : unitVisible ? unitName(unitVisible)
    : terrainNames[tile.terrain];
  const heroId = unitVisible?.heroId;
  const crest = nation ? <NationEmblem nation={nation} className="selection-nation-emblem" decorative={false} />
    : faction && (
      <span className="selection-faction-color" style={{ backgroundColor: faction.color }}
        role="img" aria-label={faction.name} />
    );
  const upkeepStatus = unitVisible?.owner === 0 && unitVisible.upkeep === "suspended"
    ? "欠费停用 · 下回合可激活"
    : unitVisible?.owner === 0 && unitVisible.upkeep === "reactivation"
      ? "本回合未激活将解散" : undefined;
  const refit = unitVisible?.owner === 0 ? unitVisible.navalTraining : undefined;
  const reasons = commands.map(({ action }) => disabledReason(action));
  // Disabled buttons have no hover on touch screens. Explain the common constraint once.
  const trainingStatus = canAct && selectedCity?.owner === 0 && !selectedCity.training &&
    reasons[0] && reasons.every(reason => reason === reasons[0]) ? reasons[0].replace(/。$/, "") : null;
  const logging = !unitVisible && explored && tile.owner === 0 && tile.building === "lumberHut"
    ? loggingSchedule(game, tile.loggingTurns) : null;
  const loggingLeft = LOGGING_YIELDS.length - (tile.loggingTurns ?? 0);
  const loggingStatus = !logging ? null : !logging.length ? "本局不再结算伐木收入"
    : `下回合 +${logging[0]} 星 · ` + (logging.length < loggingLeft ? "终局前无法清林" : `${loggingLeft} 回合后清林`);
  const actionStatus = swapping ? "再点友军确认换位" : preview ? "再点目标确认行动" : upkeepStatus ?? trainingStatus ?? loggingStatus ??
    (explored && tile.owner === 0 && !player.visible.includes(tileId) ? "没有视野，暂不能开发" : null);
  const choices = selectedCity?.owner === 0 ? getUpgradeRewards(selectedCity) : [];
  const armorUpkeep = getUnitUpkeep(game, { type: "giant" });
  const [trainingTab, setTrainingTab] = useState(!!openTraining && !!selectedCity?.training);
  const rewardsOpen = choices.length > 0 && (!trainingTab || commands.length === 0);
  const warning = actionStatus && commands.length > 0 && !rewardsOpen;

  return (
    <>
      {selectedCity && choices.length > 0 && (
        <section className="hud-city-rewards" aria-label="城市升级奖励">
          <button type="button" aria-pressed={rewardsOpen} onClick={() => setTrainingTab(false)}>
            <Award size={17} aria-hidden="true" />{selectedCity.pendingRewardLevels[0]} 级奖励
          </button>
          {commands.length > 0 &&
            <button type="button" aria-pressed={!rewardsOpen} onClick={() => setTrainingTab(true)}>
              <UsersRound size={17} aria-hidden="true" />招募
            </button>}
        </section>
      )}
      {selectedCity && rewardsOpen ? (
        <OrderRail key="rewards">
          {choices.map(reward => commandButton({
            action: { type: "CITY_REWARD", cityId: selectedCity.id, reward },
            label: rewards[reward].title,
            art: rewards[reward].art,
            secondaryText: reward === "giant" && armorUpkeep ? `维护 ${armorUpkeep} 星/回合` : rewards[reward].note,
            note: reward === "giant" ? UNITS.giant.description : undefined,
          }))}
        </OrderRail>
      ) : (!selectedCity || commands.length > 0) && <OrderRail key={railKey}>
        {heroId && unitVisible && !preview && <HeroCommands game={game} unit={unitVisible} onHero={onHero} />}
        {unitVisible && knownCity && !preview && (
          <HudAction icon={Citadel} label="查看城市" disabled={!canAct} onClick={onSelectCity} />
        )}
        {commands.map((command, index) => commandButton(command, reasons[index]))}
        {(!commands.length && ((!heroId && !knownCity) || preview || hasDestinations || actionStatus)) && (
          <span className="hud-selection-empty">{actionStatus ?? (unitVisible && hasDestinations ? "点选高亮地块行动" : "点选其他地块")}</span>
        )}
        {commands.length === 1 && commands[0].action.type === "DISBAND" && hasDestinations && !knownCity &&
          <span className="hud-selection-empty">点选高亮地块行动</span>}
      </OrderRail>}
      {warning && <div className="hud-order-warning"><span className="hud-selection-empty">{actionStatus}</span></div>}
      {refit ? (
        <div className="hud-order-fee" aria-label="当前改装计划">
          <span>改装{UNITS[refit.unitType].name} · 剩余 <AnimatedNumber value={refit.readyRound - game.round} /> 回合</span>
          <strong>交付后维护 <AnimatedNumber value={getUnitUpkeep(game, { type: refit.unitType })} /> 星/回合</strong>
        </div>
      ) : !selectedCity && occupier !== null && (
        <div className="hud-order-fee story-occupation">
          <strong>{game.players[occupier].name}占{tile.building === "bridge" ? "桥" : "路"}</strong>
          <span>占领方 · 通行消耗减半</span>
        </div>
      )}
      {selectedCity ? (
        <CityReadout game={game} city={selectedCity} crest={crest} onLocate={busy ? undefined : onLocate} />
      ) : (
        <div className="hud-selection-details" data-unit={!!unitVisible && !preview || undefined}
          data-transport={!!unitVisible?.carried && !preview || undefined} role="region" tabIndex={0} aria-label="所选对象详情">
          {!preview && (unitVisible && !unitVisible.heroId ?
            <span className="hud-piece">
              <UnitPortrait nation={nation?.id} type={unitVisible.type} color={boardColorForOwner(game.players, unitVisible.owner)} />{crest}
            </span> : crest)}
          {!preview && <strong className="hud-selection-title">{title}</strong>}
          {preview ?? selectionDetails(observed, tile, explored, unitVisible, logging)}
        </div>
      )}
    </>
  );
}

function targetPreview(game: GameState, unit: Unit, target: Unit) {
  if (unit.owner === target.owner) {
    return (
      <div className="hud-convert-preview" role="status" aria-label="换位预览">
        <ArrowLeftRight size={18} aria-hidden="true" />
        <strong>{unitName(unit)}</strong><span>与</span><strong>{unitName(target)}</strong><span>换位</span>
      </div>
    );
  }
  if (UNITS[unit.type].skills.includes("convert")) {
    if (validateAction(game, { type: "CONVERT", unitId: unit.id, targetId: target.id })) return null;
    return (
      <div className="hud-convert-preview" role="status" aria-label="劝降预估">
        <BriefcaseMedical size={18} aria-hidden="true" />
        <span>劝降后，<strong>{unitName(target)}</strong>加入我方</span>
      </div>
    );
  }
  const preview = previewCombat(game, unit.id, target.id);
  if (!preview.canAttack) return null;
  return (
    <div className="hud-combat-preview" role="status" aria-label="战斗预估" aria-atomic="true">
      <CombatSide game={game} unit={unit} incoming={preview.retaliation} />
      <CombatSide game={game} unit={target} incoming={preview.damage} enemy />
    </div>
  );
}

function selectionDetails(
  game: GameState, tile: Tile, explored: boolean, unit: Unit | null, logging: number[] | null,
) {
  if (!explored) return <span className="hud-selection-description">派单位探索后可查看地形。</span>;
  if (unit) {
    const def = UNITS[unit.type];
    const traits = unit.independent && !def.skills.includes("independent")
      ? [...def.skills, "independent" as const] : def.skills;
    const promotion = unit.heroId ? undefined
      : unit.veteran ? ["兵阶", "老兵"] as const
      : def.skills.includes("static") ? undefined
        : ["晋升", <><AnimatedNumber value={Math.min(unit.kills, VETERAN_KILLS_REQUIRED)} />/{VETERAN_KILLS_REQUIRED} 击杀</>] as const;
    const upkeep = unit.owner === 0 ? getUnitUpkeep(game, unit) : 0;
    const multiplier = game.story ? getTerrainDefense(game, unit) : 1;
    return (
      <>
        <Details rows={[
          [unit.heroId ? UNITS[unit.carried?.type ?? unit.type].name : "特性", <UnitTraits skills={traits} heroId={unit.heroId} />],
          ...(promotion ? [promotion] : []),
        ]} />
        <Details rows={[
          ["生命", `${unit.hp}/${unit.maxHp}`],
          ["视野", getUnitSightTiles(game, unit).length + " 格"],
          ["攻击", def.attack],
          ["防御", multiplier === 1 ? def.defense : `${def.defense} × ${multiplier}`],
          ["移动", getMovement(game, unit)],
          ["射程", def.range],
          ...(upkeep ? [["维护费", unit.deployedRound === game.round ? "本回合免收" : <AnimatedNumber value={unit.upkeep ? 0 : upkeep} suffix={unit.upkeep ? " 星" : " 星 / 回合"} />] as const] : []),
        ]} />
      </>
    );
  }
  const resource = getVisibleResource(game, tile, 0);
  const level = getIndustryLevel(game, tile);
  return (
    <Details rows={[
      ...(tile.terrain === "mountain" ? [["登山", "探索半径至少 2 格"] as const] : []),
      ...(resource ? [["资源", resourceNames[resource]] as const] : []),
      ...(tile.building ? [["建筑", BUILDINGS[tile.building].name + (level === undefined ? "" : ` ${level} 级`)] as const] : []),
      ...(level !== undefined && isProcessor(tile.building) ? [["发展度", `+${processorDevelopment(tile.building, level)}`] as const] : []),
      ...(level !== undefined && tile.building === "town" ? [["税收", `+${level} 星/回合`] as const] : []),
      ...(logging?.length ? [["待收", logging.join(" / ") + " 星"] as const] : []),
      ...(tile.road ? [["道路", "已修建"] as const] : []),
      ...(tile.ruin ? [["遗迹", "尚可探索"] as const] : []),
      ...(tile.lighthouse ? [["设施", "灯塔"] as const] : []),
    ]} />
  );
}
