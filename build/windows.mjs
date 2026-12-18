import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { withFocusFix } from "./webview-focus.mjs";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, { stdio: "inherit", ...options });
const windows = process.platform === "win32";
function npm(args) {
  const options = { cwd: "frontend" };
  if (windows) run("cmd.exe", ["/d", "/c", "npm.cmd", ...args], options);
  else run("npm", args, options);
}
mkdirSync("release", { recursive: true });
npm(["ci"]);
npm(["run", "build"]);
run("go", ["test", "-buildvcs=false", "./internal/..."]);
run("go", [
  "run",
  "github.com/akavel/rsrc@v0.10.2",
  "-arch",
  "amd64",
  "-manifest",
  "build/app.manifest",
  "-ico",
  "build/afterglow.ico",
  "-o",
  "app_windows_amd64.syso",
]);
withFocusFix((overlay) =>
  run(
    "go",
    [
      "build",
      "-overlay",
      overlay,
      "-buildvcs=false",
      "-tags",
      "production",
      "-trimpath",
      "-ldflags=-s -w -H windowsgui",
      "-o",
      "release/Afterglow.exe",
      ".",
    ],
    {
      env: {
        ...process.env,
        GOOS: "windows",
        GOARCH: "amd64",
        CGO_ENABLED: "0",
      },
    },
  ),
);
run(process.env.MAKENSIS || "makensis", [
  windows ? "/INPUTCHARSET" : "-INPUTCHARSET",
  "UTF8",
  "build/installer.nsi",
]);
