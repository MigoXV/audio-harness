import "./workflowUiIcon.css";

const sizes = { play: 16, search: 16, plus: 18, template: 18, sliders: 18, check: 18, close: 28, chevron: 12, "fit-view": 14.3, "picker-close": 36 };

export function WorkflowUiIcon({ name }: { name: keyof typeof sizes }) {
  return <span className="workflow-ui-icon" aria-hidden="true" style={{ width: sizes[name], height: sizes[name], maskImage: `url(/workflow-ui/${name}.svg)` }} />;
}
