import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { initializeContacts, remember } from "../../src/game/rules/relations";
import { DiplomacyRow } from "../../src/ui/DiplomacyPanel";
import { battlefield, newGame } from "./helpers";
import type { GameState } from "../../src/game";

const markup = (game: GameState, busy = false) =>
  renderToStaticMarkup(createElement(DiplomacyRow, { game, other:game.players[1], busy, onCommand() {} }));

describe("foreign affairs panel", () => {
  it("shows their opinion of us, predicted adjustment and treaty status as separate facts", () => {
    const s = battlefield();
    initializeContacts(s);
    remember(s, 0, 1).value = 13;
    remember(s, 1, 0).value = 83;
    s.players[0].technologies = [];
    s.players[0].peaceOffers = [1];
    s.players[1].embassies = [0];
    const html = markup(s);
    for (const term of ["中立","信赖","83","↓","3 回合内答复","接受和平","婉拒","对方驻馆","使馆往来"])
      expect(html).toContain(term);
    expect(html).not.toContain("敌视");
    expect(html).not.toContain(">提议和平<");
    expect(html.match(/<button[^>]*disabled/g)).toHaveLength(1);
    expect(markup(s,true).match(/<button[^>]*disabled/g)).toHaveLength(3);
  });
  it("does not reveal the names of uncontacted countries or hidden attitudes", () => {
    const s = newGame({aiCount:2});
    s.players[0].metPlayers = [1];
    s.players[1].metPlayers = [2];
    s.players[1].peaceWith = [2];
    s.players[2].name = "未接触的邻邦";
    const html = markup(s);
    expect(html).toContain("对方尚未发现我国");
    expect(html).not.toContain("未接触的邻邦");
    expect(html).not.toContain("/100");
    s.players[0].metPlayers.push(2);
    expect(markup(s)).toContain("与未接触的邻邦有和约");
  });
  it("shows the outgoing wait instead of another send button, and removes controls after elimination", () => {
    const s = battlefield();
    s.players[1].peaceOffers = [0];
    expect(markup(s)).toContain("等待对方答复");
    expect(markup(s)).not.toContain(">提议和平<");
    s.players[1].eliminated = true;
    const html = markup(s);
    expect(html).toContain("已出局");
    expect(html).not.toContain("<button");
  });
  it("warns when a trusted neighbour can only win by ending a treaty", () => {
    const s = battlefield();
    s.players[0].peaceWith = [1];
    s.players[1].peaceWith = [0];
    remember(s, 1, 0).value = 100;
    const html = markup(s);
    for (const label of ["信赖", "↓", "争夺统治权", "可能为争夺统治权而解除和约"])
      expect(html).toContain(label);
    s.options.mode = "score";
    expect(markup(s)).not.toContain("争夺统治权");
  });
});
