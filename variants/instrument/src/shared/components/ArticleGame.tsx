import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PostLocale } from "../../features/posts/content";
import { bindFrenchPunctuation } from "../../features/posts/postIndex";
import { normalizeLocale } from "../routing";

// Playable games embedded in an article: `<ArticleGame id="…" />`.
// The frame source comes from this allow-list, never from the MDX, so an article
// cannot embed an arbitrary page. The game only loads once the reader presses play:
// it brings its own bundle and audio context, which a reader who only scrolls
// past should not pay for.

type ArticleGameCopy = {
  /** Page that runs the game. */
  src: string;
  /** Accessible name of the frame. */
  title: Record<PostLocale, string>;
  /** How to play, shown under the frame. */
  description: Record<PostLocale, string>;
};

const ARTICLE_GAMES = {
  jokarikara: {
    src: "https://thenkei.github.io/jokarikara/",
    title: {
      en: "Jokarikara, playable in the article",
      fr: "Jokarikara, jouable dans l’article",
    },
    description: {
      en: "Tap or click to place the growing shape inside the previous one. Crossing the boundary ends the run.",
      fr: "Touchez ou cliquez pour placer la forme qui grandit dans la précédente. Dépasser le contour met fin à la partie.",
    },
  },
} as const satisfies Record<string, ArticleGameCopy>;

export type ArticleGameId = keyof typeof ARTICLE_GAMES;

export const articleGameIds = Object.keys(ARTICLE_GAMES) as ArticleGameId[];

export function getArticleGame(id: ArticleGameId, locale: PostLocale) {
  const game: ArticleGameCopy = ARTICLE_GAMES[id];

  return {
    src: game.src,
    title: game.title[locale],
    description: game.description[locale],
  };
}

export function ArticleGame({ id }: { id: ArticleGameId }) {
  const { t, i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const game = getArticleGame(id, locale);
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // The button the reader pressed gives way to the frame: focus follows it
  // into the game they asked for, instead of falling back to the page.
  useEffect(() => {
    if (playing) {
      frameRef.current?.focus();
    }
  }, [playing]);

  return (
    <figure className="post-visual article-game" aria-label={game.title} data-article-game={id}>
      <div className="article-game-stage">
        {playing ? (
          <iframe
            ref={frameRef}
            src={game.src}
            title={game.title}
            // Scripts only. The games are served from this site's own origin,
            // where allow-same-origin would let the frame reach the blog's
            // storage and remove its own sandbox. Without it the game runs in
            // an origin of its own: it plays the same, but keeps no scores or
            // settings and installs no service worker. The link below opens
            // the full game.
            sandbox="allow-scripts"
            allow="autoplay; fullscreen"
            referrerPolicy="no-referrer"
          />
        ) : (
          <button type="button" className="article-game-play" onClick={() => setPlaying(true)}>
            {/* The board before the first tap: each shape inscribed in the
                previous one, and the growing one, live, still inside. */}
            <svg className="article-game-board" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
              <circle className="article-game-board-shape" cx="100" cy="100" r="90" />
              <rect className="article-game-board-shape" x="36.36" y="36.36" width="127.28" height="127.28" transform="rotate(12 100 100)" />
              <circle className="article-game-board-shape" cx="100" cy="100" r="63.64" />
              <rect className="article-game-board-shape" x="55" y="55" width="90" height="90" transform="rotate(-8 100 100)" />
              <circle className="article-game-board-shape" cx="100" cy="100" r="45" />
              <rect className="article-game-board-live" x="72" y="72" width="56" height="56" transform="rotate(21 100 100)" />
            </svg>
            <span className="article-game-play-label">
              <svg viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                <path d="M3.5 2v10l8.5-5z" fill="currentColor" />
              </svg>
              {t("ui.playGame")}
            </span>
          </button>
        )}
      </div>
      <figcaption>
        <span className="article-game-description">
          {bindFrenchPunctuation(game.description, locale)}
        </span>{" "}
        <a href={game.src} target="_blank" rel="noopener noreferrer">
          {t("ui.openGameInNewTab")}
        </a>
      </figcaption>
    </figure>
  );
}
