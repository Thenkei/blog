import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { typesetText } from "../posts/typesetText";
import { PageMeta } from "../../shared/seo/PageMeta";

const socialLinks = [
  { key: "github", href: "https://github.com/Thenkei" },
  { key: "linkedin", href: "https://www.linkedin.com/in/morgan-perre-15295782" },
] as const;

/**
 * The about page, set as an article's first screen followed by a ledger: a
 * title page closed by a strong rule, then one row per section, its name in
 * the rail as a label and its text on the reading measure.
 */
export function AboutPage({ locale }: { locale: "en" | "fr" }) {
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const projects = t("about.projects", { returnObjects: true }) as Array<{
    title: string;
    description: string;
  }>;

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container about-page">
        <PageMeta
          title={t("about.title")}
          description={t("about.summary")}
          path={`/${locale}/about`}
          type="website"
        />

        <header className="about-head">
          <p className="section-eyebrow">{typesetText(t("ui.about"), locale)}</p>
          <h1>{typesetText(t("about.title"), locale)}</h1>
          <p className="about-summary">{typesetText(t("about.summary"), locale)}</p>
        </header>

        <section className="about-section">
          <h2 className="about-section-label">{typesetText(t("about.currentFocus"), locale)}</h2>
          <div className="about-section-body">
            <p className="about-text">{typesetText(t("about.currentFocusText"), locale)}</p>
          </div>
        </section>

        {appliedTheme === "rocket" ? (
          <section className="about-section">
            {/* Only in Space, and marked as such by the ornament. */}
            <p className="about-section-label about-section-signal">
              {typesetText(t("about.rocketEyebrow"), locale)}
            </p>
            <div className="about-section-body">
              <h2 className="about-section-title">{typesetText(t("about.rocketCoordinates"), locale)}</h2>
              <p className="about-text">{typesetText(t("about.rocketCoordinatesText"), locale)}</p>
              <Link className="text-action" to={`/${locale}#rocket-logbook`}>
                {typesetText(t("about.openRocketLogbook"), locale)}
                <ArrowIcon />
              </Link>
            </div>
          </section>
        ) : null}

        <section className="about-section">
          <h2 className="about-section-label">{typesetText(t("about.selectedProjects"), locale)}</h2>
          <ul className="about-section-body about-projects">
            {projects.map((project) => (
              <li key={project.title} className="about-project">
                <h3>{typesetText(project.title, locale)}</h3>
                <p>{typesetText(project.description, locale)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="about-section">
          <h2 className="about-section-label">{typesetText(t("about.findMe"), locale)}</h2>
          <ul className="about-section-body about-links">
            {socialLinks.map((link) => (
              <li key={link.key}>
                <a href={link.href} target="_blank" rel="noopener noreferrer">
                  {t(`ui.footer.${link.key}`)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
