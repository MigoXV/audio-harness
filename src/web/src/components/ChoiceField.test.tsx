import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { choose, openChoices } from "../test/select";
import { ChoiceField } from "./ChoiceField";
import { WorkspaceTheme } from "./WorkspaceTheme";

it("keeps missing bindings visible and distinguishes clearing from a real resource ID", () => {
  const onValueChange = vi.fn();
  render(
    <WorkspaceTheme>
      <ChoiceField
        label="引擎"
        emptyLabel="未绑定"
        value="removed"
        options={[{ value: "__none__", label: "保留名称" }]}
        onValueChange={onValueChange}
      />
    </WorkspaceTheme>,
  );
  const trigger = screen.getByRole("combobox", { name: "引擎" });
  expect(trigger).toHaveTextContent("removed · 当前不可用");
  const choices = openChoices(trigger);
  expect(choices.getByRole("option", { name: /当前不可用/ })).toHaveAttribute("aria-disabled", "true");
  expect(onValueChange).not.toHaveBeenCalled();
  fireEvent.keyDown(choices.getByRole("option", { name: "未绑定" }), { key: "Enter" });
  expect(onValueChange).toHaveBeenCalledWith("");
  choose(trigger, "保留名称");
  expect(onValueChange).toHaveBeenLastCalledWith("__none__");
});
