import { Field, Select, type SelectProps } from "@eacsu/mina-ui";
import type { ReactNode } from "react";

interface Props extends Omit<SelectProps, "value" | "label" | "onValueChange"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  description?: ReactNode;
  emptyLabel?: string;
  hideLabel?: boolean;
}

// Mina Select 用空字符串表示占位。可清空字段需要提供一个能再次选中的选项。
export function ChoiceField({
  label,
  description,
  hideLabel,
  emptyLabel,
  options,
  value,
  onValueChange,
  id,
  className,
  ...props
}: Props) {
  let empty = "__none__";
  while (options.some((item) => item.value === empty) || value === empty) empty += "_";
  const choices =
    value && !options.some((item) => item.value === value)
      ? [{ value, label: value + " · 当前不可用", disabled: true }, ...options]
      : options;
  return (
    <Field
      id={id}
      label={label}
      description={description}
      className={className}
      classNames={hideLabel ? { label: "sr-only" } : undefined}
      renderControl={(control) => (
        <Select
          {...props}
          {...control}
          surface="solid"
          options={emptyLabel ? [{ value: empty, label: emptyLabel }, ...choices] : choices}
          value={emptyLabel && !value ? empty : value}
          onValueChange={(next) => onValueChange(next === empty ? "" : next)}
        />
      )}
    />
  );
}
