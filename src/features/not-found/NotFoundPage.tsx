import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { PostLocale } from "../posts/content";
import { PageMeta } from "../../shared/seo/PageMeta";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { StatusPage, toAddress } from "./StatusPage";

type NotFoundPageProps = {
  locale: PostLocale;
  /** The requested path, kept as the canonical so the miss is not indexed elsewhere. */
  path: string;
};

export function NotFoundPage({ locale, path }: NotFoundPageProps) {
  const { t } = useTranslation();

  return (
    <StatusPage
      kicker="404"
      title={t("ui.notFoundTitle")}
      text={t("ui.notFoundText")}
      address={toAddress(path)}
      actions={
        <>
          <li>
            <Link className="not-found-link" to={`/${locale}`}>
              {t("ui.notFoundHome")}
              <ArrowIcon direction="right" />
            </Link>
          </li>
          <li>
            <Link className="not-found-link" to={`/${locale}/topics`}>
              {t("ui.allTopics")}
              <ArrowIcon direction="right" />
            </Link>
          </li>
        </>
      }
    >
      <PageMeta
        title={t("ui.notFoundTitle")}
        description={t("ui.notFoundText")}
        path={path}
        type="website"
        indexable={false}
      />
    </StatusPage>
  );
}
