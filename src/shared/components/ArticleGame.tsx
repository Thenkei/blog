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

// While the game waits, its rule drawn in hairlines: each shape set inside the
// previous one, corners on the boundary, the last (the shape growing now) in
// the accent. Two turns of circle and square, on a 200-unit square.
const EMBLEM_SHAPES = (() => {
  const shapes: { circle: number; square: number; angle: number }[] = [];
  let radius = 96;
  for (let turn = 1; turn <= 2; turn += 1) {
    const side = radius * Math.SQRT2;
    shapes.push({ circle: radius, square: side, angle: 15 * turn });
    radius = side / 2;
  }
  return shapes;
})();

function GameEmblem() {
  return (
    <svg className="article-game-emblem" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      {EMBLEM_SHAPES.map(({ circle, square, angle }, index) => (
        <g key={angle}>
          <circle cx="100" cy="100" r={circle} />
          <rect
            className={index === EMBLEM_SHAPES.length - 1 ? "article-game-emblem-growing" : undefined}
            x={100 - square / 2}
            y={100 - square / 2}
            width={square}
            height={square}
            transform={`rotate(${angle} 100 100)`}
          />
        </g>
      ))}
    </svg>
  );
}

export function ArticleGame({ id }: { id: ArticleGameId }) {
  const { t, i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const game = getArticleGame(id, locale);
  const [playing, setPlaying] = useState(false);

  return (
    <figure className="post-visual article-game article-wide" aria-label={game.title} data-article-game={id}>
      <div className="article-game-stage">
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
          // The drawing is part of the control: a tap on it starts the game too.
          <button type="button" className="article-game-play" onClick={() => setPlaying(true)}>
            <GameEmblem />
            <span className="article-game-play-label">
              {/* The ring of the scenes' control, with the play glyph in it. */}
              <span className="article-game-ring" aria-hidden="true">
                <svg viewBox="0 0 20 20" focusable="false">
                  <path d="M7.4 5.3v9.4l7.3-4.7z" />
                </svg>
              </span>
              {t("ui.playGame")}
            </span>
          </button>
        )}
      </div>
      {/* The title runs in at the head of the caption, as in every figure; it is
          already the figure's name, so assistive technology does not hear it twice. */}
      <figcaption>
        <i className="post-visual-title" aria-hidden="true">{/[.!?…]$/.test(game.title) ? game.title : `${game.title}.`}</i>{" "}
        <span className="article-game-description">{game.description}</span>{" "}
        <a href={game.src} target="_blank" rel="noopener noreferrer">
          {t("ui.openGameInNewTab")}
        </a>
      </figcaption>
    </figure>
  );
}
