import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

/**
 * The path the router matched, as the reader sees it in the address bar:
 * with the site's base path in front.
 */
export function toAddress(path: string) {
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
}

type StatusPageProps = {
  /** The label above the title: the status code, or the kind of failure. */
  kicker: string;
  title: string;
  text: string;
  /** The address the reader asked for, read back to them (see toAddress). */
  address: string;
  /** The ways out, each one a list item. */
  actions: ReactNode;
  /** Announce the whole page when it replaces one that failed. */
  alert?: boolean;
  /** Document metadata, rendered first. */
  children?: ReactNode;
};

/**
 * A page that stands in for one that could not be shown (not found, failed
 * to load): it opens like an article, with a kicker, the title across seven
 * columns and a lede, then a title block that reads the address back, then
 * the ways out.
 */
export function StatusPage({
  kicker,
  title,
  text,
  address,
  actions,
  alert = false,
  children,
}: StatusPageProps) {
  const { t } = useTranslation();

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container status-page" role={alert ? "alert" : undefined}>
        {children}
        <div className="status-page-head grid">
          <div className="status-page-heading">
            <p className="section-eyebrow status-page-kicker">{kicker}</p>
            <h1 className="status-page-title">{title}</h1>
            <p className="status-page-text">{text}</p>
          </div>
        </div>
        <dl className="status-page-spec grid">
          <div className="status-page-spec-item">
            <dt>{t("ui.statusAddress")}</dt>
            <dd className="status-page-address">{address}</dd>
          </div>
        </dl>
        <ul className="status-page-actions">{actions}</ul>
      </div>
    </main>
  );
}
