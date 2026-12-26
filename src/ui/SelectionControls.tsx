import { useMemo, type ReactNode } from "react";
import {
  ArrowLeftRight, ArrowUpRight, Award, Building2, Binoculars, BriefcaseMedical, ChartNoAxesColumnIncreasing, Compass, Crosshair, Eye, Feather, Flag,
  Footprints, Hammer, Heart, PersonStanding, RotateCcw, Route, Shield, Shovel, Sprout, Swords,
  Target, Trash2, Trees, UsersRound, Waves, Zap, createLucideIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  BUILDINGS, NAVAL_UPGRADES, UNITS, VETERAN_KILLS_REQUIRED,
  canCancelNavalUpgrade, canCancelTraining, canEditNavalUpgrade, canEditTraining,
  getMovement, getTerrainDefense,
  getNavalUpgradeOrderCost, getNavalUpgradeRefund, getTrainingOrderCost, getTrainingRefund,
  getTrainingRounds, getUnitTrainingRounds, getUnitUpkeep, getUnitSightTiles, guerrillaLimit,
  getUpgradeRewards, getVisibleResource, hasTech, isTerritoryResourceHarvestable, isUnitVisible,
  previewCombat, validateAction,
} from "../game";
import type { Action, City, GameState, HeroId, Resource, Reward, Terrain, Tile, Unit, UnitType } from "../game";
import { getHeroSkill, getHeroStatus, getHeroUnitName as unitName, HEROES } from "../game/story/heroes";
import { roadOccupier } from "../game/rules/roadAccess";
import { getNation } from "../nations/registry";
import { AnimatedNumber, AnimatedNumbersInText } from "./AnimatedNumber";
import { Cost, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import { UnitTraits } from "./UnitTraits";
import { HeroFace, type Locate } from "./StoryHeroes";
import { CitySlots, getCityDisplay, RoadLocator } from "./StoryCities";
import "./selection-details.css";

export function HudAction({
  icon: Icon, label, onClick, badge, title, disabled, pressed, variant, className, ariaLabel, secondaryText, upkeep,
}: {
  icon: LucideIcon;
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
}) {
  return (
    <button
      type="button"
      className={className ? `hud-action ${className}` : "hud-action"}
      data-variant={variant}
      title={title}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={ariaLabel ?? label}
      onClick={onClick}
    >
      {badge === undefined ? <Icon size={21} aria-hidden="true" /> : (
        <span className="hud-action-icon-row">
          <Icon size={21} aria-hidden="true" />
          <span className="hud-action-badge">{badge}</span>
        </span>
      )}
      <span className="hud-action-label">{label}</span>
      {secondaryText && <span className="hud-action-secondary"><AnimatedNumbersInText text={secondaryText} /></span>}
      {upkeep !== undefined && <span className="hud-action-upkeep">维护 <AnimatedNumber value={upkeep} /> 星/回合</span>}
    </button>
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
const InfantryTank = createLucideIcon("InfantryTank", [
  ["path", { d: "M6 11V8a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v3M16 8h6M10 5V3", key: "turret" }],
  ["rect", { x: "2", y: "11", width: "20", height: "9", rx: "4.5", key: "tracks" }],
  ["path", { d: "M7 15.5h.01M12 15.5h.01M17 15.5h.01", strokeWidth: "3", key: "wheels" }],
]);
const unitIcons: Record<UnitType, LucideIcon> = {
  warrior: PersonStanding,
  rider: Zap,
  defender: Shovel,
  archer: Crosshair,
  swordsman: ArrowUpRight,
  catapult: Target,
  knight: Feather,
  mindBender: BriefcaseMedical,
  cloak: Binoculars,
  dagger: Footprints,
  giant: InfantryTank,
  raft: Waves,
  scout: Compass,
  rammer: Waves,
  bomber: Crosshair,
  juggernaut: Waves,
  dinghy: Waves,
  pirate: Swords,
};
const rewards: Record<Reward, { title: string; note: string; icon: LucideIcon }> = {
  income: { title: "工坊", note: "税收 +1", icon: Hammer },
  explore: { title: "探索者", note: "探索 15 步", icon: Compass },
  resources: { title: "资源", note: "立即 +5 星", icon: Sprout },
  defense: { title: "城墙", note: "城市防御提升", icon: Shield },
  population: { title: "城市发展度", note: "+3", icon: ChartNoAxesColumnIncreasing },
  territory: { title: "边界扩张", note: "领土扩大 1 格", icon: Flag },
  park: { title: "公园", note: "+250 分", icon: Trees },
  giant: { title: UNITS.giant.name, note: "立即部署", icon: unitIcons.giant },
};

interface Command {
  action: Action;
  label: string;
  icon: LucideIcon;
  cost?: number;
  note?: string;
  variant?: "accent";
  secondaryText?: string;
  upkeep?: number;
}

function tileDevelopment(game: GameState, tile: Tile) {
  const candidates: Command[] = [];
  const player = game.players[0];
  if (hasTech(player, "roads") && (tile.owner === null || tile.owner === 0) &&
    !tile.road && !tile.cityId && ["forest", "plain"].includes(tile.terrain)) {
    candidates.push({ action: { type: "ROAD", tileId: tile.id }, label: "道路", icon: Route, cost: 3 });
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
      icon: Sprout,
      cost: resource === "starfish" ? undefined : 2,
      secondaryText: resource === "starfish" ? "+8 星" : "发展度 +1",
    });
  }
  if (tile.owner === 0 && !tile.building && !tile.cityId && !tile.ruin) {
    for (const building of Object.values(BUILDINGS)) {
      if (
        !building.terrain.includes(tile.terrain) ||
        (building.tech && !hasTech(player, building.tech)) ||
        (building.resource && building.resource !== resource)
      ) continue;
      const action = { type: "BUILD", tileId: tile.id, building: building.id } as const;
      if (building.monument && validateAction(game, action)) continue;
      candidates.push({ action, label: building.name, icon: Hammer, cost: building.cost, note: building.description });
    }
  }
  return candidates;
}

function tileManagement(game: GameState, tile: Tile) {
  const player = game.players[0];
  const tileId = tile.id;
  const candidates: Command[] = [];
  if (tile.owner !== 0) return candidates;
  if (!tile.building && !tile.cityId && !tile.ruin) {
    if (tile.terrain === "forest") {
      if (hasTech(player, "forestry"))
        candidates.push({ action: { type: "CLEAR_FOREST", tileId }, label: "砍伐", icon: Trees, note: "获得 1 星星" });
      if (hasTech(player, "construction"))
        candidates.push({ action: { type: "BURN_FOREST", tileId }, label: "烧毁", icon: Sprout, cost: 3 });
    }
    if (tile.terrain === "plain" && !tile.resource && hasTech(player, "spiritualism")) {
      candidates.push({ action: { type: "GROW_FOREST", tileId }, label: "种植森林", icon: Trees, cost: 5 });
    }
  }
  if (tile.building && !BUILDINGS[tile.building].monument && hasTech(player, "chivalry")) {
    candidates.push({ action: { type: "DESTROY", tileId }, label: "拆除", icon: Trash2 });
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
  const skills = UNITS[unit.type].skills;
  if (city && city.owner !== 0 && !skills.includes("water") && (city.owner === null || !skills.includes("infiltrate"))) {
    commands.push({ action: { type: "CAPTURE", unitId }, label: "占领", icon: Flag, variant: "accent" });
  }
  if (tile.resource === "starfish" && skills.includes("water") && hasTech(game.players[0], "navigation")) {
    commands.push({ action: { type: "HARVEST", tileId: tile.id }, label: "采集海星", icon: Sprout, secondaryText: "+8 星" });
  }
  if (tile.ruin) commands.push({ action: { type: "EXAMINE", unitId }, label: "探索遗迹", icon: Compass });
  if (unit.hp < unit.maxHp) commands.push({ action: { type: "HEAL", unitId }, label: "恢复", icon: Heart });
  if (skills.includes("heal")) commands.push({ action: { type: "HEAL_OTHERS", unitId }, label: "治疗友军", icon: Heart });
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
  if (!unit.heroId && unit.type === "raft") commands.push(...navalCommands(game, unit));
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
      icon: unitIcons[unitType],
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
      icon: unitIcons[def.id],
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

function CombatSide({ unit, incoming, enemy = false }: {
  unit: Unit;
  incoming: number;
  enemy?: boolean;
}) {
  return (
    <dl className="hud-combat-side" data-enemy={enemy}>
      <dt><span>{enemy ? "目标" : "我方"}</span> {unitName(unit)}</dt>
      <dd>
        <strong><span className="hud-combat-health-label">生命 </span>
          <AnimatedNumber value={unit.hp} /> → <AnimatedNumber value={Math.max(0, unit.hp - incoming)} />
        </strong>
        <span>{enemy ? "预计伤害" : "预计反击"} <b><AnimatedNumber value={incoming} /></b></span>
      </dd>
    </dl>
  );
}

export function SelectionControls({
  game, tileId, unit, city, target, busy = false, onCommand, hasDestinations, onSelectCity, onLocate, onHero,
}: {
  game: GameState;
  tileId: number;
  unit?: Unit | null;
  city?: City | null;
  target?: Unit | null;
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

  function commandButton({ action, label, icon, cost, note, variant, secondaryText, upkeep }: Command,
    reason = disabledReason(action)) {
    const fee = upkeep !== undefined ? `交付后维护费每回合 ${upkeep} 星，出场当回合免收` : undefined;
    const price = cost ? (cost < 0 ? `返还 ${-cost} 星` : `${cost} 星`) : undefined;
    const ariaLabel = [label, price, secondaryText, fee]
      .filter(Boolean).join("，");
    const tooltip = selectedCity && fee ? [reason ?? note, fee].filter(Boolean).join("\n") : reason ?? note;
    return (
      <HudAction
        key={JSON.stringify(action)}
        icon={icon}
        label={label}
        badge={cost ? <>{cost < 0 && "退"}<Cost value={Math.abs(cost)} /></> : undefined}
        ariaLabel={ariaLabel}
        title={tooltip}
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
  if (unitVisible?.owner === 0) {
    if (!swapping) commands = unitCommands(observed, unitVisible, tile, knownCity);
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
  const actionStatus = swapping ? "再点友军确认换位" : upkeepStatus ?? trainingStatus ??
    (explored && tile.owner === 0 && !player.visible.includes(tileId) ? "没有视野，暂不能开发" : null);
  const choices = selectedCity?.owner === 0 ? getUpgradeRewards(selectedCity) : [];
  const armorUpkeep = getUnitUpkeep(game, { type: "giant" });

  return (
    <>
      {selectedCity && choices.length > 0 && (
        <section className="hud-city-rewards" aria-label="城市升级奖励">
          <header>
            <strong>{selectedCity.pendingRewardLevels[0]} 级奖励</strong>
          </header>
          <div>
            {choices.map(reward => commandButton({
              action: { type: "CITY_REWARD", cityId: selectedCity.id, reward },
              label: rewards[reward].title,
              icon: rewards[reward].icon,
              secondaryText: reward === "giant" && armorUpkeep ? `维护 ${armorUpkeep} 星/回合` : rewards[reward].note,
              variant: "accent",
            }))}
          </div>
        </section>
      )}
      {(!selectedCity || commands.length > 0) && <div className="hud-selection-actions" role="group" aria-label="所选对象操作">
        {heroId && unitVisible && !preview && <HeroCommands game={game} unit={unitVisible} onHero={onHero} />}
        {unitVisible && knownCity && !preview && (
          <HudAction icon={Building2} label="查看城市" disabled={!canAct} onClick={onSelectCity} />
        )}
        {commands.map((command, index) => commandButton(command, reasons[index]))}
        {((!commands.length && ((!heroId && !knownCity) || preview || hasDestinations)) || actionStatus) && (
          <span className="hud-selection-empty">{actionStatus ?? (preview ? "再点目标执行行动" : unitVisible && hasDestinations ? "点选高亮地块行动" : "点选其他地块")}</span>
        )}
      </div>}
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
        <div className="hud-selection-details" data-unit={!!unitVisible && !preview || undefined} role="region" tabIndex={0} aria-label="所选对象详情">
          {crest}
          {!preview && <strong className="hud-selection-title">{title}</strong>}
          {preview ?? selectionDetails(observed, tile, explored, unitVisible)}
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
      <CombatSide unit={unit} incoming={preview.retaliation} />
      <CombatSide unit={target} incoming={preview.damage} enemy />
    </div>
  );
}

function selectionDetails(
  game: GameState, tile: Tile, explored: boolean, unit: Unit | null,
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
          [unit.heroId ? def.name : "特性", <UnitTraits skills={traits} heroId={unit.heroId} />],
          ...(promotion ? [promotion] : []),
        ]} />
        <Details rows={[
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
  return (
    <Details rows={[
      ...(tile.terrain === "mountain" ? [["登山", "探索半径至少 2 格"] as const] : []),
      ...(resource ? [["资源", resourceNames[resource]] as const] : []),
      ...(tile.building ? [["建筑", BUILDINGS[tile.building].name] as const] : []),
      ...(tile.road ? [["道路", "已修建"] as const] : []),
      ...(tile.ruin ? [["遗迹", "尚可探索"] as const] : []),
      ...(tile.lighthouse ? [["设施", "灯塔"] as const] : []),
    ]} />
  );
}
