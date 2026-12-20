import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { PageMeta } from "../../shared/seo/PageMeta";
import { ArrowIcon } from "../../shared/components/ArrowIcon";

const socialLinks = [
  { key: "github", href: "https://github.com/Thenkei" },
  { key: "linkedin", href: "https://www.linkedin.com/in/morgan-perre-15295782" },
] as const;

/**
 * Opens like an article (kicker, title across seven columns, lede), then
 * reads as a specification sheet: one ruled row per subject, its name in the
 * first three columns, its content in the text column. The rows are numbered
 * by the stylesheet.
 */
export function AboutPage({ locale }: { locale: "en" | "fr" }) {
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const projects = t("about.projects", { returnObjects: true }) as Array<{ title: string; description: string }>;

  return (
    <main className="blog-content" id="main-content" tabIndex={-1}>
      <div className="container about-page">
        <PageMeta title={t("about.title")} description={t("about.summary")} path={`/${locale}/about`} type="website" />
        <div className="about-head grid">
          <div className="about-heading">
            <p className="section-eyebrow about-kicker">{t("ui.about")}</p>
            <h1 className="about-title">{t("about.title")}</h1>
            <p className="about-summary">{t("about.summary")}</p>
          </div>
        </div>

        <div className="about-sheet">
          <section className="about-row grid">
            <div className="about-row-head">
              <h2>{t("about.currentFocus")}</h2>
            </div>
            <div className="about-row-body">
              <p className="about-text">{t("about.currentFocusText")}</p>
            </div>
          </section>

          {appliedTheme === "rocket" ? (
            <section className="about-row grid rocket-coordinates">
              <div className="about-row-head">
                <p className="about-row-label">{t("about.rocketEyebrow")}</p>
                <h2>{t("about.rocketCoordinates")}</h2>
              </div>
              <div className="about-row-body">
                <p className="about-text">{t("about.rocketCoordinatesText")}</p>
                <Link className="about-cta" to={`/${locale}#rocket-logbook`}>
                  {t("about.openRocketLogbook")}
                  <ArrowIcon direction="right" />
                </Link>
              </div>
            </section>
          ) : null}

          <section className="about-row grid">
            <div className="about-row-head">
              <h2>{t("about.selectedProjects")}</h2>
            </div>
            <ul className="about-projects">
              {projects.map((project) => (
                <li key={project.title} className="about-project">
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="about-row grid">
            <div className="about-row-head">
              <h2>{t("about.findMe")}</h2>
            </div>
            <ul className="about-links">
              {socialLinks.map((link) => (
                <li key={link.key}>
                  <a className="about-cta" href={link.href} target="_blank" rel="noopener noreferrer">
                    {t(`ui.footer.${link.key}`)}
                    <ArrowIcon direction="right" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
