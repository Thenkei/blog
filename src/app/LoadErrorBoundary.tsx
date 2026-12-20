import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowIcon } from "../shared/components/ArrowIcon";
import { OffCourseFigure } from "../shared/components/OffCourseFigure";
import { typesetText } from "../features/posts/typesetText";
import { normalizeLocale } from "../shared/routing";
import { PageMeta } from "../shared/seo/PageMeta";

type LoadErrorBoundaryProps = {
  children: ReactNode;
  /** Changes when the reader moves on; a new value gives the content another try. */
  resetKey: string;
  fallback: ReactNode;
};

type LoadErrorBoundaryState = {
  failed: boolean;
  /** The `resetKey` this state was computed for. */
  key: string;
};

/**
 * Pages and article bodies are separate chunks. When one cannot be fetched
 * (offline on a page never visited, a dropped connection, a deploy that
 * removed the file after the one automatic reload), the rejected import would
 * otherwise unmount the whole app and leave a blank document.
 */
export class LoadErrorBoundary extends Component<
  LoadErrorBoundaryProps,
  LoadErrorBoundaryState
> {
  state: LoadErrorBoundaryState = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromProps(
    props: LoadErrorBoundaryProps,
    state: LoadErrorBoundaryState,
  ): LoadErrorBoundaryState | null {
    // The failure belongs to the page it happened on, not to the next one.
    return props.resetKey === state.key
      ? null
      : { failed: false, key: props.resetKey };
  }

  static getDerivedStateFromError(): Partial<LoadErrorBoundaryState> {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Failed to render page content", { error, info });
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function reloadPage() {
  window.location.reload();
}

/** Stands in for a whole page that could not be loaded. */
export function PageLoadError() {
  const { t } = useTranslation();
  const params = useParams();
  const { pathname } = useLocation();
  const locale = normalizeLocale(params.locale);

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      {/* The tab and assistive technology name the state, as the not-found
          page does: the page that failed never set a title, and the one the
          reader left took its own away. */}
      <PageMeta
        title={t("ui.loadErrorTitle")}
        description={t("ui.loadErrorText")}
        path={pathname}
        type="website"
        indexable={false}
      />
      {/* The same layout as the not-found page: a title, what happened, what
          to do, and the plate with the course interrupted. */}
      <div className="container notice-page" role="alert">
        <div className="notice-body">
          <h1>{typesetText(t("ui.loadErrorTitle"), locale)}</h1>
          <p className="notice-text">{typesetText(t("ui.loadErrorText"), locale)}</p>
          <div className="notice-actions">
            <button className="text-action load-error-retry" type="button" onClick={reloadPage}>
              {typesetText(t("ui.loadErrorRetry"), locale)}
            </button>
            <Link className="text-action" to={`/${locale}`}>
              {typesetText(t("ui.notFoundHome"), locale)}
              <ArrowIcon />
            </Link>
          </div>
        </div>
        <OffCourseFigure variant="broken" />
      </div>
    </main>
  );
}

/** Stands in for an article body, under a header that did load. */
export function ArticleLoadError() {
  const { t } = useTranslation();
  const params = useParams();
  const locale = normalizeLocale(params.locale);

  return (
    <div className="post-document post-load-error" role="alert">
      <p>{typesetText(t("ui.loadErrorText"), locale)}</p>
      <button className="text-action load-error-retry" type="button" onClick={reloadPage}>
        {typesetText(t("ui.loadErrorRetry"), locale)}
      </button>
    </div>
  );
}
