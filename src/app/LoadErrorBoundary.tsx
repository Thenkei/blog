import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useParams } from "react-router-dom";
import { ShellIcon } from "../shared/components/ShellIcon";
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

/**
 * Stands in for a whole page that could not be loaded. It is laid out like
 * the not-found page: the state and the address in the margin, the title and
 * the explanation in the text column, then the two ways on.
 */
export function PageLoadError() {
  const { t } = useTranslation();
  const params = useParams();
  const { pathname } = useLocation();
  const locale = normalizeLocale(params.locale);
  // The address as the reader typed it, under the site's base path.
  const address = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${pathname}`;

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container status-page">
        <div className="status-page-margin">
          <p className="label">{t("ui.loadErrorLabel")}</p>
          <p className="readout status-page-address">{address}</p>
        </div>
        {/* What is announced: the title, the explanation, the ways on. */}
        <div className="status-page-main" role="alert">
          <h1 className="status-page-title">{t("ui.loadErrorTitle")}</h1>
          <p className="status-page-text">{t("ui.loadErrorText")}</p>
          <ul className="status-page-actions">
            <li>
              <button className="shell-action load-error-retry" type="button" onClick={reloadPage}>
                <span>{t("ui.loadErrorRetry")}</span>
                <ShellIcon name="reload" />
              </button>
            </li>
            <li>
              <Link className="shell-action" to={`/${locale}`}>
                <span>{t("ui.notFoundHome")}</span>
                <ShellIcon name="arrow-right" />
              </Link>
            </li>
          </ul>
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
      <button className="shell-action load-error-retry" type="button" onClick={reloadPage}>
        <span>{t("ui.loadErrorRetry")}</span>
        <ShellIcon name="reload" />
      </button>
    </div>
  );
}
