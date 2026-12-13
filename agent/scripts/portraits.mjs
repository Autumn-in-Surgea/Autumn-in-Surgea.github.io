// Run from the repository root, with sharp available on NODE_PATH.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";

const sharp = createRequire(import.meta.url)("sharp");
const output = "public/portraits";
await mkdir(output, { recursive: true });

// Single-character standees. Avatar crops use centre x, top and side in source pixels.
const portraits = {
  myoukin: ["华明瑾", 419, 0, 262],
  oriha: ["折葉", 467, 15, 264],
  batu: ["巴图", 508, 0, 198],
  linling: ["林霖铃", 531, 16, 276],
  eugene: ["尤金", 505, 0, 201],
  yuqian: ["夏雨前", 467, 6, 251],
  tangxu: ["唐栩", 511, 86, 266],
  eirin: ["艾琳·维恩", 451, 0, 250],
  sera: ["塞拉·维克", 504, 0, 244],
  mira: ["米拉", 511, 6, 278],
  mio: ["朝雾澪", 476, 5, 260],
};

for (const [id, [name, x, top, size]] of Object.entries(portraits)) {
  const image = sharp(`设定/立绘/${name}.png`);
  const { width, height, hasAlpha } = await image.metadata();
  if (width !== 1024 || height !== 1536 || !hasAlpha) {
    throw new Error(`${name} needs a transparent 1024 × 1536 portrait. Check the avatar crop before exporting.`);
  }
  const frame = { left: Math.round(x - size / 2), top, width: size, height: size };
  await image.clone().webp({ quality: 91, alphaQuality: 100 }).toFile(`${output}/${id}.webp`);
  await image.extract(frame).resize(192).webp({ quality: 90 }).toFile(`${output}/${id}-face.webp`);
}
