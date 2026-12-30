// One offline Activity, packaged with the standard JDK and Android SDK.
// No Gradle daemon, remote page, third-party mobile runtime or project copy.
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import meta from "../../package.json" with { type: "json" };

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
  (process.platform === "darwin" ? path.join(homedir(), "Library/Android/sdk") :
   process.platform === "win32" ? path.join(process.env.LOCALAPPDATA, "Android/Sdk") : path.join(homedir(), "Android/Sdk"));
const newest = async (base, pattern) => (await readdir(base).catch(() => []))
  .filter(item => pattern.test(item)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
const buildTools = await newest(path.join(sdk, "build-tools"), /^\d+\.\d+\.\d+$/);
const platform = await newest(path.join(sdk, "platforms"), /^android-\d+$/);
if (!platform || Number(platform.split("-")[1]) < 35 || !buildTools || parseInt(buildTools) < 35)
  throw new Error("请将 ANDROID_HOME 指向含 Android 35 或更高版本平台及 Build Tools 的 SDK。");

const tools = path.join(sdk, "build-tools", buildTools);
const javaLib = path.join(sdk, "platforms", platform, "android.jar");
const out = path.resolve("artifacts/client");
const source = path.resolve("src/client/android");
const apk = path.join(out, "AutumnInSurgea-android.apk");
const key = path.join(out, ".signing", "debug.jks");
const dir = await mkdtemp(path.join(tmpdir(), "surgea-apk-"));
function run(program, ...args) {
  const windows = process.platform === "win32";
  if (windows && (program === "d8" || program === "apksigner")) {
    // Avoid cmd.exe splitting paths containing spaces or special characters.
    const entry = program === "d8" ? "com.android.tools.r8.D8" : "com.android.apksigner.ApkSignerTool";
    args.unshift("-classpath", path.join(tools, "lib", program + ".jar"), entry);
    program = "java";
  }
  const sdkTool = ["d8", "aapt2", "apksigner", "zipalign"].includes(program);
  const executable = sdkTool ? path.join(tools, program + (windows ? ".exe" : "")) : program;
  execFileSync(executable, args, { cwd: dir, stdio: "inherit" });
}
try {
  await Promise.all(["classes", "dex", "res/drawable-nodpi"].map(s => mkdir(path.join(dir, s), { recursive: true })));
  await mkdir(path.dirname(key), { recursive: true });
  await cp("public/icons/surgea-maple-app-512.png", path.join(dir, "res/drawable-nodpi/maple.png"));
  // The bridge and its script tag belong only to the APK, even if dist is a symlink.
  await cp("dist", path.join(dir, "assets"), { recursive: true, dereference: true });
  await cp(path.join(source, "android.js"), path.join(dir, "assets/android.js"));
  const index = path.join(dir, "assets/index.html");
  await writeFile(index, (await readFile(index, "utf8")).replace("<head>", '<head><script src="./android.js"></script>'));
  const [major, minor, patch] = meta.version.split(".").map(Number);
  run("aapt2", "compile", "--dir", "res", "-o", "resources.zip");
  run("aapt2", "link", "-o", "app.apk", ...(process.argv.includes("--inspect") ? ["--debug-mode"] : []), "--manifest", path.join(source, "AndroidManifest.xml"),
    "--min-sdk-version", "28", "--target-sdk-version", "35", "--version-name", meta.version,
    "--version-code", String(major * 1000000 + minor * 1000 + patch + 1),
    "-I", javaLib, "-A", "assets", "resources.zip");
  run("javac", "-encoding", "UTF-8", "--release", "11", "-classpath", javaLib, "-d", "classes",
    path.join(source, "GameActivity.java"), path.join(source, "Records.java"));
  run("jar", "cf", "classes.jar", "-C", "classes", ".");
  run("d8", "--min-api", "28", "--lib", javaLib, "--output", "dex", "classes.jar");
  run("jar", "uf", "app.apk", "-C", "dex", "classes.dex");
  run("zipalign", "-f", "4", "app.apk", "aligned.apk");
  // Local debug signature only. Never include a production signing key.
  if (!existsSync(key)) run("keytool", "-genkeypair", "-keystore", key, "-storetype", "JKS",
    "-alias", "androiddebugkey", "-storepass", "android", "-keypass", "android", "-keyalg", "RSA",
    "-keysize", "2048", "-validity", "10000", "-dname", "CN=Android Debug,O=Android,C=US");
  run("apksigner", "sign", "--ks", key, "--ks-pass", "pass:android", "--v4-signing-enabled", "false",
    "--out", apk, "aligned.apk");
  run("apksigner", "verify", "--verbose", apk);
  run("zipalign", "-c", "4", apk);
  console.log(apk);
} finally {
  await rm(dir, { recursive: true, force: true });
}
