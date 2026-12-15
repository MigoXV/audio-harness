import { Link } from "react-router-dom";
import { engineDetailHref } from "./engineLocation";

export function EngineDetailLink({ engineId }: { engineId: string | null | undefined }) {
  return engineId
    ? <Link className="mi-button mi-ghost engine-detail-link" to={engineDetailHref(engineId)}>查看引擎</Link>
    : <small>绑定引擎后可查看状态与复检。</small>;
}
