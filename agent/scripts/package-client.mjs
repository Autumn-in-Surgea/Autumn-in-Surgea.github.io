// Build only from the production bundle. Nothing from the repository, the
// test workspace, dependencies or developer profiles enters the app.
import { packager } from "@electron/packager";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import meta from "../../package.json" with { type: "json" };

const build = path.resolve("artifacts/client");
const temp = await mkdtemp(path.join(tmpdir(), "surgea-"));
const dir = path.join(temp, "app");
const name = "AutumnInSurgea";
const electronVersion = "45.8.2";
const targets = ["linux-x64", "win32-x64", "darwin-arm64", "darwin-x64"];
const flags = process.argv.slice(2);
const requested = flags.includes("--all") ? targets
  : flags.filter(f => !f.startsWith("--"));
if (!requested.length) requested.push(process.platform + "-" + process.arch);

async function prepare() {
  await mkdir(build, { recursive: true });
  await cp("dist", path.join(dir, "dist"), { recursive: true });
  await cp("src/client/desktop", dir, { recursive: true, filter: src => !path.extname(src) || src.endsWith(".cjs") });
  await writeFile(path.join(dir, "package.json"), JSON.stringify({
    name: meta.name, productName: "西陆经略", version: meta.version, main: "main.cjs",
  }));
  // Store the shipped PNG artwork in each platform's icon container.
  const ico = Buffer.alloc(38);
  ico.writeUInt16LE(1, 2);
  ico.writeUInt16LE(2, 4);
  const small = await readFile("public/icons/surgea-maple-favicon-32.png");
  const large = await readFile("public/icons/surgea-maple-app-192.png");
  for (const [i, size, bytes, offset] of [[6, 32, small.length, 38], [22, 192, large.length, 38 + small.length]]) {
    ico[i] = ico[i + 1] = size;
    ico.writeUInt16LE(1, i + 4);
    ico.writeUInt16LE(32, i + 6);
    ico.writeUInt32LE(bytes, i + 8);
    ico.writeUInt32LE(offset, i + 12);
  }
  await writeFile(path.join(temp, "icon.ico"), Buffer.concat([ico, small, large]));
  const mac = await readFile("public/icons/surgea-maple-app-512.png");
  const header = Buffer.alloc(16);
  header.write("icns");
  header.writeUInt32BE(mac.length + 16, 4);
  header.write("ic09", 8);
  header.writeUInt32BE(mac.length + 8, 12);
  await writeFile(path.join(temp, "icon.icns"), Buffer.concat([header, mac]));
}

try {
  await prepare();
  for (const target of requested) {
    if (!/^(linux|win32|darwin)-(x64|arm64)$/.test(target)) throw new Error("Unsupported target " + target);
    const [platform, arch] = target.split("-");
    const [output] = await packager({
      name, platform, arch, electronVersion, dir, out: build, asar: true, prune: false,
      icon: platform === "linux" ? undefined : path.join(temp, "icon"),
      overwrite: true, appVersion: meta.version, appBundleId: "io.github.autumninsurgea.game",
      win32metadata: { CompanyName: "Autumn in Surgea", ProductName: "西陆经略", FileDescription: "Autumn in Surgea" },
      extendInfo: { CFBundleDisplayName: "西陆经略", LSApplicationCategoryType: "public.app-category.strategy-games" },
    });
    if (platform === "darwin") {
      const bundle = path.join(output, name + ".app");
      if (process.platform === "darwin") execFileSync("codesign", ["--force", "--deep", "--sign", "-", bundle]);
      else if (process.env.RCODESIGN) execFileSync(process.env.RCODESIGN, ["sign", bundle], { stdio: "inherit" });
      else console.warn("macOS 构建未签名。在 macOS 上重新构建，或设置 RCODESIGN 生成本地自签名。");
    }
    if (flags.includes("--zip")) {
      const archive = path.join(build, name + "-" + target + ".zip");
      await rm(archive, { force: true });
      if (process.platform === "win32") {
        execFileSync("tar.exe", ["-a", "-c", "-f", archive, path.basename(output)], { cwd: build });
      } else {
        execFileSync("zip", ["-qry", "-4", archive, path.basename(output)], { cwd: build });
      }
      console.log(archive);
    } else console.log(output);
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
