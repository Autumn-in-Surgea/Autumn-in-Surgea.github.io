// Source drawings for the in-game seals and installation icons.
// To rasterize locally use node with sharp available on NODE_PATH.
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1024" height="1024">${body}</svg>`);
const bake = (file, size, body) => sharp(svg(body)).resize(size,size).png({palette:true, quality:100}).toFile(file);

const gold = "#ffdb88";
const motifs = {
  imperia: ["#5738bc", `<path d="M50 17 57 27 50 34 43 27Z" fill="${gold}"/><path d="M50 32Q44 40 18 36L28 45H72L82 36Q56 40 50 32ZM32 49H40V64H32ZM60 49H68V64H60ZM46 49H54V64H46ZM27 67H73L77 74H23Z"/>`],
  determia: ["#126bb5", `<path d="M50 19 76 34V65L50 80 24 65V34ZM24 34 50 49 76 34M50 80V49" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path fill="${gold}" d="M50 28 61 35 50 41 39 35Z"/>`],
  nosta: ["#a85d0d", `<path d="M50 17 64 38H57L70 54H62L78 69H55V78H45V69H22L38 54H30L43 38H36Z"/><path d="M31 23 34 29 40 32 34 35 31 42 28 35 22 32 28 29ZM69 23 72 29 78 32 72 35 69 42 66 35 60 32 66 29Z" fill="${gold}"/>`],
  ida: ["#c1263c", `<path d="M50 77C33 76 23 63 26 45Q31 51 38 52Q31 39 50 20Q52 36 63 40Q69 43 68 51Q74 49 77 41Q82 69 56 77Q64 61 50 50Q36 63 50 77Z"/>`],
  rina: ["#007d75", `<path d="M50 18Q49 36 30 49H50ZM55 24V49H72ZM24 54H77L66 65Q53 58 43 65L38 66Z"/><path d="M22 72Q30 77 44 71T64 71Q74 75 79 70" stroke="${gold}" stroke-width="6" fill="none" stroke-linecap="round"/>`],
};
for (const [id, [paint, motif]] of Object.entries(motifs)) {
  await bake(`src/nations/${id}/logo.png`,192,`
    <path fill="#27324a" d="M50 0 96 18 91 65 76 82 50 100 24 82 9 65 4 18Z"/>
    <path fill="${paint}" stroke="${gold}" stroke-width="4" d="M50 5 91 21 86 63 73 78 50 94 27 78 14 63 9 21Z"/>
    <path fill="#14263d" opacity=".16" d="M50 8V91L84 63 88 23Z"/>
    <g fill="#fff7de">${motif}</g>`);
}

const crest = `<rect width="100" height="100" fill="#142f4d"/>
  <circle cx="50" cy="50" r="41" fill="#1f4464" stroke="#dba457" stroke-width="2"/>
  <path fill="#ffc667" d="M50 16A25 25 0 0 0 25 41H75A25 25 0 0 0 50 16Z"/>
  <path fill="#142f4d" d="M50 22Q42 36 12 32L24 49H76L88 32Q58 36 50 22Z"/>
  <path fill="#ffeed1" d="M50 29Q42 40 13 36L24 45H76L87 36Q58 40 50 29ZM29 48H37V62H29ZM63 48H71V62H63ZM46 48H54V61H46ZM24 65H76L81 71H19Z"/>
  <path fill="none" stroke="#ffcb75" stroke-width="4" stroke-linecap="round" d="M31 78Q40 82 50 78T69 78"/>`;
for (const [key, size] of [["app",192],["app",512],["app-maskable",512],["apple-touch",180],["favicon",32]]) {
  const body = key === "app-maskable"
    ? `<rect width="100" height="100" fill="#142f4d"/><g transform="translate(6 6)scale(.88)">${crest}</g>`
    : crest;
  await bake(`public/icons/surgea-harbour-${key}-${size}.png`,size,body);
}
