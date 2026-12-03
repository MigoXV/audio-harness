import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import "./buildObjectHeader.css";

interface Props {
  name: string;
  nameHref?: string;
  slug: string;
  backHref: string;
  backLabel: string;
  navigation?: ReactNode;
  status: ReactNode;
  action?: ReactNode;
  notices?: ReactNode;
}

export function BuildObjectHeader({ name, nameHref, slug, backHref, backLabel, navigation, status, action, notices }: Props) {
  const inlineActions = navigation == null;
  const actions = <div className="build-object-status">{status}{action}</div>;
  return <header className={`build-object-header${inlineActions ? " build-object-header-inline" : ""}`}>
    <div className="build-object-identity">
      <Link to={backHref}>‹ {backLabel}</Link>
      <h1 title={name}>{nameHref ? <Link to={nameHref}>{name}</Link> : name}</h1>
      <code title={slug}>{slug}</code>
    </div>
    {inlineActions ? actions : <div className="build-object-phases">{navigation}{actions}</div>}
    {notices && <div className="build-object-notices">{notices}</div>}
  </header>;
}
