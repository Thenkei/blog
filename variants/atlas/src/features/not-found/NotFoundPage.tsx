import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { PostLocale } from "../posts/content";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { OffCourseFigure } from "../../shared/components/OffCourseFigure";
import { typesetText } from "../posts/typesetText";
import { PageMeta } from "../../shared/seo/PageMeta";

type NotFoundPageProps = {
  locale: PostLocale;
  /** The requested path, kept as the canonical so the miss is not indexed elsewhere. */
  path: string;
};

export function NotFoundPage({ locale, path }: NotFoundPageProps) {
  const { t } = useTranslation();

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container notice-page">
        <PageMeta
          title={t("ui.notFoundTitle")}
          description={t("ui.notFoundText")}
          path={path}
          type="website"
          indexable={false}
        />
        <div className="notice-body">
          <p className="section-eyebrow">404</p>
          <h1>{typesetText(t("ui.notFoundTitle"), locale)}</h1>
          <p className="notice-text">{typesetText(t("ui.notFoundText"), locale)}</p>
          <div className="notice-actions">
            <Link className="text-action" to={`/${locale}`}>
              {typesetText(t("ui.notFoundHome"), locale)}
              <ArrowIcon />
            </Link>
            <Link className="text-action" to={`/${locale}/topics`}>
              {typesetText(t("ui.allTopics"), locale)}
              <ArrowIcon />
            </Link>
          </div>
        </div>
        <OffCourseFigure variant="lost" />
      </div>
    </main>
  );
}
