import { Button, ConfirmDialog } from "@eacsu/mina-ui";
import { useState } from "react";

import { ChoiceField } from "./ChoiceField";

const TEMPLATES = [
  {
    id: "assistant",
    name: "通用语音助手",
    instructions: "你是一个可靠、简洁的语音智能体。先直接回答用户的问题；需要澄清时只提出一个具体问题。不要主动讨论系统配置或内部实现。",
  },
] as const;

interface Props {
  currentInstructions: string;
  onApply: (instructions: string) => void;
}

export function VoiceAgentPromptTemplates({ currentInstructions, onApply }: Props) {
  const [selected, setSelected] = useState(TEMPLATES[0].id);
  const [confirm, setConfirm] = useState(false);
  const apply = () => onApply(TEMPLATES.find(item => item.id === selected)!.instructions);
  return (
    <div className="tag-editor full-span">
      <ChoiceField
        label="提示词模板"
        value={selected}
        options={TEMPLATES.map((item) => ({ value: item.id, label: item.name }))}
        onValueChange={(next) => setSelected(next as typeof selected)}
      />
      <Button onClick={() => (currentInstructions.trim() ? setConfirm(true) : apply())}>应用模板</Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="替换系统指令？"
        description="当前系统指令不为空，确认使用模板替换吗？"
        onConfirm={apply}
        confirmLabel="替换"
      />
    </div>
  );
}
