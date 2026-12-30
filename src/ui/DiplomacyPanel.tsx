import { useMemo, useState, type CSSProperties } from "react";
import { Telescope, Building2, Check, Eye, Handshake, Mail, Signpost, Swords } from "lucide-react";
import {
  assessRelations, attitudeName, diplomaticStatus, getEmbassyCost, getIncomeBreakdown,
  getSpendableStars, replyTurnsLeft, validateAction,
} from "../game";
import type { Action, GameState, Player } from "../game";
import { grantsPassage, onlyTreatyPartners, sharesVisionWith, truceBreaker, type RelationReport } from "../game/rules/relations";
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
  const partners = game.players[0].metPlayers.filter(id => id !== other.id && !game.players[id].eliminated);
  const names = (status: string) => partners.filter(id => diplomaticStatus(game, other.id, id) === status)
    .map(id => game.players[id].name).join("、");
  const treaties = names("和平"), wars = names("交战");
  if (!treaties && !wars) return null;
  return <div className="foreign-links">
    {treaties && <span><Handshake />与{treaties}有和约</span>}
    {wars && <span><Swords />与{wars}交战</span>}
  </div>;
}

function Decisions({ game, other, busy, onCommand }: {
  game: GameState; other: Player; busy: boolean; onCommand: Command;
}) {
  const [confirmBreak, setConfirmBreak] = useState(false);
  const player = game.players[0], id = other.id;
  const peace = player.peaceWith.includes(id);
  const breaker = truceBreaker(game, 0, id);
  const incoming = player.peaceOffers.includes(id), outgoing = other.peaceOffers.includes(0);
  const sending = sharesVisionWith(game, 0, id), receiving = sharesVisionWith(game, id, 0);
  const passage = grantsPassage(game, 0, id), returnPassage = grantsPassage(game, id, 0);
  const posted = player.embassies.includes(id), hosting = other.embassies.includes(0);
  const income = (Number(posted) + Number(hosting)) * (peace ? 4 : 2);
  const canAct = !busy && game.currentPlayer === 0 && game.status === "playing";
  const breakLosses = confirmBreak ? game.units.filter(u =>
    u.owner === 0 && game.tiles[u.y * game.options.size + u.x].owner === id).length : 0;
  const button = (type: "PEACE" | "DECLINE_PEACE" | "BREAK_PEACE" | "EMBASSY", label: string) => {
    const action = { type, targetPlayer: id };
    const unavailable = !canAct ? "等待本方行动" : confirmBreak && type !== "BREAK_PEACE" ? "请先确认是否解约" : validateAction(game, action);
    return <button type="button" className="secondary" data-primary={type === "PEACE"}
      data-danger={type === "BREAK_PEACE"} disabled={!!unavailable} title={unavailable ?? label}
      onClick={() => {
        if (type === "BREAK_PEACE" && !confirmBreak) return setConfirmBreak(true);
        setConfirmBreak(false);
        onCommand(action);
      }}>
      {label}{type === "EMBASSY" && <Cost value={getEmbassyCost(game, 0)} />}
    </button>;
  };
  const permission = (type: "SET_VISION_SHARING" | "SET_PASSAGE", enabled: boolean, label: string, state: string) => {
    const action = { type, targetPlayer: id, enabled: !enabled };
    const vision = type === "SET_VISION_SHARING";
    const Icon = vision ? Eye : Signpost;
    const command = vision ? (enabled ? "停止共享" : "开放视野") : (enabled ? "收回通行权" : "给予通行权");
    const hint = vision ? (enabled ? "停止向对方共享部队视野" : "向对方开放部队视野")
      : (enabled ? "关闭边境与港口" : "允许对方部队过境并使用港口");
    return <div className="resolution">
      <Icon aria-hidden="true"/>
      <div><strong>{label}</strong>
        <small aria-live="polite">{peace ? state : "需先缔结和约"}</small>
      </div>
      <div className="diplomacy-actions">
        <button type="button" className="secondary" title={peace ? hint : "需先缔结和约"}
          disabled={!peace || !canAct || confirmBreak || !!validateAction(game, action)}
          onClick={() => onCommand(action)}>{command}</button>
      </div>
    </div>;
  };
  const peaceInfo = peace ? "双方停战" : incoming ? `收到提议 · ${replyTurnsLeft(game, id, 0)} 回合内答复`
    : outgoing ? `等待对方答复 · 余 ${replyTurnsLeft(game, 0, id)} 回合`
    : player.technologies.includes("strategy") ? "尚未缔约" : "需研究筑垒战术";
  const embassyInfo = income ? `${posted && hosting ? "互设使馆" : posted ? "我方驻馆" : "对方驻馆"} · +${income} 星/回合`
    : !player.technologies.includes("diplomacy") ? "需研究外交情报"
    : !game.cities.some(c => c.owner === id && c.capitalOf === id) ? "对方已失去首都" : "双方各得 +" + (peace ? 4 : 2) + " 星/回合";
  return <>
    <section className="resolutions" aria-label="外交决议">
      <h4>外交决议</h4>
      <div className="resolution">
        <Handshake aria-hidden="true"/>
        <div><strong>和平协议</strong><small>{peaceInfo}</small></div>
        <div className="diplomacy-actions">
          {peace ? <>
            {confirmBreak && <button className="secondary" type="button" onClick={() => setConfirmBreak(false)}>取消</button>}
            {button("BREAK_PEACE", confirmBreak ? "确定解除" : "解除和平")}
          </> : incoming ? <>
            {button("DECLINE_PEACE", "婉拒")}{button("PEACE", "接受和平")}
          </> : outgoing ? <span className="resolution-locked"><Mail size={15}/>已送达</span> : button("PEACE", "提议和平")}
        </div>
      </div>
      {confirmBreak && peace && <div role="alert" className="break-note">
        解约后，现有部队本回合停止行动。双方暂时停火，下回合我方先攻。{breakLosses > 0 && `驻在对方境内的 ${breakLosses} 支部队将被解散。`}
      </div>}
      {breaker !== undefined && <div className="break-note">
        解约冷却中，双方不能互相攻击或进驻对方城心。{breaker === 0 ? "我方" : "对方"}下回合先攻。
      </div>}
      <div className="resolution">
        <Building2 aria-hidden="true"/>
        <div><strong>大使馆</strong><small>{embassyInfo}</small></div>
        {posted ? <span className="resolution-done"><Check size={17}/>已派驻</span>
          : <div className="diplomacy-actions">{button("EMBASSY", "派驻")}</div>}
      </div>
      {permission("SET_VISION_SHARING", sending, "共享视野", sending && receiving ? "双方互享部队视野"
        : sending ? "我方已开放部队视野" : receiving ? "对方已开放部队视野" : "双方未共享部队视野")}
      {permission("SET_PASSAGE", passage, "通行权", passage && returnPassage ? "双方开放边境与港口"
        : passage ? "我方开放边境与港口" : returnPassage ? "对方允许我军通行" : "双方已关闭边境与港口")}
    </section>
    {peace && !confirmBreak && onlyTreatyPartners(game, other) && (
      <div className="break-note">对方已与所有对手停战，可能为争夺统治权而解除和约。</div>
    )}
  </>;
}

export function DiplomacyRow({ game, other, busy, onCommand, report }: {
  game: GameState; other: Player; busy: boolean; onCommand: Command;
  report?: RelationReport | null;
}) {
  const id = other.id;
  const incoming = game.players[0].peaceOffers.includes(id);
  const nation = getNation(other.civilization);
  const status = other.eliminated ? "已出局" : diplomaticStatus(game, 0, id);
  const opinion = !other.eliminated && (report === undefined ? assessRelations(game, id).get(0) : report);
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
        <Decisions game={game} other={other} busy={busy} onCommand={onCommand} />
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
      </div>
    </Modal>
  );
}
