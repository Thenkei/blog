import React from "react";
import ReactDOM from "react-dom/client";
import "./i18n/config";
// One stylesheet per surface. The order is the cascade: foundations first,
// then the frame, the pages, the article and what it embeds, the reading
// progress devices, and the two hero scenes last.
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/topics.css";
import "./styles/about.css";
import "./styles/article.css";
import "./styles/figures.css";
import "./styles/article-scenes.css";
import "./styles/reading.css";
import "./styles/reading-trail.css";
import "./styles/reading-space.css";
import "./styles/scene-trail.css";
import "./styles/scene-space.css";
import App from "./app/App";
import { installPreloadErrorRecovery } from "@core/app/preloadErrorRecovery";
import { preloadHeroScene } from "./app/preloadHeroScene";
import { preloadMastheadMap } from "./features/posts/masthead/loadMastheadMap";
import { preloadSpaceScene } from "./shared/components/parallax/loadSpaceScene";
import { removeStaticPageTags } from "@core/seo/staticPageHead";

installPreloadErrorRecovery();
removeStaticPageTags();
preloadHeroScene(
  document.documentElement.dataset.theme,
  window.location.pathname,
  import.meta.env.BASE_URL,
);
preloadMastheadMap(
  document.documentElement.dataset.theme,
  window.location.pathname,
  import.meta.env.BASE_URL,
);
preloadSpaceScene(
  document.documentElement.dataset.theme,
  window.location.pathname,
  import.meta.env.BASE_URL,
);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
