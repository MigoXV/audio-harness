import { Button, CardAction, CardGrid, ResourceCard, SearchInput } from "@eacsu/mina-ui";
import { useId, useState, type ReactNode, type RefObject } from "react";
import { Link } from "react-router-dom";

import type { AudioWorkflowListItem, VoiceAgentListItem } from "../api/types";
import { ChoiceField } from "./ChoiceField";
import { RowDeleteMenu } from "./RowDeleteMenu";
import "./resourceGallery.css";

interface Props<T> {
  label: string;
  items: T[];
  loading: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  href: (item: T) => string;
  preview: (item: T) => ReactNode;
  versions: (item: T) => string;
  onDelete: (item: T) => Promise<void>;
  onError: (message: string) => void;
}

function ModifiedTime({ value }: { value: string }) {
  // SQLite 返回的无偏移时间为 UTC。
  const date = new Date(/(Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + "Z");
  return (
    <time dateTime={value} title={date.toLocaleString("zh-CN")}>
      {date.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" })} 更新
    </time>
  );
}

export function ResourceGallery<T extends AudioWorkflowListItem | VoiceAgentListItem>({
  items, label, loading, heading, href, preview, versions, onDelete, onError,
}: Props<T>) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("updated");
  const statusId = useId();
  const keyword = query.trim().toLowerCase();
  const results = items.filter(item =>
    [item.name, item.slug, item.description].some(value => value?.toLowerCase().includes(keyword))
  ).sort((a, b) => {
    const order = sort === "updated"
      ? b.updated_at.localeCompare(a.updated_at)
      : a.name.localeCompare(b.name, "zh-CN", { numeric: true });
    return order || a.id.localeCompare(b.id);
  });

  return (
    <section aria-label={label + "列表"} aria-busy={loading} className="resource-gallery">
      <div className="resource-filters">
        <SearchInput
          aria-label={"搜索" + label}
          placeholder="搜索名称、Slug 或描述"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        <ChoiceField
          label="排序"
          hideLabel
          value={sort}
          options={[{ value: "updated", label: "最近更新" }, { value: "name", label: "名称升序" }]}
          onValueChange={setSort}
        />
      </div>
      {results.length === 0 ? (
        <div role="status" className="empty-state">
          未找到匹配的{label}
          <Button variant="ghost" onClick={() => setQuery("")}>清空搜索</Button>
        </div>
      ) : (
        <CardGrid maxColumns={3} minCardWidth={304} gap={16}>
          {results.map(item => (
            <RowDeleteMenu
              key={item.id}
              name={item.name}
              listHeading={heading}
              onDelete={() => onDelete(item)}
              onError={onError}
              renderContextTrigger={dropdown => (
                <ResourceCard
                  role="group"
                  aria-label={item.name}
                  tabIndex={-1}
                  title={item.name}
                  actions={dropdown}
                  renderAction={title => (
                    <CardAction asChild>
                      <Link to={href(item)} aria-label={item.name} aria-describedby={statusId + item.id}>
                        {title}
                        <span id={statusId + item.id} className="resource-status" data-published={item.active_revision !== null}>
                          {item.active_revision === null ? "未发布" : "已发布"}
                        </span>
                      </Link>
                    </CardAction>
                  )}
                  description={[item.slug !== item.name && item.slug, item.description].filter(Boolean).join(" · ")}
                  footer={
                    <>
                      {preview(item)}
                      <div className="resource-details">
                        <span>{versions(item)}</span>
                        <ModifiedTime value={item.updated_at} />
                      </div>
                    </>
                  }
                />
              )}
            />
          ))}
        </CardGrid>
      )}
    </section>
  );
}
