// Run from the repository root, with sharp available on NODE_PATH.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";

const sharp = createRequire(import.meta.url)("sharp");
const output = "public/portraits";
await mkdir(output, { recursive: true });

// Face centres on a 480 × 320 proof sheet, followed by the crop width.
const sheets = {
  myoukin: ["华明瑾", 90, 46, 74],
  oriha: ["折葉", 88, 46, 69],
  batu: ["巴图", 93, 39, 71],
  linling: ["林霖铃", 95, 56, 75],
  eugene: ["尤金", 91, 40, 72],
  yuqian: ["夏雨前", 94, 38, 70],
  tangxu: ["唐栩", 95, 55, 80],
  eirin: ["艾琳·维恩", 102, 44, 73],
  sera: ["塞拉·维克", 100, 44, 76],
  mira: ["米拉", 91, 45, 75],
  mio: ["朝雾澪", 92, 43, 77],
};

for (const [id, [name,x,y,span]] of Object.entries(sheets)) {
  const original = sharp(`设定/角色设定图/${name}.png`);
  const { width, height } = await original.metadata();
  const size = Math.round(span * width / 480);
  const frame = {
    left: Math.round(x * width / 480 - size / 2),
    top: Math.max(0, Math.round(y * height / 320 - size / 2)),
    width: size, height: size,
  };
  await original.clone().webp({ quality: 91 }).toFile(`${output}/${id}.webp`);
  await original.extract(frame).resize(192).webp({ quality: 90 }).toFile(`${output}/${id}-face.webp`);
}

await sharp("设定/立绘/夏雨前.png").webp({ quality: 91 }).toFile(`${output}/yuqian-standing.webp`);
