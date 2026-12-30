import { Button, Drawer, Dropdown, Group, TopBar } from "@eacsu/mina-ui";
import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";

import type { RuntimeOverview } from "../api/types";
import { AppBrand } from "./AppBrand";
import { WorkflowUiIcon } from "./WorkflowUiIcon";

const groups: ReadonlyArray<{ name: string; items: ReadonlyArray<readonly [string, string]> }> = [
  {
    name: "编排",
    items: [
      ["/audio-workflows", "语音工作流"],
      ["/voice-agents", "语音智能体"],
    ],
  },
  {
    name: "资源",
    items: [
      ["/engines", "推理引擎"],
      ["/agent-backends", "后端智能体"],
      ["/vectors", "向量检索"],
    ],
  },
  { name: "运行", items: [["/runtime", "接入与运行"]] },
];
const items = groups.flatMap((group) => group.items);
const resourceItems = items.slice(3, 5);

interface Props {
  overview: RuntimeOverview | null;
  failed: boolean;
  onRefresh: () => void;
}

function statusText(overview: RuntimeOverview | null, failed: boolean): string {
  if (failed || overview?.status === "unavailable") return "管理服务不可用";
  if (!overview) return "正在连接";
  return overview.status === "ready" ? "服务在线" : `服务在线 · ${overview.issues.length} 项待配置`;
}

export function ShellNavigation({ overview, failed, onRefresh }: Props) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = items.find(([path]) => pathname === path || pathname.startsWith(`${path}/`));
  const resourceActive = resourceItems.some(([path]) => path === current?.[0]);
  const state = failed || overview?.status === "unavailable" ? "error" : overview?.status === "ready" ? "healthy" : "warning";

  return (
    <TopBar
      sticky
      brand={<AppBrand />}
      navigation={
        <nav className="mi-topbar-links" aria-label="主导航">
          {items.slice(0, 3).map(([path, label]) => (
            <NavLink key={path} to={path}>
              {label}
            </NavLink>
          ))}
          <Dropdown
            label="资源"
            surface="solid"
            trigger={
              <Button variant="ghost" selected={resourceActive} aria-current={resourceActive || undefined}>
                资源
                <WorkflowUiIcon name="chevron" />
              </Button>
            }
            items={resourceItems.map(([path, label]) => ({
              id: path,
              label,
              icon: current?.[0] === path ? <WorkflowUiIcon name="check" /> : undefined,
              onSelect: () => navigate(path),
            }))}
          />
          <NavLink to="/runtime">运行</NavLink>
        </nav>
      }
      actions={
        <NavLink className="status-link" to="/runtime#access" aria-label={statusText(overview, failed)}>
          <span className={`health-dot ${state}`} aria-hidden="true" />
          <span>{statusText(overview, failed)}</span>
        </NavLink>
      }
      mobileNavigation={
        <>
          <Button variant="ghost" aria-label={`打开导航，当前${current?.[1] ?? "页面"}`} onClick={() => setMobileOpen(true)}>
            {current?.[1] ?? "导航"} <span aria-hidden="true">☰</span>
          </Button>
          <Drawer
            open={mobileOpen}
            onOpenChange={setMobileOpen}
            title="工作空间导航"
            closeLabel="关闭导航"
            description="选择要进入的功能区"
            footer={
              <>
                <span>{statusText(overview, failed)}</span>
                <Button onClick={onRefresh}>刷新</Button>
              </>
            }
          >
            <nav className="workspace-mobile-nav" aria-label="移动端主导航">
              {groups.map((group) => (
                <Group key={group.name} title={group.name}>
                  {group.items.map(([path, label]) => (
                    <NavLink to={path} key={path} onClick={() => setMobileOpen(false)}>
                      {label}
                    </NavLink>
                  ))}
                </Group>
              ))}
            </nav>
          </Drawer>
        </>
      }
    />
  );
}
