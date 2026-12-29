import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { neighbors } from "../game/map/generate";
import type { GameState, Terrain } from "../game/types";

const terrain: Record<Terrain, string> = {
  plain: "#eee0b4", forest: "#bec58e", mountain: "#c1ac9b", deep: "#467b81", shallow: "#98bdb0",
};

/** Render both the opening and the live political map from the same board state. */
export function StoryAtlas({ game, onLocate }: { game: GameState; onLocate?: (id: number) => void }) {
  const [pointed, setPointed] = useState(0);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const coord = (pos: number) => (pos + .5) / game.options.size * 100 + "%";
  function nextCity(event: KeyboardEvent, index: number) {
    const backwards = event.key === "ArrowLeft" || event.key === "ArrowUp";
    if (!backwards && event.key !== "ArrowDown" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = (index + (backwards ? -1 : 1) + game.cities.length) % game.cities.length;
    pins.current[next]?.focus();
  }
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
    // Trace only the coastline. The cities and roads retain board coordinates.
    ctx.beginPath();
    for (const tile of game.tiles) {
      if (tile.terrain === "deep" || tile.terrain === "shallow") continue;
      for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
        const col = tile.x + dx, row = tile.y + dy;
        if (col < 0 || col >= game.options.size) continue;
        const neighbor = game.tiles[row * game.options.size + col];
        if (!neighbor || neighbor.terrain !== "shallow" && neighbor.terrain !== "deep") continue;
        const x = (tile.x + .5 + dx/2) * step, y = (tile.y + .5 + dy/2) * step;
        ctx.moveTo(x - dy * step / 2, y - dx * step / 2);
        ctx.lineTo(x + dy * step / 2, y + dx * step / 2);
      }
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = "#fff1b99c";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    for (const tile of game.tiles) {
      if (!tile.road && tile.building !== "bridge") continue;
      for (const to of neighbors(game.tiles, game.options.size, tile)) {
        if (!to.road && !to.cityId && to.building !== "bridge") continue;
        ctx.moveTo((tile.x + .5) * step, (tile.y + .5) * step);
        ctx.lineTo((to.x + .5) * step, (to.y + .5) * step);
      }
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#74562e52";
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff3be";
    ctx.stroke();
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
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#243d33";
      ctx.stroke();
      ctx.lineWidth = 2.75;
      ctx.strokeStyle = city.owner === 0 ? "#fff9e8" : "#ffdda4";
      ctx.stroke();
    }
    for (const city of game.cities) {
      if (city.capitalOf === null) continue;
      const x = (city.x + .5) * step, y = (city.y + .5) * step;
      ctx.textAlign = "center";
      ctx.font = 'bold 28px "Source Han Serif SC", serif';
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#122d26";
      ctx.strokeText(city.name, x, y - 21);
      ctx.fillStyle = city.owner === 0 ? "#ffdf87" : "#fff9e8";
      ctx.fillText(city.name, x, y - 21);
    }
  }, [game]);

  return (
    <figure className="story-atlas">
      <div className="atlas-frame">
        <canvas className="setup-map" ref={ref} width={768} height={768} role="img" aria-label="西陆五国疆域，菱形标出各国首都" />
        {onLocate && game.cities.map((city, i) => <button type="button" key={city.id}
          ref={node => { pins.current[i] = node; }}
          className="atlas-pin" style={{left:coord(city.x), top:coord(city.y)}}
          tabIndex={i === pointed ? 0 : -1} aria-label={`在棋盘定位${city.name}`}
          onFocus={() => setPointed(i)} onKeyDown={event => nextCity(event, i)}
          onClick={() => onLocate(city.y * game.options.size + city.x)}>
          <span>{city.name}</span>
        </button>)}
      </div>
      <figcaption>
        {game.players.map(player => (
          <span key={player.id}>
            <i style={{ background: player.color }} />{player.name}
          </span>
        ))}
        <span className="story-legend"><b>◇</b>首都{onLocate && " · 点选城市返回棋盘"}</span>
      </figcaption>
    </figure>
  );
}
