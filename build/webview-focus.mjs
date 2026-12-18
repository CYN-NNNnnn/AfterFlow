import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// go-webview2 exits the process on every MoveFocus error. When a native
// file dialog returns to WebView2, focus can temporarily reject the transfer.
// Scope this workaround to that call and HRESULT, never the global handler.
export function withFocusFix(build) {
  const mod = JSON.parse(
    execFileSync(
      "go",
      ["mod", "download", "-json", "github.com/wailsapp/go-webview2"],
      {
        encoding: "utf8",
      },
    ),
  );
  const original = join(mod.Dir, "pkg", "edge", "chromium.go");
  const source = readFileSync(original, "utf8").replaceAll("\r\n", "\n");
  const call =
    "err := e.controller.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)";
  const target = `func (e *Chromium) Focus() {\n\t${call}\n\tif err != nil {`;
  if (mod.Version !== "v1.0.22" || !source.includes(target)) {
    throw new Error(
      "Review WebView2 Focus() and retest native file dialogs before updating this workaround.",
    );
  }
  const patched = source.replace(
    target,
    `func (e *Chromium) Focus() {
	${call}
	if code, ok := err.(syscall.Errno); ok && uint32(code) == 0x80070057 { // E_INVALIDARG
		return
	}
	if err != nil {`,
  );
  // Use a Go build overlay so other apps and the shared module cache are unaffected.
  const dir = mkdtempSync(join(tmpdir(), "afterglow-focus-"));
  try {
    const replacement = join(dir, "chromium.go");
    const overlay = join(dir, "overlay.json");
    writeFileSync(replacement, patched);
    writeFileSync(
      overlay,
      JSON.stringify({ Replace: { [original]: replacement } }),
    );
    build(overlay);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
