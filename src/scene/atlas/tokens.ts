import type { PopulationSource, Resource } from "../../game/types";
import { Pen, clay, ink, jade, paper, straw, timber } from "./pen";

export type Token = "timber" | "cargo" | "seal" | "lantern" | "medal";

export function flightArt(source: PopulationSource): {kind:"resource";type:Resource} | {kind:"token";type:Token} {
  switch (source.kind) {
    case "resource": return {kind:"resource",type:source.resource};
    case "road": return {kind:"token",type:"timber"};
    case "ruin": return {kind:"token",type:"seal"};
    case "lighthouse": return {kind:"token",type:"lantern"};
    case "building":
      switch (source.building) {
        case "farm": case "windmill": return {kind:"resource",type:"crop"};
        case "mine": case "factory": return {kind:"resource",type:"ore"};
        case "bridge": case "sawmill": case "lumberHut": return {kind:"token",type:"timber"};
        case "port": case "town": return {kind:"token",type:"cargo"};
      }
  }
  return {kind:"token",type:"medal"};
}

export function token(p: Pen,type:Token) {
  switch(type) {
    case "timber":
      for (const [x,y] of [[-10,5],[3,5],[-4,-4]]) p.at(x,y,1,()=>{
        p.line("M0 0L9 -6",timber,12);
        p.oval(0,0,5,5,straw);
        p.oval(0,0,2,2,clay);
      });
      return;
    case "cargo":
      p.path("M-13 -10H13V11H-13Z",jade,ink,2);
      p.line("M-13 -5H13",paper,5);
      p.line("M0 -10V10",clay,5);
      p.oval(0,-4,3,3,straw);
      return;
    case "seal":
      p.path("M-15 2H15V10H-15Z",clay,timber);
      p.path("M-10 1V-7H-5L0 -14L5 -7H10V1Z",jade,ink);
      p.line("M-13 2H13",straw,3);
      return;
    case "lantern":
      p.path("M-10 11V-6L0 -14L10 -6V11Z",ink);
      p.path("M-7 7V-5H7V7Z",straw);
      p.line("M0 3V-2",paper,4);
      return;
    case "medal":
      p.path("M-6 0L-12 15L-1 12L0 5L4 15L13 12L6 -2Z",clay);
      p.oval(0,-4,12,12,straw);p.oval(0,-4,8,8,ink);
      p.path("M0 -11L5 -4L0 3L-5 -4Z",paper);
  }
}
