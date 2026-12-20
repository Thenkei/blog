import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getTopic, getTopicPosts, topics, type PostLocale } from "./content";
import { usePostKeyboardNavigation } from "./hooks/usePostKeyboardNavigation";
import { PageMeta } from "../../shared/seo/PageMeta";
import { useTheme } from "../../app/providers/ThemeProvider";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { PostIndexEntry, PostIndexHead } from "./PostIndexEntry";
import {
  bindFrenchPunctuation,
  formatPublicationYears,
  formatShortPostDate,
} from "./postIndex";

type TopicPageProps = {
  locale: PostLocale;
  topicSlug?: string | undefined;
};

export function TopicPage({ locale, topicSlug }: TopicPageProps) {
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const postAccess = appliedTheme === "rocket" ? "rocket" : "public";
  const topic = topicSlug ? getTopic(topicSlug) : null;
  // Newest first, as the content index returns them.
  const posts = topic ? getTopicPosts(locale, topic.slug, postAccess) : [];
  const { registerCard } = usePostKeyboardNavigation({
    enabled: topic !== null,
    count: posts.length,
  });

  if (!topicSlug) {
    return (
      <main className="blog-content topics-content" id="main-content" tabIndex={-1}>
        <div className="container topic-index">
          <PageMeta title={t("ui.topics")} description={t("ui.topicsDescription")} path={`/${locale}/topics`} type="website" />
          <div className="topic-head">
            <p className="topic-eyebrow">{t("ui.explore")}</p>
            <h1 className="topic-title">{t("ui.topics")}</h1>
            <p className="topic-intro">
              {bindFrenchPunctuation(t("ui.topicsDescription"), locale)}
            </p>
          </div>
          <div className="topic-list">
            {topics.map((entry) => {
              const entryPosts = getTopicPosts(locale, entry.slug, postAccess);
              const latest = entryPosts[0];

              return (
                <div key={entry.slug} className="topic-entry">
                  <p className="topic-entry-count">
                    <span className="topic-entry-number">{entryPosts.length}</span>{" "}
                    <span className="topic-entry-unit">
                      {t("home.postUnit", { count: entryPosts.length })}
                    </span>
                  </p>
                  <div className="topic-entry-main">
                    <h2 className="topic-entry-title">
                      <Link
                        className="topic-entry-link"
                        to={`/${locale}/topics/${entry.slug}`}
                      >
                        {entry.title[locale]}
                      </Link>
                    </h2>
                    <p className="topic-entry-description">
                      {bindFrenchPunctuation(entry.description[locale], locale)}
                    </p>
                  </div>
                  {latest ? (
                    <p className="topic-entry-latest">
                      <span className="topic-entry-latest-label">
                        {t("home.columnLatest")}
                      </span>{" "}
                      <time dateTime={latest.publishedAt}>
                        {formatShortPostDate(latest.publishedAt, locale)}
                      </time>
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  if (!topic) {
    return <Navigate to={`/${locale}/topics`} replace />;
  }

  const years = formatPublicationYears(posts);

  return (
    <main className="blog-content topics-content" id="main-content" tabIndex={-1}>
      <div className="container topic-page">
        <PageMeta title={topic.title[locale]} description={topic.description[locale]} path={`/${locale}/topics/${topic.slug}`} type="website" />
        <Link className="page-back-link" to={`/${locale}/topics`}>
          <ArrowIcon direction="left" />
          {t("ui.allTopics")}
        </Link>
        <div className="topic-head">
          <p className="topic-eyebrow">{t("ui.topic")}</p>
          <h1 className="topic-title">{topic.title[locale]}</h1>
          <p className="topic-intro">
            {bindFrenchPunctuation(topic.description[locale], locale)}
          </p>
          <p className="topic-readout meta meta-inline">
            <span>{t("ui.resultCount", { count: posts.length })}</span>
            {years ? <span>{years}</span> : null}
          </p>
        </div>
        {posts.length > 0 ? (
          <div className="post-list">
            <PostIndexHead />
            {posts.map((post, index) => (
              <PostIndexEntry
                key={post.slug}
                post={post}
                locale={locale}
                linkRef={(element) => registerCard(index, element)}
              />
            ))}
          </div>
        ) : (
          <p className="topic-empty">{t("home.topicEmpty")}</p>
        )}
      </div>
    </main>
  );
}
