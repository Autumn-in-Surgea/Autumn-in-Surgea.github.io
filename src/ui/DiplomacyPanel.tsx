import { useMemo, useState, type CSSProperties } from "react";
import { Telescope, Building2, ChevronDown, Eye, Handshake, LockKeyhole, Mail, Signpost, Swords } from "lucide-react";
import {
  assessRelations, attitudeName, diplomaticStatus, getEmbassyCost, getIncomeBreakdown,
  getSpendableStars, replyTurnsLeft, validateAction,
} from "../game";
import type { Action, GameState, Player } from "../game";
import { grantsPassage, onlyTreatyPartners, relationStep, sharesVisionWith, type RelationReport } from "../game/rules/relations";
import { getNation } from "../nations/registry";
import { useGameStore } from "../store/gameStore";
import { AnimatedNumber } from "./AnimatedNumber";
import { Cost, Modal, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import "./diplomacy.css";

type Command = (action: Action) => void;

function Opinion({ report }: { report: RelationReport }) {
  const { value, change } = report;
  return (
    <div className="opinion" data-tone={value >= 60 ? "positive" : value < 40 ? "negative" : undefined}
      role="group" aria-label="对我国的态度">
      <div>
        <small className="opinion-direction">对我国</small>
        {attitudeName(value)}
        <strong><AnimatedNumber value={value} /></strong><small>/100</small>
        <b data-tone={change > 0 ? "positive" : change < 0 ? "negative" : undefined}
          aria-label={change ? `预计下轮${change > 0 ? "增加" : "减少"}${Math.abs(change)}点` : "关系稳定"}>
          {change ? `下轮 ${change > 0 ? "↑" : "↓"}${Math.abs(change)}` : "稳定"}
        </b>
      </div>
      <div className="opinion-track" aria-hidden="true"><span style={{ width: value + "%" }} /></div>
    </div>
  );
}

function Connections({ game, other }: { game: GameState; other: Player }) {
  const player = game.players[0];
  const partners = player.metPlayers.filter(id => id !== other.id && !game.players[id].eliminated);
  const names = (status: string) => partners.filter(id => diplomaticStatus(game, other.id, id) === status)
    .map(id => game.players[id].name).join("、");
  const treaties = names("和平"), wars = names("交战");
  const outgoing = player.embassies.includes(other.id), incoming = other.embassies.includes(0);
  const sending = sharesVisionWith(game, 0, other.id), receiving = sharesVisionWith(game, other.id, 0);
  const peace = player.peaceWith.includes(other.id), passage = grantsPassage(game, other.id, 0);
  if (!treaties && !wars && !outgoing && !incoming && !peace) return null;
  const income = (Number(outgoing) + Number(incoming)) * (peace ? 4 : 2);
  return <div className="foreign-links">
    {peace && <span data-tone={passage ? "positive" : "negative"}><Signpost aria-hidden="true" />
      {passage ? "对方允许我军通行" : "对方已收回通行权"}
    </span>}
    {(sending || receiving) && <span data-tone="positive"><Eye aria-hidden="true" />
      {sending && receiving ? "双方互享部队视野" : sending ? "我方已开放部队视野" : "对方已开放部队视野"}
    </span>}
    {income > 0 && <span><Building2 />{outgoing && incoming ? "互设使馆" : outgoing ? "我方驻馆" : "对方驻馆"} +{income} 星</span>}
    {treaties && <span><Handshake />与{treaties}有和约</span>}
    {wars && <span><Swords />与{wars}交战</span>}
  </div>;
}

export function DiplomacyRow({ game, other, busy, onCommand, report }: {
  game: GameState; other: Player; busy: boolean; onCommand: Command;
  report?: RelationReport | null;
}) {
  const [confirmBreak, setConfirmBreak] = useState(false);
  const player = game.players[0], id = other.id;
  const nation = getNation(other.civilization);
  const status = other.eliminated ? "已出局" : diplomaticStatus(game, 0, id);
  const incoming = player.peaceOffers.includes(id), outgoing = other.peaceOffers.includes(0);
  const opinion = !other.eliminated && (report === undefined ? assessRelations(game, id).get(0) : report);
  const canAct = !busy && game.currentPlayer === 0 && game.status === "playing";
  const sharing = sharesVisionWith(game, 0, id);
  const passage = grantsPassage(game, 0, id);
  const togglePassage = { type: "SET_PASSAGE", targetPlayer: id, enabled: !passage } as const;
  const breakLosses = confirmBreak ? game.units.filter(u =>
    u.owner === 0 && game.tiles[u.y * game.options.size + u.x].owner === id).length : 0;
  const button = (type: Exclude<Extract<Action, { targetPlayer: number }>["type"], "SET_PASSAGE">, label: string, primary = false) => {
    const action: Action = type === "SET_VISION_SHARING"
      ? { type, targetPlayer: id, enabled: !sharing }
      : { type, targetPlayer: id };
    const unavailable = !canAct ? "等待本方行动" : validateAction(game, action);
    const locked = (type === "PEACE" && !incoming && !player.technologies.includes("strategy")) ||
      (type === "EMBASSY" && !player.technologies.includes("diplomacy"));
    return <button type="button" className="secondary" data-primary={primary}
      disabled={!!unavailable} title={unavailable || (type === "SET_VISION_SHARING"
        ? sharing ? "停止向对方共享部队视野" : "向对方开放我方所有部队的视野" : label)}
      onClick={() => {
        if (type === "BREAK_PEACE" && !confirmBreak) return setConfirmBreak(true);
        setConfirmBreak(false);
        onCommand(action);
      }}>
      {locked && <LockKeyhole size={14} aria-hidden="true" />}{label}
      {type === "EMBASSY" && <Cost value={getEmbassyCost(game, 0)} />}
    </button>;
  };
  return (
    <article className="diplomacy-row" data-incoming={incoming} aria-label={other.name}
      style={{"--dispatch-ink": other.color} as CSSProperties}>
      <header>
        {nation ? <NationEmblem nation={nation} /> : <i style={{ background: other.color }} />}
        <h3 className="nation-name">{other.name}{nation && <small lang="en">{nation.english}</small>}</h3>
        <span className="relation-status" data-status={status}>{status}</span>
      </header>
      {opinion && <Opinion report={opinion} />}
      {!other.eliminated && <>
        <div className="relation-factors" aria-label="对方看法">
          {opinion && opinion.factors.length ? opinion.factors.map(factor =>
            <span key={factor.label} data-tone={factor.weight > 0 ? "positive" : "negative"}>
              {factor.weight > 0 ? "+" : "−"} {factor.label}
            </span>) : <span>{opinion ? "尚在观察" : "对方尚未发现我国"}</span>}
        </div>
        <Connections game={game} other={other} />
        {status === "和平" && !confirmBreak && <button type="button" role="switch"
          className="setting-row treaty-passage" aria-label="给予通行权" aria-checked={passage}
          disabled={!canAct || !!validateAction(game, togglePassage)} onClick={() => onCommand(togglePassage)}>
          <span><strong>给予通行权</strong><small aria-live="polite">
            {passage ? "允许对方部队过境并使用我国港口" : "已关闭边境与港口，境内盟军只能撤离"}
          </small></span>
          <i className={passage ? "toggle on" : "toggle"} aria-hidden="true" />
        </button>}
        {status === "和平" && !confirmBreak && onlyTreatyPartners(game, other) && (
          <div className="break-note">对方已与所有对手停战，可能为争夺统治权而解除和约。</div>
        )}
        {(incoming || outgoing) && <div className="diplomacy-letter">
          <Mail size={16} aria-hidden="true" />
          {incoming ? `收到和平提议 · ${replyTurnsLeft(game, id, 0)} 回合内答复`
            : `已提议和平 · 等待对方答复（余 ${replyTurnsLeft(game, 0, id)} 回合）`}
        </div>}
        {confirmBreak && status === "和平" && <div role="alert" className="break-note">
          解除和约后，现有部队本回合将停止行动。{breakLosses > 0 && `驻在对方境内的 ${breakLosses} 支部队将被解散。`}
        </div>}
        <div className="diplomacy-actions">
          {status === "和平" ? <>
            {!confirmBreak && button("SET_VISION_SHARING", sharing ? "停止共享" : "共享视野")}
            {confirmBreak && <button type="button" className="secondary" onClick={() => setConfirmBreak(false)}>取消</button>}
            {button("BREAK_PEACE", confirmBreak ? "确定解除" : "解除和平")}
          </> : incoming ? <>
            {button("PEACE", "接受和平", true)}
            {button("DECLINE_PEACE", "婉拒")}
          </> : !outgoing && button("PEACE", "提议和平")}
          {!confirmBreak && !player.embassies.includes(id) && button("EMBASSY", "大使馆")}
        </div>
        {canAct && !confirmBreak && <div className="foreign-help">
          {!incoming && !outgoing && status !== "和平" && !player.technologies.includes("strategy") &&
            <span>研究「筑垒战术」可提议和平</span>}
          {!player.embassies.includes(id) && !player.technologies.includes("diplomacy") &&
            <span>研究「外交情报」可派驻使馆</span>}
        </div>}
      </>}
    </article>
  );
}

export function DiplomacyPanel({ game, onClose, onCommand }: {
  game: GameState; onClose: () => void; onCommand: Command;
}) {
  const player = game.players[0];
  const busy = useGameStore(state => state.busy || !!state.playbackStep || !!state.eventNotice);
  const rank = (p: Player) => p.eliminated ? 2 : player.peaceOffers.includes(p.id) ? 0 : 1;
  const others = game.players.filter(p => player.metPlayers.includes(p.id)).sort((a,b) => rank(a) - rank(b));
  const [picked, setPicked] = useState<number>();
  const selected = others.find(p => p.id === picked) ?? others[0];
  const reports = useMemo(() => new Map(game.players[0].metPlayers.map(id =>
    [id, assessRelations(game, id).get(0)])), [game]);
  const treaties = others.filter(p => !p.eliminated && player.peaceWith.includes(p.id)).length;
  return (
    <Modal title="外交" onClose={onClose} menuSurface>
      <div className="diplomacy-body">
        <div className="diplomacy-summary">
          <span><Handshake />和约 {treaties}</span>
          <span><Building2 />使馆 +{getIncomeBreakdown(game, 0).diplomacy} 星/回合</span>
          <span>可支配 <ResourceIcon /><AnimatedNumber value={getSpendableStars(game, 0)} /></span>
        </div>
        {selected ? <div className="diplomacy-register">
          <nav aria-label="已接触阵营" className="foreign-roster">
            {others.map(other => {
              const nation = getNation(other.civilization);
              const report = reports.get(other.id);
              const letter = player.peaceOffers.includes(other.id);
              const status = other.eliminated ? "已出局" : diplomaticStatus(game, 0, other.id);
              return <button type="button" key={other.id} title={other.name}
                aria-pressed={selected.id === other.id}
                onClick={event => {
                  setPicked(other.id);
                  event.currentTarget.scrollIntoView({block:"nearest", inline:"nearest"});
                }}>
                {nation ? <NationEmblem nation={nation} /> : <i style={{background:other.color}} />}
                <strong>{other.name}</strong>
                <small data-status={status}>{letter && !other.eliminated ?
                  <><Mail size={14} aria-hidden="true"/>待答复</> : status}
                  {report && <span>{report.value}</span>}
                </small>
              </button>;
            })}
          </nav>
          <DiplomacyRow key={selected.id} other={selected}
            game={game} busy={busy} report={reports.get(selected.id) ?? null} onCommand={onCommand} />
        </div> : <div className="empty-ledger">
            <Telescope size={32} aria-hidden="true" /><strong>尚未遇见其他阵营</strong>
            <p>派单位探开迷雾。与邻国相遇后，可在这里查看关系、提议和平或设立使馆。</p>
          </div>}
        <details className="diplomacy-guide">
          <summary>和约、通行权、视野与使馆 <ChevronDown size={16} aria-hidden="true" /></summary>
          <p>数值表示对方对我国的态度。每轮取影响最大的三项，最多变化 {relationStep} 点。箭头表示按当前局势预计的变化。</p>
          <p>研究「筑垒战术」可提议和平，答复无需科技。提议期间仍可交战，交战将撤回提议。接受后双方停战。</p>
          <p>缔约时双方默认互给通行权，可分别收回。部队可借道、使用港口，不能进入盟国城中心。收回后，已入境的对方部队只能向边境撤离。盟军驻留不妨碍开发。</p>
          <p>和约双方可分别开放所有己方部队的实时视野。解约时自动停止共享。</p>
          <p>本轮或上轮发生敌对行动记为交战，中立时仍可互相攻击。解除和约会解散驻在对方境内的己方部队，己方现有部队本回合停止行动。</p>
          {game.options.mode === "conquest" && <p>统治模式只有一方能获胜。只剩和约伙伴时，即使关系很好，缔约满五轮后对方也可能主动解约。</p>}
          <p>研究「外交情报」后可向对方仍控制的首都派驻使馆，获得周围 3×3 视野。每座使馆每回合为双方各带来 2 星，和平时翻倍。交战会撤馆。</p>
        </details>
      </div>
    </Modal>
  );
}
