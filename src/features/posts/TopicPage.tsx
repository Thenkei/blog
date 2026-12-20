import { useId, useMemo } from "react";
import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  getTopic,
  getTopicPosts,
  topics,
  type PostLocale,
  type TopicDefinition,
} from "./content";
import { PageMeta } from "../../shared/seo/PageMeta";
import { useTheme } from "../../app/providers/ThemeProvider";
import { usePostKeyboardNavigation } from "./hooks/usePostKeyboardNavigation";
import { PostIndexMonths } from "./PostIndexList";
import { IndexIcon } from "./IndexIcons";
import { firstPublication, formatPostMonth, groupByCategory } from "./postIndex";

type TopicPageProps = {
  locale: PostLocale;
  topicSlug?: string | undefined;
};

type PostAccess = "public" | "rocket";

export function TopicPage({ locale, topicSlug }: TopicPageProps) {
  const { appliedTheme } = useTheme();
  const postAccess: PostAccess = appliedTheme === "rocket" ? "rocket" : "public";

  if (!topicSlug) {
    return <TopicIndex locale={locale} postAccess={postAccess} />;
  }

  const topic = getTopic(topicSlug);
  if (!topic) {
    return <Navigate to={`/${locale}/topics`} replace />;
  }

  return <TopicEntries locale={locale} topic={topic} postAccess={postAccess} />;
}

/** Every topic, under the category of the filter it belongs to. */
function TopicIndex({
  locale,
  postAccess,
}: {
  locale: PostLocale;
  postAccess: PostAccess;
}) {
  const { t } = useTranslation();
  const baseId = useId();
  const groups = useMemo(
    () =>
      groupByCategory(
        topics.map((topic) => ({
          topic,
          category: topic.category,
          count: getTopicPosts(locale, topic.slug, postAccess).length,
        })),
      ),
    [locale, postAccess],
  );

  return (
    <main className="blog-content topics-page" id="main-content" tabIndex={-1}>
      <div className="container topic-index">
        <PageMeta
          title={t("ui.topics")}
          description={t("ui.topicsDescription")}
          path={`/${locale}/topics`}
          type="website"
        />
        <header className="topics-head spread">
          <div className="topics-margin">
            <p className="label">{t("home.index")}</p>
            <p className="note">{t("home.topicCount", { count: topics.length })}</p>
          </div>
          <div className="topics-main">
            <h1 className="topics-title">{t("ui.topics")}</h1>
            <p className="topics-lede">{t("ui.topicsDescription")}</p>
          </div>
        </header>

        {groups.map(({ category, items }) => {
          const labelId = `${baseId}-${category.slug}`;
          return (
            <section
              key={category.slug}
              className="topics-group spread"
              aria-labelledby={labelId}
            >
              <h2 className="label topics-group-label" id={labelId}>
                {category.title[locale]}
              </h2>
              <ul className="topics-list">
                {items.map(({ topic, count }) => (
                  <li key={topic.slug} className="topics-item">
                    <div className="topic-row">
                      <h3 className="topic-row-title">
                        <Link
                          className="topic-row-link"
                          to={`/${locale}/topics/${topic.slug}`}
                        >
                          {topic.title[locale]}
                        </Link>
                      </h3>
                      <p className="topic-row-description">
                        {topic.description[locale]}
                      </p>
                      <p className="topic-row-count">
                        {t("home.entries", { count })}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}

/** One topic: its description, then its entries by month, as on the home page. */
function TopicEntries({
  locale,
  topic,
  postAccess,
}: {
  locale: PostLocale;
  topic: TopicDefinition;
  postAccess: PostAccess;
}) {
  const { t } = useTranslation();
  const posts = useMemo(
    () => getTopicPosts(locale, topic.slug, postAccess),
    [locale, topic.slug, postAccess],
  );
  const since = firstPublication(posts);
  const { registerCard } = usePostKeyboardNavigation({
    enabled: true,
    count: posts.length,
  });

  return (
    <main className="blog-content topics-page" id="main-content" tabIndex={-1}>
      <div className="container topic-page">
        <PageMeta
          title={topic.title[locale]}
          description={topic.description[locale]}
          path={`/${locale}/topics/${topic.slug}`}
          type="website"
        />
        <header className="topics-head spread">
          <div className="topics-margin">
            <Link className="page-back-link" to={`/${locale}/topics`}>
              <IndexIcon name="arrow-left" />
              <span>{t("ui.allTopics")}</span>
            </Link>
            <p className="label">{t("ui.topic")}</p>
            {since ? (
              <p className="note">
                {t("home.mastheadNote", {
                  count: posts.length,
                  date: formatPostMonth(since, locale),
                })}
              </p>
            ) : null}
          </div>
          <div className="topics-main">
            <h1 className="topics-title">{topic.title[locale]}</h1>
            <p className="topics-lede">{topic.description[locale]}</p>
          </div>
        </header>
        <div className="topics-entries">
          <PostIndexMonths
            locale={locale}
            posts={posts}
            registerEntry={registerCard}
          />
        </div>
      </div>
    </main>
  );
}
