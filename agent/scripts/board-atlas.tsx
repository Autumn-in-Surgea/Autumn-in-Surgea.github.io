// A small, deliberately staged viewing board. It never enters the game store,
// sends commands, or calls any persistence API. Open with the Vite dev server.
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createGame, DEFAULT_OPTIONS, UNITS } from "../../src/game";
import type { BuildingId, Resource, Terrain, Tile, UnitType } from "../../src/game/types";
import type { NationId } from "../../src/nations/types";
import GameScene from "../../src/scene/GameScene";

const reference = createGame({ ...DEFAULT_OPTIONS, scenario:"story", seed:"harbour" });
type Pose = [number, number, number, number, UnitType];
const views: Record<NationId,Pose> = {
  imperia: [0,0,-2,0,"swordsman"], determia: [-5,-1,-4,-2,"defender"],
  nosta: [5,-1,4,-2,"knight"], ida: [-5,3,-3,3,"archer"], rina: [5,3,3,3,"scout"],
};
const shore: [number, number, Terrain, BuildingId?, Resource?][] = [
  [-3,-3,"mountain"],[-2,-2,"forest"],[-1,-3,"forest"],[0,-2,"plain","market"],[1,-3,"mountain"],
  [2,-2,"forest"],[3,-3,"forest"],[-1,-1,"plain",undefined,"fruit"],[1,-1,"plain","windmill"],
  [2,0,"plain","farm"],[3,-1,"plain",undefined,"fruit"],[-3,-1,"plain","forge"],[-6,-2,"forest"],
  [6,-2,"forest"],[-6,0,"plain","market"],[6,0,"plain","windmill"],[-4,0,"forest"],
  [4,0,"plain",undefined,"crop"],[-1,1,"plain","farm"],[1,1,"shallow","port"],[0,2,"shallow",undefined,"fish"],
  [-5,1,"plain","windmill"],[-3,1,"plain",undefined,"fruit"],[-2,2,"forest"],[-6,2,"forest"],[-4,2,"plain"],
  [-2,4,"shallow","port"],[-4,4,"forest"],[3,1,"shallow",undefined,"fish"],[5,1,"forest"],
  [6,2,"plain","market"],[4,2,"shallow","port"],[2,2,"shallow"],[4,4,"shallow",undefined,"fish"],
  [1,3,"shallow"],[-1,3,"shallow"],[0,4,"shallow"],[-3,5,"shallow",undefined,"fish"],
];

function arrange(level: number, unit: UnitType | "") {
  const size=17, middle=(size-1)/2;
  const pos=(s:number,d:number)=>({x:middle+(s-d)/2, y:middle+(s+d)/2});
  const places = reference.players.map(player=>views[player.civilization as NationId]);
  const tiles=Array.from({length:size*size},(_,id):Tile=>{
    const x=id%size, y=Math.floor(id/size), s=x+y-2*middle, d=y-x;
    let owner=0, nearest=Infinity;
    places.forEach(([u,v],index)=>{
      const dist=(u-s)**2+(v-d)**2;
      if(dist<nearest){ nearest=dist; owner=index; }
    });
    const region=reference.players[owner].civilization as NationId;
    const noise=(17*id+57*y)%101;
    const sea=(d>=4 && Math.abs(s)<5) || (d>4 && s>0);
    const terrain=sea ? (d>=6 ? "deep" : "shallow") :
      d<=-3 || Math.abs(s)>6 ? (noise<44 ? "mountain" : noise<82 ? "forest" : "plain") : "plain";
    return {id,x,y,terrain,terrainVariant:region,owner,road:false,resource:null,cityId:null,building:null,ruin:false};
  });
  const at=(s:number,d:number)=>{ const {x,y}=pos(s,d); return tiles[x+y*size]; };
  for(const [s,d,terrain,building,resource] of shore) {
    Object.assign(at(s,d),{terrain,building:building??null,resource:resource??null});
  }
  for(const [s,d] of [[0,0],[1,-1],[-1,1],[-5,-1],[-5,3],[5,-1],[5,3],[-6,0],[6,0],[2,0],[-4,2],[4,0],[-1,-1],[0,-2]])
    at(s,d).road=true;
  const known=tiles.map(t=>t.id);
  const players = reference.players.map(p=>({...p,visible:known,explored:known}));
  const cities=places.map(([s,d],owner)=>{
    const capital=reference.cities.find(c=>c.capitalOf===owner)!;
    at(s,d).cityId=capital.id;
    return {...capital,...pos(s,d),level,territory:tiles.filter(t=>t.owner===owner).map(t=>t.id)};
  });
  const units=places.map(([,,s,d,local],owner)=>{
    const soldier=reference.units.find(u=>u.owner===owner)!;
    const type=unit||local, hp=UNITS[type].hp;
    at(s,d).terrain=UNITS[type].skills.includes("water")?"shallow":"plain";
    return {...soldier,...pos(s,d),type,hp,maxHp:hp};
  });
  return {...reference,options:{...reference.options,size},tiles,players,cities,units};
}

function Atlas() {
  const [unit,setUnit]=useState<UnitType|"">("");
  const [level,setLevel]=useState(5);
  const [reset,setReset]=useState(0);
  const [tile,select]=useState<number|null>(null);
  const board=useMemo(()=>arrange(level,unit),[unit,level]);
  const active=board.units.find(u=>u.y*board.options.size+u.x===tile);
  return <>
    <header>
      <h1>西陆经略 · 五国沙盘</h1>
      <label>城市<select value={level} onChange={e=>setLevel(+e.target.value)}>
        {[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} 级</option>)}
      </select></label>
      <label>兵人<select value={unit} onChange={e=>setUnit(e.target.value as UnitType|"")}>
        <option value="">各国特色</option>
        {Object.values(UNITS).map(def=><option key={def.id} value={def.id}>{def.name}</option>)}
      </select></label>
      <button onClick={()=>{select(null);setReset(x=>x+1);}}>复位</button>
    </header>
    <GameScene key={unit+level} game={board} selectedTile={tile} selectedUnit={active?.id??null}
      reachable={[]} attackTargets={[]} onTileClick={id=>select(tile===id ? null : id)}
      resetKey={reset} showResourceHints={false} showCityDetails={false}
      reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches} />
  </>;
}
createRoot(document.getElementById("root")!).render(<Atlas/>);
