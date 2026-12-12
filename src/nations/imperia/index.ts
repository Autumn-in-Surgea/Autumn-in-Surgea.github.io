import emblem from "./logo.png";
import portrait from "./portrait.png";
import { type NationPack } from "../types";

export const nation = {
  id: "imperia",
  name: "帝国",
  english: "Imperia",
  capital: "中京",
  color: "#6442dc",
  boardColor: "#6442dc",
  lightColor: "#d9d0ff",
  description: "中央大陆的旧日秩序。",
  images: { emblem, portrait },
  modelSet: "imperia",
  terrainVariant: "imperia" as const,
  opening: {
    technologies: ["organization"],
    unit: "warrior",
    stars: 5,
    cityLevel: 1,
    fairDeposit: { terrain: "plain", resource: "fruit", count: 2 },
  },
  notices: {
    opening: { title: "帝国开局", message: "从中京出发。已掌握组织，可采集领内水果发展首都。" },
    firstContact: { title: "初次接触", message: "帝国仍以中央大陆的旧制度维持各地联系。" },
  },
} satisfies NationPack;
