import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { PostLocale } from "../posts/content";
import { PageMeta } from "../../shared/seo/PageMeta";
import { LinkArrow, ShellPageHead, ShellTrace } from "../../shared/components/ShellPage";
import { typeset } from "../../shared/typeset";

type NotFoundPageProps = {
  locale: PostLocale;
  /** The requested path, kept as the canonical so the miss is not indexed elsewhere. */
  path: string;
};

export function NotFoundPage({ locale, path }: NotFoundPageProps) {
  const { t } = useTranslation();

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container">
        <PageMeta
          title={t("ui.notFoundTitle")}
          description={t("ui.notFoundText")}
          path={path}
          type="website"
          indexable={false}
        />
        <ShellPageHead
          label="404"
          title={typeset(t("ui.notFoundTitle"))}
          lead={typeset(t("ui.notFoundText"))}
        >
          <ShellTrace />
          <div className="shell-page-actions">
            <Link className="shell-link" to={`/${locale}`}>
              <span>{t("ui.notFoundHome")}</span>
              <LinkArrow />
            </Link>
            <Link className="shell-link" to={`/${locale}/topics`}>
              <span>{t("ui.allTopics")}</span>
              <LinkArrow />
            </Link>
          </div>
        </ShellPageHead>
      </div>
    </main>
  );
}
