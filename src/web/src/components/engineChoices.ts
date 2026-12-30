import type { SelectOption } from "@eacsu/mina-ui";
import type { EngineAsset } from "../api/types";

export function engineChoices(available: readonly EngineAsset[], all: readonly EngineAsset[], selected?: string | null) {
  const options: SelectOption[] = available.map(engine => ({ value: engine.id, label: engine.name + " · " + engine.status }));
  if (selected && !available.some(engine => engine.id === selected)) {
    const name = all.find(engine => engine.id === selected)?.name ?? selected;
    options.unshift({ value: selected, label: name + " · 当前不可用", disabled: true });
  }
  return options;
}
