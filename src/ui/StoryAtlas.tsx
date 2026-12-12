import { useLayoutEffect, useRef } from "react";
import { neighbors } from "../game/map/generate";
import { getCityControl } from "../game/story/control";
import { roadCuts } from "../game/story/roadCuts";
import type { GameState, Terrain } from "../game/types";

const terrain: Record<Terrain, string> = {
  plain: "#e8d5a3", forest: "#9eac77", mountain: "#a1927d", deep: "#46748b", shallow: "#77a7ad",
};

/** Render both the opening and the live political map from the same board state. */
export function StoryAtlas({ game }: { game: GameState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const size = canvas.width;
    const step = size / game.options.size;
    for (const tile of game.tiles) {
      const x = tile.x * step, y = tile.y * step;
      ctx.fillStyle = terrain[tile.terrain];
      ctx.fillRect(x, y, step, step);
      if (tile.owner !== null) {
        ctx.globalAlpha = .58;
        ctx.fillStyle = game.players[tile.owner].color;
        ctx.fillRect(x, y, step, step);
        ctx.globalAlpha = 1;
      }
    }
    for (let i = 1; i < 8; i++) {
      ctx.fillStyle = "#fff8d92d";
      ctx.fillRect(i * size / 8, 0, 1, size);
      ctx.fillRect(0, i * size / 8, size, 1);
    }
    ctx.beginPath();
    for (const tile of game.tiles) {
      if (!tile.road && tile.building !== "bridge") continue;
      for (const to of neighbors(game.tiles, game.options.size, tile)) {
        if (!to.road && !to.cityId && to.building !== "bridge") continue;
        ctx.moveTo((tile.x + .5) * step, (tile.y + .5) * step);
        ctx.lineTo((to.x + .5) * step, (to.y + .5) * step);
      }
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f9dfae";
    ctx.stroke();
    const cuts = roadCuts(game);
    for (const city of game.cities) {
      const x = (city.x + .5) * step, y = (city.y + .5) * step;
      ctx.beginPath();
      if (city.capitalOf !== null) {
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + 14, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 14, y);
        ctx.closePath();
      } else ctx.arc(x, y, city.owner === null ? 5 : Math.min(11, 6 + city.level), 0, Math.PI * 2);
      ctx.fillStyle = city.owner === null ? "#fff9e8" : game.players[city.owner].color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = city.owner === 0 ? "#fff9e8" : "#19364c";
      ctx.stroke();
      const control = getCityControl(game, city, cuts);
      if (!control) continue;
      if (control.band !== "稳固") {
        ctx.beginPath();
        if (control.weak) {
          ctx.moveTo(x - 8, y - 8);
          ctx.lineTo(x + 8, y + 8);
          ctx.moveTo(x + 8, y - 8);
          ctx.lineTo(x - 8, y + 8);
        } else {
          ctx.moveTo(x - 10, y);
          ctx.lineTo(x + 10, y);
        }
        ctx.strokeStyle = "#fff6e1";
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = control.weak ? "#a1311f" : "#af6508";
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      if (control.blockaded && control.recipient !== null) {
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 7);
        ctx.lineTo(x + 10, y - 14);
        ctx.lineTo(x + 29, y - 7);
        ctx.lineTo(x + 10, y);
        ctx.fillStyle = game.players[control.recipient].color;
        ctx.fill();
        ctx.strokeStyle = "#142f43";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    for (const city of game.cities) {
      if (city.capitalOf === null) continue;
      const x = (city.x + .5) * step, y = (city.y + .5) * step;
      ctx.textAlign = "center";
      ctx.font = 'bold 28px "Resource Han Rounded", sans-serif';
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#19364c";
      ctx.strokeText(city.name, x, y - 21);
      ctx.fillStyle = city.owner === 0 ? "#ffdf87" : "#fff9e8";
      ctx.fillText(city.name, x, y - 21);
    }
  }, [game]);

  return (
    <figure className="story-atlas">
      <canvas className="setup-map" ref={ref} width={768} height={768} role="img" aria-label="西陆五国疆域，菱形标出各国首都" />
      <figcaption>
        {game.players.map(player => (
          <span key={player.id}>
            <i style={{ background: player.color }} />{player.name}
          </span>
        ))}
        <span className="story-legend"><b>◇</b>首都 <b>−</b>动摇 <b>×</b>失联 <b>⚑</b>封路国</span>
      </figcaption>
    </figure>
  );
}
