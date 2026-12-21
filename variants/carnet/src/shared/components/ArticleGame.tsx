import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PostLocale } from "../../features/posts/content";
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
  const frame = useRef<HTMLIFrameElement>(null);

  // The play button goes away once pressed: the focus follows the reader
  // into the game instead of falling back to the top of the page.
  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);

  return (
    <figure className="post-visual article-game article-wide" aria-label={game.title} data-article-game={id}>
      <div className="article-game-stage" data-state={playing ? "playing" : "idle"}>
        {playing ? (
          <iframe
            ref={frame}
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
          <>
            {/* Until the reader asks for it, the stage shows the rule of the
                game in hairlines: each shape is placed inside the previous one. */}
            <svg className="article-game-rings" viewBox="0 0 640 640" aria-hidden="true" focusable="false">
              {[300, 236, 176, 122, 76].map((r) => <circle key={r} cx="320" cy="320" r={r} />)}
            </svg>
            <button type="button" className="article-game-play" onClick={() => setPlaying(true)}>
              <span className="article-game-play-ring" aria-hidden="true">
                <svg className="article-game-play-icon" viewBox="0 0 16 16" focusable="false">
                  <path d="M5.5 3.2v9.6L12.8 8z" />
                </svg>
              </span>
              <span>{t("ui.playGame")}</span>
            </button>
          </>
        )}
      </div>
      <figcaption>
        <span className="article-game-description">{game.description}</span>{" "}
        <a href={game.src} target="_blank" rel="noopener noreferrer">
          {t("ui.openGameInNewTab")}
        </a>
      </figcaption>
    </figure>
  );
}
