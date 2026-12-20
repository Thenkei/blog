import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { ShellIcon } from "../../shared/components/ShellIcon";
import { PageMeta } from "../../shared/seo/PageMeta";

const socialLinks = [
  { key: "github", href: "https://github.com/Thenkei" },
  { key: "linkedin", href: "https://www.linkedin.com/in/morgan-perre-15295782" },
] as const;

/**
 * Laid out like the first screen of an article: the label in the margin, the
 * title and its line in the text column, where to find the author in the
 * aside; then one section per subject, each under an ink rule with its name
 * in the margin.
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
        <div className="about-head">
          <p className="label">{t("ui.about")}</p>
          <div className="about-head-main">
            <h1 className="about-title">{t("about.title")}</h1>
            <p className="about-summary">{t("about.summary")}</p>
          </div>
          <section className="about-elsewhere">
            <h2 className="label">{t("about.findMe")}</h2>
            <ul className="about-elsewhere-links">
              {socialLinks.map((link) => (
                <li key={link.key}>
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    <span>{t(`ui.footer.${link.key}`)}</span>
                    <ShellIcon name="external" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="about-section">
          <h2 className="label">{t("about.currentFocus")}</h2>
          <p className="about-text">{t("about.currentFocusText")}</p>
        </section>

        {appliedTheme === "rocket" ? (
          <section className="about-section">
            <h2 className="label">{t("about.rocketEyebrow")}</h2>
            <div className="about-signal">
              <h3 className="about-entry-title">{t("about.rocketCoordinates")}</h3>
              <p className="about-text">{t("about.rocketCoordinatesText")}</p>
              <Link className="shell-action" to={`/${locale}#rocket-logbook`}>
                <span>{t("about.openRocketLogbook")}</span>
                <ShellIcon name="arrow-right" />
              </Link>
            </div>
          </section>
        ) : null}

        <section className="about-section">
          <h2 className="label">{t("about.selectedProjects")}</h2>
          <ul className="about-projects">
            {projects.map((project) => (
              <li key={project.title} className="about-project">
                <h3 className="about-entry-title">{project.title}</h3>
                <p className="about-project-text">{project.description}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
