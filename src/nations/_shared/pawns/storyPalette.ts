import type { HeroId } from "../../../game/types";

// The names of the colours match the regular uniforms. Only the plinth and
// insignia carry owner paint, so the clothes keep their identity at sea.
export const storyPalette = {
  myoukin: {
    hair: "#eadffc", root: "#9984bd", gleam: "#fffafe",
    iris: "#7541b7", light: "#e8aeff", slope: 1,
    shade: "#2c2b60", trim: "#ffdb83", scarf: "#fbf4ff",
  },
  oriha: {
    hair: "#c99176", root: "#895449", gleam: "#ffe2c7",
    iris: "#353044", light: "#9ca4bb", slope: 4,
    shade: "#2c2536", trim: "#fff2ea", scarf: "#802840",
  },
  batu: {
    hair: "#524045", root: "#231d29", gleam: "#a79b8e",
    iris: "#623e24", light: "#c98040", slope: -20,
    shade: "#233e34", trim: "#c89b50", scarf: "#413033",
  },
  linling: {
    hair: "#242036", root: "#120e21", gleam: "#686695",
    iris: "#996527", light: "#ffe690", slope: -5,
    shade: "#bc8253", trim: "#fbd294", scarf: "#748454",
  },
  eugene: {
    hair: "#654748", root: "#382534", gleam: "#b98774",
    iris: "#477c9c", light: "#97f4f8", slope: 5,
    shade: "#402844", trim: "#f9c44a", scarf: "#952838",
  },
  yuqian: {
    hair: "#453742", root: "#231d2b", gleam: "#927888",
    iris: "#644850", light: "#bd9490", slope: 12,
    shade: "#263c63", trim: "#d6a24c", scarf: "#d3dfeb",
  },
  tangxu: {
    hair: "#d69551", root: "#8e4636", gleam: "#ffdf94",
    iris: "#438977", light: "#c9f2bb", slope: -10,
    shade: "#b4152f", trim: "#ffc443", scarf: "#fff2dd",
  },
  eirin: {
    hair: "#bd8e78", root: "#884843", gleam: "#ffdbaf",
    iris: "#567fb7", light: "#bfebff", slope: 6,
    shade: "#195544", trim: "#ffe8a1", scarf: "#972537",
  },
  sera: {
    hair: "#bec7d7", root: "#757392", gleam: "#faffff",
    iris: "#40a7b3", light: "#a1f5ef", slope: -7,
    shade: "#393744", trim: "#bec4d3", scarf: "#75c4c6",
  },
  mira: {
    hair: "#672f3a", root: "#3a2133", gleam: "#ed8c67",
    iris: "#e17012", light: "#ffde4a", slope: 3,
    shade: "#39345e", trim: "#d1a461", scarf: "#f98866",
  },
  mio: {
    hair: "#20233a", root: "#101427", gleam: "#5b6d9b",
    iris: "#127a83", light: "#5ae2ca", slope: 1,
    shade: "#34325a", trim: "#e5c484", scarf: "#afbde0",
  },
} satisfies Record<HeroId, {
  hair: string; root: string; gleam: string;
  iris: string; light: string; slope: number;
  shade: string; trim: string; scarf: string;
}>;
