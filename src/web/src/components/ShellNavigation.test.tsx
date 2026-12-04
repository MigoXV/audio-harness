import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { ShellNavigation } from "./ShellNavigation";

describe("workspace navigation", () => {
  it.each([
    ["/audio-workflows/wf-1", "语音工作流", "语音工作流", "/audio-workflows"],
    ["/voice-agents/agent-1/build", "语音智能体", "语音智能体", "/voice-agents"],
    ["/engines", "推理引擎", "推理引擎", "/engines"],
    ["/engines/engine-1", "推理引擎", "推理引擎", "/engines"],
    ["/runtime", "运行", "接入与运行", "/runtime"],
  ])("marks the current module on %s", (path, desktopLabel, mobileLabel, href) => {
    render(<MemoryRouter initialEntries={[path]}><ShellNavigation overview={null} failed={false} onRefresh={vi.fn()} /></MemoryRouter>);
    const nav = screen.getByRole("navigation", { name: "主导航" });
    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("button", { name: "刷新" })).toBeNull();
    expect(within(nav).getByRole("link", { name: desktopLabel })).toHaveAttribute("aria-current", "page");
    const mobileLink = header.querySelector(".mobile-current-link");
    expect(mobileLink).toHaveTextContent(mobileLabel);
    expect(mobileLink).toHaveAttribute("aria-current", "page");
    expect(mobileLink).toHaveAttribute("href", href);
    expect([...nav.querySelectorAll(".navigation-group-link")].map((link) => link.textContent)).toEqual(["语音工作流", "语音智能体", "推理引擎", "运行"]);
    expect(within(nav).getByRole("link", { name: "运行" })).toHaveAttribute("href", "/runtime");
  });

  it.each([["/vectors", "向量检索"], ["/agent-backends", "后端智能体"]])("marks resource %s and closes its menu with Escape", (path, name) => {
    render(<MemoryRouter initialEntries={[path]}><ShellNavigation overview={null} failed={false} onRefresh={vi.fn()} /></MemoryRouter>);
    const menu = document.querySelector<HTMLDetailsElement>(".navigation-resources")!;
    expect(menu).toHaveClass("active");
    expect(menu.querySelector("summary")).toHaveTextContent(/^资源$/);
    expect(menu.querySelector("summary .workflow-ui-icon")).toHaveAttribute("aria-hidden", "true");
    expect(menu.querySelector("summary")).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("banner").querySelector(".mobile-current-link")).toHaveTextContent(name);
    expect([...menu.querySelectorAll("a")].map((link) => link.textContent)).toEqual(["后端智能体", "向量检索"]);
    menu.open = true;
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(menu.open).toBe(false);
    expect(menu.querySelector("summary")).toHaveFocus();
    expect(within(menu).getByRole("link", { name, hidden: true })).toHaveAttribute("aria-current", "page");
  });

  it("closes resources after a selection or an outside click", () => {
    render(<MemoryRouter initialEntries={["/audio-workflows"]}><ShellNavigation overview={null} failed={false} onRefresh={vi.fn()} /></MemoryRouter>);
    const menu = document.querySelector<HTMLDetailsElement>(".navigation-resources")!;
    menu.open = true;
    fireEvent.click(within(menu).getByRole("link", { name: "后端智能体" }));
    expect(menu.open).toBe(false);
    expect(menu.querySelector("summary")).toHaveAttribute("aria-current", "true");
    menu.open = true;
    fireEvent.pointerDown(screen.getByRole("button", { name: /切换到/ }));
    expect(menu.open).toBe(false);
    menu.open = true;
    fireEvent.pointerDown(within(screen.getByRole("navigation", { name: "主导航" })).getByRole("link", { name: "运行" }));
    expect(menu.open).toBe(false);
  });
});
