import { fireEvent, screen, within } from "@testing-library/react";

export function openChoices(trigger: HTMLElement) {
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  return within(screen.getByRole("listbox"));
}

export function choose(trigger: HTMLElement, name: string | RegExp) {
  const option = openChoices(trigger).getByRole("option", { name });
  fireEvent.keyDown(option, { key: "Enter" });
}
