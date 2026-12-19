import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { normalizeLocale } from "../shared/routing";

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
  const locale = normalizeLocale(params.locale);

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container not-found-page" role="alert">
        <h1>{t("ui.loadErrorTitle")}</h1>
        <p className="topic-index-intro">{t("ui.loadErrorText")}</p>
        <div className="not-found-actions">
          <button className="not-found-link load-error-retry" type="button" onClick={reloadPage}>
            {t("ui.loadErrorRetry")}
          </button>
          <Link className="not-found-link" to={`/${locale}`}>
            {t("ui.notFoundHome")} →
          </Link>
        </div>
      </div>
    </main>
  );
}

/** Stands in for an article body, under a header that did load. */
export function ArticleLoadError() {
  const { t } = useTranslation();

  return (
    <div className="post-document post-load-error" role="alert">
      <p>{t("ui.loadErrorText")}</p>
      <button className="not-found-link load-error-retry" type="button" onClick={reloadPage}>
        {t("ui.loadErrorRetry")}
      </button>
    </div>
  );
}
