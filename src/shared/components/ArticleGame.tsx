import { useState } from "react";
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
  /** The game's name, set on the plate until the reader presses play. */
  name: string;
  /** Accessible name of the frame. */
  title: Record<PostLocale, string>;
  /** How to play, shown under the frame. */
  description: Record<PostLocale, string>;
};

const ARTICLE_GAMES = {
  jokarikara: {
    src: "https://thenkei.github.io/jokarikara/",
    name: "Jokarikara",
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
    name: game.name,
    title: game.title[locale],
    description: game.description[locale],
  };
}

export function ArticleGame({ id }: { id: ArticleGameId }) {
  const { t, i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const game = getArticleGame(id, locale);
  const [playing, setPlaying] = useState(false);

  return (
    <figure className="post-visual article-game" aria-label={game.title} data-article-game={id}>
      {/* Before play the plate is a 16:9 title card, the game's name over the
          control; it takes the game's full height once the frame loads
          (figures.css, "Games"). */}
      <div className="article-game-stage" data-playing={playing || undefined}>
        {playing ? (
          <iframe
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
            <p className="article-game-name">{game.name}</p>
            <button type="button" className="article-game-play" onClick={() => setPlaying(true)}>
              {/* An open ring and the play glyph, above the words (figures.css, "Games"). */}
              <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
                <circle cx="32" cy="32" r="31.5" />
                <path d="M26 21.5 44 32 26 42.5z" />
              </svg>
              {t("ui.playGame")}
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
