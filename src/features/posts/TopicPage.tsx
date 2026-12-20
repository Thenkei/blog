import { useMemo } from "react";
import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getTopic, getTopicPosts, topics, type PostLocale } from "./content";
import { useRevealOnTab } from "./hooks/useRevealOnTab";
import { PostRow } from "./PostEntry";
import { groupPostsByYear } from "./postIndex";
import { typesetDisplayText, typesetText } from "./typesetText";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { PageMeta } from "../../shared/seo/PageMeta";
import { useTheme } from "../../app/providers/ThemeProvider";

type TopicPageProps = {
  locale: PostLocale;
  topicSlug?: string | undefined;
};

export function TopicPage({ locale, topicSlug }: TopicPageProps) {
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const postAccess = appliedTheme === "rocket" ? "rocket" : "public";

  const topic = topicSlug ? getTopic(topicSlug) : null;
  // Newest first, whatever order the content index returns them in.
  const posts = useMemo(
    () =>
      topic
        ? getTopicPosts(locale, topic.slug, postAccess).sort((a, b) =>
            b.publishedAt.localeCompare(a.publishedAt),
          )
        : [],
    [locale, topic, postAccess],
  );
  const topicCounts = useMemo(
    () =>
      new Map(
        topics.map((entry) => [
          entry.slug,
          getTopicPosts(locale, entry.slug, postAccess).length,
        ]),
      ),
    [locale, postAccess],
  );
  useRevealOnTab();

  if (!topicSlug) {
    return (
      <main className="blog-content" id="main-content" tabIndex={-1}>
        <div className="container topic-index">
          <PageMeta title={t("ui.topics")} description={t("ui.topicsDescription")} path={`/${locale}/topics`} type="website" />
          <header className="topic-header">
            <p className="section-eyebrow">{t("ui.explore")}</p>
            <h1>{t("ui.topics")}</h1>
            <p className="topic-index-intro">
              {typesetDisplayText(t("ui.topicsDescription"), locale)}
            </p>
          </header>
          <div className="topic-grid">
            {topics.map((entry) => (
              // Like a post entry: a plain block whose title is the link,
              // stretched over the row by the stylesheet.
              <div key={entry.slug} className="topic-card">
                <h2>
                  <Link className="topic-card-link" to={`/${locale}/topics/${entry.slug}`}>
                    {entry.title[locale]}
                  </Link>
                </h2>
                <p className="topic-card-description">
                  {typesetText(entry.description[locale], locale)}
                </p>
                <p className="topic-card-count">
                  {t("ui.resultCount", { count: topicCounts.get(entry.slug) ?? 0 })}
                  <ArrowIcon />
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (!topic) {
    return <Navigate to={`/${locale}/topics`} replace />;
  }

  return (
    <main className="blog-content topic-content" id="main-content" tabIndex={-1}>
      <div className="container topic-page">
        <PageMeta title={topic.title[locale]} description={topic.description[locale]} path={`/${locale}/topics/${topic.slug}`} type="website" />
        <header className="topic-header">
          <nav className="page-crumbs" aria-label={t("ui.breadcrumb")}>
            <Link className="page-back-link" to={`/${locale}/topics`}>
              <ArrowIcon className="page-back-icon" />
              {t("ui.allTopics")}
            </Link>
          </nav>
          <p className="section-eyebrow">{t("ui.topic")}</p>
          <h1>{topic.title[locale]}</h1>
          <p className="topic-index-intro">
            {typesetDisplayText(topic.description[locale], locale)}
          </p>
          <p className="topic-count">{t("ui.resultCount", { count: posts.length })}</p>
        </header>
        <div className="post-list">
          {posts.length > 0 ? (
            <div className="post-ledger">
              {groupPostsByYear(posts).map((group) => {
                const yearId = `topic-ledger-${group.key}`;

                return (
                  <div key={group.key} className="post-ledger-group" role="group" aria-labelledby={yearId}>
                    <p className="post-ledger-label" id={yearId}>{group.key}</p>
                    <div className="post-ledger-rows">
                      {group.posts.map((post) => (
                        <PostRow key={post.slug} locale={locale} post={post} showTopic={false} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
