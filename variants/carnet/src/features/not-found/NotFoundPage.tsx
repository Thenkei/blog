import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { PostLocale } from "../posts/content";
import { PageMeta } from "../../shared/seo/PageMeta";
import { ShellIcon } from "../../shared/components/ShellIcon";

type NotFoundPageProps = {
  locale: PostLocale;
  /** The requested path, kept as the canonical so the miss is not indexed elsewhere. */
  path: string;
};

export function NotFoundPage({ locale, path }: NotFoundPageProps) {
  const { t } = useTranslation();
  // The address as the reader typed it, under the site's base path.
  const address = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container status-page">
        <PageMeta
          title={t("ui.notFoundTitle")}
          description={t("ui.notFoundText")}
          path={path}
          type="website"
          indexable={false}
        />
        <div className="status-page-margin">
          <p className="label">404</p>
          <p className="readout status-page-address">{address}</p>
        </div>
        <div className="status-page-main">
          <h1 className="status-page-title">{t("ui.notFoundTitle")}</h1>
          <p className="status-page-text">{t("ui.notFoundText")}</p>
          <ul className="status-page-actions">
            <li>
              <Link className="shell-action" to={`/${locale}`}>
                <span>{t("ui.notFoundHome")}</span>
                <ShellIcon name="arrow-right" />
              </Link>
            </li>
            <li>
              <Link className="shell-action" to={`/${locale}/topics`}>
                <span>{t("ui.allTopics")}</span>
                <ShellIcon name="arrow-right" />
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </main>
  );
}
