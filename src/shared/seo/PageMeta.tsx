import { useLayoutEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { SITE_URL } from "./constants";
import { buildPageHead, toAbsoluteUrl } from "./pageHead";
import { removeStaticPageTitle } from "./staticPageHead";

type PageMetaProps = {
  title: string;
  description: string;
  path: string;
  type?: "article" | "website";
  indexable?: boolean;
  /** Picture for link previews, as the bundler emits it ("/blog/assets/…"). */
  image?: string | undefined;
};

export function PageMeta({
  title,
  description,
  path,
  type = "article",
  indexable = true,
  image,
}: PageMetaProps) {
  const { t } = useTranslation();
  const head = buildPageHead({
    title,
    description,
    path,
    type,
    indexable,
    siteName: t("header.title"),
    siteUrl: SITE_URL,
    image: image ? toAbsoluteUrl(image, SITE_URL) : undefined,
  });

  // The title below is in the document by now: the static one can go.
  useLayoutEffect(() => {
    removeStaticPageTitle();
  }, []);

  return (
    <Helmet>
      <title>{head.title}</title>
      {head.tags.map(({ tag, attrs }) => {
        const key = Object.values(attrs).join("|");
        return tag === "meta" ? (
          <meta key={key} {...attrs} />
        ) : (
          <link key={key} {...attrs} />
        );
      })}
    </Helmet>
  );
}
