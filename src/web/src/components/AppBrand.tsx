import { NavLink } from "react-router-dom";

export function AppBrand() {
  return <NavLink className="brand" to="/audio-workflows" aria-label="Audio Harness 首页">
    <span className="brand-mark" aria-hidden="true" />
    <strong aria-hidden="true">Audio Harness</strong>
  </NavLink>;
}
