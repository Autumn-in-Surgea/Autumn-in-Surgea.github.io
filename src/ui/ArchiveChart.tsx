import { useEffect, useRef, useState } from "react";
import { Map } from "lucide-react";
import { getVisibleResource } from "../game";
import { goods } from "../scene/atlas/goods";
import type { GameState } from "../game/types";
import { getTerrainColor } from "../nations/terrainColors";
import { groundRatio } from "../scene/atlas/iso";
import { woods, peaks } from "../scene/atlas/land";
import { Pen } from "../scene/atlas/pen";
import { useGameStore } from "../store/gameStore";
import type { SavedMatch } from "../store/matchArchive";
import { deserializeGame } from "../store/save";

// A survey of known ground only. Fit the explored footprint, so a single
// opening city is legible even on a 48×48 board. Never paint troops.
export function drawSurvey(canvas: HTMLCanvasElement, game: GameState) {
  const ctx = canvas.getContext("2d");
  const known = new Set(game.players[0].explored);
  if (!ctx || !known.size) return false;
  const tiles = game.tiles.filter(t => known.has(t.id)).sort((a, b) => (a.y - a.x) - (b.y - b.x));
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const {x,y} of tiles) {
    left = Math.min(left, x+y-1);
    right = Math.max(right, x+y+1);
    top = Math.min(top, y-x-1);
    bottom = Math.max(bottom, y-x+1);
  }
  const { width, height } = canvas;
  const w = Math.min((width-28)/(right-left), (height-46)/(bottom-top)/groundRatio);
  const h = w * groundRatio;
  const x0 = (width - (left+right)*w) / 2;
  const y0 = (height - (top+bottom)*h) / 2 + 8;
  ctx.clearRect(0, 0, width, height);
  const pen = new Pen(ctx);
  for (const t of tiles) {
    const x = x0 + (t.x+t.y)*w, y = y0 + (t.y-t.x)*h;
    const water = t.terrain === "deep" || t.terrain === "shallow";
    const land = getTerrainColor(t.terrainVariant, t.terrain);
    ctx.beginPath();
    ctx.moveTo(x,y-h);
    ctx.lineTo(x+w,y);
    ctx.lineTo(x,y+h);
    ctx.lineTo(x-w,y);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = land;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fill();
    if (t.owner !== null) {
      ctx.globalAlpha = water ? .2 : .51;
      ctx.fillStyle = game.players[t.owner].color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (w >= 20) {
      const scale = w/81;
      pen.at(x-60*scale,y-60*scale,scale,() => {
        const stock = !t.building && getVisibleResource(game,t,0);
        if (t.terrain === "forest" || t.terrain === "mountain") {
          const layer = stock || t.building ? "developed" : "native";
          (t.terrain === "forest" ? woods : peaks)(pen, t.terrainVariant, t.id%4, layer);
        }
        if (stock) goods(pen,stock);
      });
    }
  }
  for (const city of game.cities) {
    if (!known.has(city.y * game.options.size + city.x)) continue;
    const color = city.owner === null ? "#fff6df" : game.players[city.owner].color;
    const size = Math.min(2.3, Math.max(.46, w/21));
    pen.at(x0+(city.x+city.y)*w, y0+(city.y-city.x)*h, size, () => {
      if (city.capitalOf !== null) {
        pen.path("M0 -19L16 0L0 19L-16 0Z", color, "#20383e", 4);
        pen.path("M0 -17L14 0L0 17L-14 0Z", color, "#fff5d3", 3);
        pen.path("M-7 -4L-3 -1L0 -6L3 -1L7 -4L5 4H-5Z", "#fff5d3");
      } else {
        pen.oval(0,0,10,10,"#283d3d");
        pen.oval(0,0,8,8,"#fff2c5");
        pen.oval(0,0,6,6,color);
      }
    });
  }
  return true;
}

export function ArchiveChart({ match }: { match: SavedMatch }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState("正在读取版图…");
  useEffect(() => {
    let active = true;
    // Fast keyboard navigation must not read the entire archive.
    const timer = setTimeout(async () => {
      try {
        const raw = await useGameStore.getState().exportMatch(match);
        if (!active || !ref.current) return;
        if (raw && drawSurvey(ref.current, deserializeGame(raw))) {
          setState("");
          return;
        }
      } catch {
        // Keep export, deletion and other entries available for a damaged save.
      }
      if (active) setState("无法预览版图");
    }, 80);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [match]);

  return (
    <figure className="archive-chart">
      <canvas className="setup-map" ref={ref} width={660} height={510} role="img" aria-label="已探索版图" />
      {state && <span><Map size={24} />{state}</span>}
    </figure>
  );
}
