import { useMemo } from "react";
import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getTopic, getTopicPosts, topics, type PostLocale } from "./content";
import { PageMeta } from "../../shared/seo/PageMeta";
import { useTheme } from "../../app/providers/ThemeProvider";
import { usePostKeyboardNavigation } from "./hooks/usePostKeyboardNavigation";
import { TOPIC_CARD_COUNT, sortNewestFirst } from "./homeEntries";
import { typeset } from "../../shared/typeset";
import { ShellPageHead } from "../../shared/components/ShellPage";
import { ArrowGlyph, EntryText, PostCoverCard, PostIndexRow } from "./PostEntries";

type TopicPageProps = {
  locale: PostLocale;
  topicSlug?: string | undefined;
};

export function TopicPage({ locale, topicSlug }: TopicPageProps) {
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const postAccess = appliedTheme === "rocket" ? "rocket" : "public";
  const topic = topicSlug ? getTopic(topicSlug) : null;

  const posts = useMemo(
    () => (topic ? sortNewestFirst(getTopicPosts(locale, topic.slug, postAccess)) : []),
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
  // `j` / `k` move through the entries of a topic page, cards then rows.
  const { registerCard } = usePostKeyboardNavigation({
    enabled: topic !== null,
    count: posts.length,
  });

  if (!topicSlug) {
    return (
      <main className="blog-content topics-page" id="main-content" tabIndex={-1}>
        <div className="container topic-index">
          <PageMeta title={t("ui.topics")} description={t("ui.topicsDescription")} path={`/${locale}/topics`} type="website" />
          <ShellPageHead
            label={t("ui.explore")}
            title={t("ui.topics")}
            lead={typeset(t("ui.topicsDescription"))}
          />
          <ul className="topic-list">
            {topics.map((entry) => (
              <li key={entry.slug} className="topic-row">
                <h2 className="topic-row-title">
                  <Link className="topic-row-link" to={`/${locale}/topics/${entry.slug}`}>
                    {typeset(entry.title[locale])}
                  </Link>
                </h2>
                <p className="topic-row-description">
                  <EntryText text={typeset(entry.description[locale])} locale={locale} />
                </p>
                <p className="topic-row-count">
                  <span>{t("ui.resultCount", { count: topicCounts.get(entry.slug) ?? 0 })}</span>
                  <ArrowGlyph />
                </p>
              </li>
            ))}
          </ul>
        </div>
      </main>
    );
  }

  if (!topic) {
    return <Navigate to={`/${locale}/topics`} replace />;
  }

  const cards = posts.slice(0, TOPIC_CARD_COUNT);
  const rows = posts.slice(TOPIC_CARD_COUNT);

  return (
    <main className="blog-content topics-page" id="main-content" tabIndex={-1}>
      <div className="container topic-page">
        <PageMeta title={topic.title[locale]} description={topic.description[locale]} path={`/${locale}/topics/${topic.slug}`} type="website" />
        {/* The shell's page head (shell.css), as on About and the 404: the way
            back and the label in the margin, as the article's margin, the
            title and the description from column 3. */}
        <div className="shell-page-head">
          <div className="topic-page-margin">
            <Link className="page-back-link" to={`/${locale}/topics`}>
              <svg viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M19 6H2M6.5 1.5 2 6l4.5 4.5" />
              </svg>
              <span>{t("ui.allTopics")}</span>
            </Link>
            <p className="section-eyebrow topic-page-label">{t("ui.topic")}</p>
          </div>
          <div className="shell-page-heading">
            <h1 className="shell-page-title">{typeset(topic.title[locale])}</h1>
            <p className="shell-page-lead">
              <EntryText text={typeset(topic.description[locale])} locale={locale} />
            </p>
            <p className="topic-page-count">{t("ui.resultCount", { count: posts.length })}</p>
          </div>
        </div>

        {cards.length > 0 ? (
          <section className="topic-page-latest" aria-labelledby="topic-latest-title">
            {/* The entries' titles are h3: name their group for the outline. */}
            <h2 className="visually-hidden" id="topic-latest-title">
              {t("ui.latestPosts")}
            </h2>
            <div className="post-grid topic-page-grid">
              {cards.map((post, index) => (
                <PostCoverCard
                  key={post.slug}
                  post={post}
                  locale={locale}
                  linkRef={registerCard(index)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {rows.length > 0 ? (
          <section className="topic-page-index" aria-labelledby="topic-index-title">
            <div className="post-index-head">
              <h2 className="post-index-title" id="topic-index-title">
                {t("ui.earlierPosts")}
              </h2>
              <p className="post-index-range">
                {t("ui.indexRange", {
                  from: cards.length + 1,
                  to: posts.length,
                  count: posts.length,
                })}
              </p>
            </div>
            <div className="post-index-list">
              {rows.map((post, index) => (
                <PostIndexRow
                  key={post.slug}
                  post={post}
                  locale={locale}
                  showTopic={false}
                  linkRef={registerCard(cards.length + index)}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
