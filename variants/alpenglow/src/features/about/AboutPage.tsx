import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { ExternalArrow, LinkArrow, ShellPageHead } from "../../shared/components/ShellPage";
import { PageMeta } from "../../shared/seo/PageMeta";
import { typeset } from "../../shared/typeset";

const socialLinks = [
  { key: "github", href: "https://github.com/Thenkei" },
  { key: "linkedin", href: "https://www.linkedin.com/in/morgan-perre-15295782" },
] as const;

/**
 * The about page: the article's first screen (label in the margin, title, the
 * summary as its lead), then one row per section on a hairline, its title in
 * the margin and its text where the article's text would be.
 */
export function AboutPage({ locale }: { locale: "en" | "fr" }) {
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const projects = t("about.projects", { returnObjects: true }) as Array<{
    title: string;
    description: string;
  }>;

  return (
    <main className="blog-content about-page" id="main-content" tabIndex={-1}>
      <div className="container">
        <PageMeta
          title={t("about.title")}
          description={t("about.summary")}
          path={`/${locale}/about`}
          type="website"
        />
        <ShellPageHead
          label={t("ui.about")}
          title={typeset(t("about.title"))}
          lead={typeset(t("about.summary"))}
        />

        <div className="about-rows">
          <section className="about-row">
            <div className="about-row-head">
              <h2 className="about-row-title">{typeset(t("about.currentFocus"))}</h2>
            </div>
            <div className="about-row-body">
              <p className="about-prose">{typeset(t("about.currentFocusText"))}</p>
            </div>
          </section>

          {appliedTheme === "rocket" ? (
            <section className="about-row about-signal">
              <div className="about-row-head">
                <p className="section-eyebrow about-signal-label">{t("about.rocketEyebrow")}</p>
                <h2 className="about-row-title">{typeset(t("about.rocketCoordinates"))}</h2>
              </div>
              <div className="about-row-body">
                <p className="about-prose">{typeset(t("about.rocketCoordinatesText"))}</p>
                <Link className="shell-link about-signal-link" to={`/${locale}#rocket-logbook`}>
                  <span>{t("about.openRocketLogbook")}</span>
                  <LinkArrow />
                </Link>
              </div>
            </section>
          ) : null}

          <section className="about-row">
            <div className="about-row-head">
              <h2 className="about-row-title">{typeset(t("about.selectedProjects"))}</h2>
            </div>
            <ul className="about-row-body about-projects">
              {projects.map((project) => (
                <li key={project.title} className="about-project">
                  <h3 className="about-project-title">{typeset(project.title)}</h3>
                  <p className="about-project-text">{typeset(project.description)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="about-row">
            <div className="about-row-head">
              <h2 className="about-row-title">{typeset(t("about.findMe"))}</h2>
            </div>
            <ul className="about-row-body about-links">
              {socialLinks.map((link) => (
                <li key={link.key}>
                  <a className="shell-link" href={link.href} target="_blank" rel="noopener noreferrer">
                    <span>{t(`ui.footer.${link.key}`)}</span>
                    <ExternalArrow />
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
