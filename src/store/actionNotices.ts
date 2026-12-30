import { BUILDINGS, LOGGING_YIELDS } from "../game/data/config";
import { monumentReady } from "../game/rules/engine";
import { newlyCompletedTask } from "../game/story/campaign";
import type { Action, EventNotice, GameState, Player } from "../game/types";

function diplomaticNotice(other: Player, message: string): EventNotice {
  return { title: "外交事件", message, ...(other.civilization !== "neutral" && { nationId: other.civilization }) };
}

/** Incoming diplomatic messages already carry an engine notice. */
export function actionNotices(before: GameState, next: GameState, action: Action): EventNotice[] {
  const notices: EventNotice[] = [];
  const self = before.players[0], actor = before.currentPlayer;
  if ("targetPlayer" in action) {
    // The passage switch confirms changes inline. Incoming decisions appear
    // in the turn bulletin, without requiring another acknowledgement.
    if (actor === 0 && action.type !== "SET_PASSAGE") {
      const other = before.players[action.targetPlayer];
      const name = other.name;
      const message = {
        PEACE: self.peaceOffers.includes(other.id) ? `与${name}缔结和约。` : `已向${name}提议和平。`,
        DECLINE_PEACE: `已婉拒${name}的和平提议。`,
        BREAK_PEACE: `与${name}的和约已解除。`,
        EMBASSY: `已在${name}首都设立大使馆。`,
        SET_VISION_SHARING: action.type === "SET_VISION_SHARING" && action.enabled
          ? `已向${name}开放部队视野。` : `已停止向${name}共享视野。`,
      }[action.type];
      notices.push(diplomaticNotice(other, message));
    }
  } else {
    for (const id of self.metPlayers) {
      const other = before.players[id];
      const closed = self.embassies.includes(id) && !next.players[0].embassies.includes(id) ||
        other.embassies.includes(0) && !next.players[id].embassies.includes(0);
      const withdrawn = self.peaceOffers.includes(id) && !next.players[0].peaceOffers.includes(id) ||
        other.peaceOffers.includes(0) && !next.players[id].peaceOffers.includes(0);
      if (closed || withdrawn) notices.push(diplomaticNotice(other,
        [other.name, closed && "使馆撤离", withdrawn && "和平提议失效"].filter(Boolean).join(" · ")));
    }
  }
  const task = newlyCompletedTask(before, next, 0);
  if (task) {
    const vote = task.task?.votingRound;
    if (vote && task.task?.measure === "works") {
      // Camps disappear before the player can vote on their final payout turn.
      const expiring = next.tiles.filter(t => t.owner === self.id && t.building === "lumberHut" &&
        LOGGING_YIELDS.length - (t.loggingTurns ?? 0) <= vote - next.round).length;
      const lines = [task.headline, `第 ${vote} 回合开放表决，届时仍需满足设施净增目标。`];
      if (expiring) lines.push(`${expiring} 座伐木场将在表决前采完撤除，届时不再计入设施。`);
      notices.push({ title: "当前达标", message: lines.join("\n") });
    } else {
      notices.push({ title: "任务完成", message: [task.headline,
        vote ? `第 ${vote} 回合开放表决` : "可前往议事厅表决"].join("\n") });
    }
  }
  const unlocked = next.players[0].unlockedMonuments?.filter(id =>
    !self.unlockedMonuments?.includes(id) && !monumentReady(before, self, id));
  if (unlocked?.length) notices.push({ title: "任务完成",
    message: `可建造${unlocked.map(id => BUILDINGS[id].name).join("、")}。` });
  return notices;
}
