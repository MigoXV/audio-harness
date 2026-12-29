import { useQuery } from "@tanstack/react-query";
import type { AudioHarnessApi, EngineAsset } from "../../api/types";

export function canListPrompts(engine?: EngineAsset) {
  return engine?.api === "aha_realtime_asr" || (engine?.api === "ux_speech" && Boolean(engine.details?.soft_prompt_base_url));
}

export function useSoftPrompts(api: AudioHarnessApi, engine?: EngineAsset) {
  return useQuery({
    queryKey: ["soft-prompts", engine?.id, engine?.revision],
    queryFn: ({ signal }) => api.listSoftPrompts(engine!.id, signal),
    enabled: Boolean(engine?.enabled && canListPrompts(engine)),
    retry: false,
    refetchOnMount: "always",
  });
}

export function validPromptId(id: string) {
  return id !== "." && id !== ".." && /^[^\s<>/\\\p{C}]+$/u.test(id) && new TextEncoder().encode(id).length <= 256;
}
