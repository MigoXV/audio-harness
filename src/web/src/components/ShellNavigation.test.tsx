import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { THEME_STORAGE_KEY } from "../styles/themePreference";
import { ShellNavigation } from "./ShellNavigation";
import { WorkspaceTheme } from "./WorkspaceTheme";

function navigation(path: string) {
  render(<WorkspaceTheme><MemoryRouter initialEntries={[path]}>
    <ShellNavigation overview={null} failed={false} onRefresh={vi.fn()} />
  </MemoryRouter></WorkspaceTheme>);
  return within(screen.getByRole("navigation", { name: "主导航" }));
}

describe("workspace navigation", () => {
  it("follows the system with Shift+F10 and restores the last explicit theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "vallum");
    vi.stubGlobal("matchMedia", (media: string) => ({
      matches: media === "(prefers-color-scheme: dark)", addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    try {
      navigation("/runtime");
      const toggle = screen.getByRole("button", { name: /主题偏好/ });
      fireEvent.keyDown(toggle, { key: "F10", shiftKey: true });
      expect(document.documentElement.dataset.theme).toBe("abyssus");
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system:vallum");
      fireEvent.contextMenu(toggle);
      expect(document.documentElement.dataset.theme).toBe("vallum");
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("vallum");
    } finally {
      vi.unstubAllGlobals();
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    }
  });

  it.each([
    ["/audio-workflows/wf-1", "语音工作流", "语音工作流", "/audio-workflows"],
    ["/voice-agents/agent-1/build", "语音智能体", "语音智能体", "/voice-agents"],
    ["/engines", "推理引擎", "推理引擎", "/engines"],
    ["/engines/engine-1", "推理引擎", "推理引擎", "/engines"],
    ["/runtime", "运行", "接入与运行", "/runtime"],
  ])("marks the current module on %s", (path, desktopLabel, mobileLabel, href) => {
    const nav = navigation(path);
    expect(screen.queryByRole("button", { name: "刷新" })).toBeNull();
    expect(nav.getByRole("link", { name: desktopLabel })).toHaveAttribute("aria-current", "page");
    expect(nav.getAllByRole("link").map(link => link.textContent)).toEqual(["语音工作流", "语音智能体", "推理引擎", "运行"]);
    expect(nav.getByRole("link", { name: "运行" })).toHaveAttribute("href", "/runtime");
    fireEvent.click(screen.getByRole("button", { name: "打开导航，当前" + mobileLabel }));
    const drawer = within(screen.getByRole("navigation", { name: "移动端主导航" }));
    const link = drawer.getByRole("link", { name: mobileLabel });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(link).toHaveAttribute("href", href);
  });

  it.each([["/vectors", "向量检索"], ["/agent-backends", "后端智能体"]])("marks resource %s and closes its menu with Escape", async (path, name) => {
    const trigger = navigation(path).getByRole("button", { name: "资源" });
    expect(trigger).toHaveAttribute("aria-current", "true");
    fireEvent.keyDown(trigger, { key: "Enter" });
    const item = screen.getByRole("menuitem", { name });
    expect(screen.getAllByRole("menuitem").map(option => option.textContent)).toEqual(["后端智能体", "向量检索"]);
    fireEvent.keyDown(item, { key: "Escape" });
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes resources after a selection or an outside click", async () => {
    const nav = navigation("/audio-workflows");
    const trigger = nav.getByRole("button", { name: "资源" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "后端智能体" }));
    expect(trigger).toHaveAttribute("aria-current", "true");
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.keyDown(trigger, { key: "Enter" });
    await waitFor(() => expect(screen.getAllByRole("menuitem")[0]).toHaveFocus());
    fireEvent.pointerDown(nav.getByRole("link", { name: "运行" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
