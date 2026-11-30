import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import heroPhoto from './assets/public-works-andhra-pradesh.png'
import './App.css'

const workflowStages = [
  {
    id: 'discover',
    number: '01',
    title: 'DISCOVER',
    actor: 'Citizen action',
    description:
      'Explore village projects, sanctioned amounts, expenditure and project progress.',
  },
  {
    id: 'report',
    number: '02',
    title: 'REPORT',
    actor: 'Citizen action',
    description:
      'Submit complaints using Telugu or English voice, with location and supporting evidence.',
  },
  {
    id: 'investigate',
    number: '03',
    title: 'INVESTIGATE',
    actor: 'Officer action',
    description:
      'Officers review complaints, inspect evidence and record investigation findings and actions.',
  },
  {
    id: 'track',
    number: '04',
    title: 'TRACK',
    actor: 'Citizen action',
    description:
      'Citizens follow complaint status, investigation updates and official actions.',
  },
] as const

function HomePage() {
  const [activeStageIndex, setActiveStageIndex] = useState(0)
  const [activeSection, setActiveSection] = useState('home')
  const activeStage = workflowStages[activeStageIndex]

  useEffect(() => {
    const sectionIds = ['home', 'about', 'how-it-works', 'features']
    let frame = 0

    function updateActiveSection() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const headerHeight =
          document.querySelector('.site-header')?.getBoundingClientRect().height ??
          0
        const activationLine = headerHeight + 24
        let currentSection = 'home'

        for (const sectionId of sectionIds) {
          const section = document.getElementById(sectionId)
          if (section && section.getBoundingClientRect().top <= activationLine) {
            currentSection = sectionId
          }
        }

        setActiveSection(currentSection)
      })
    }

    updateActiveSection()
    window.addEventListener('scroll', updateActiveSection, { passive: true })
    window.addEventListener('resize', updateActiveSection)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updateActiveSection)
      window.removeEventListener('resize', updateActiveSection)
    }
  }, [])

  return (
    <div className="landing-page">
      <header className="site-header">
        <a className="brand" href="#home" aria-label="GramWatch home">
          <span className="brand-mark" aria-hidden="true">
            <svg
              viewBox="0 0 40 40"
              fill="none"
              focusable="false"
              aria-hidden="true"
            >
              <path
                d="M20 35s10-10.1 10-19.2a10 10 0 1 0-20 0C10 24.9 20 35 20 35Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M14.4 15.3c1.4-2.1 3.3-3.2 5.6-3.2s4.2 1.1 5.6 3.2c-1.4 2.1-3.3 3.2-5.6 3.2s-4.2-1.1-5.6-3.2Z"
                fill="currentColor"
              />
              <circle cx="20" cy="15.3" r="1.5" fill="#176b58" />
              <path
                d="m16.8 23 2.2 2.2 4.4-4.4"
                stroke="#a9d8b7"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-name">GramWatch</span>
        </a>
        <nav className="main-navigation" aria-label="Main navigation">
          <ul>
            <li>
              <a
                className={`nav-link${activeSection === 'home' ? ' nav-link--active' : ''}`}
                href="#home"
                aria-current={activeSection === 'home' ? 'location' : undefined}
              >
                Home
              </a>
            </li>
            <li>
              <a
                className={`nav-link${activeSection === 'about' ? ' nav-link--active' : ''}`}
                href="#about"
                aria-current={activeSection === 'about' ? 'location' : undefined}
              >
                About
              </a>
            </li>
            <li>
              <a
                className={`nav-link${activeSection === 'how-it-works' ? ' nav-link--active' : ''}`}
                href="#how-it-works"
                aria-current={activeSection === 'how-it-works' ? 'location' : undefined}
              >
                How It Works
              </a>
            </li>
            <li>
              <a
                className={`nav-link${activeSection === 'features' ? ' nav-link--active' : ''}`}
                href="#features"
                aria-current={activeSection === 'features' ? 'location' : undefined}
              >
                Features
              </a>
            </li>
            <li>
              <Link className="nav-link" to="/citizen">
                Citizen Portal
              </Link>
            </li>
            <li>
              <Link className="nav-link" to="/official">
                Official Portal
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-inner">
            <section className="hero-copy" aria-labelledby="hero-title">
              <p className="hero-eyebrow">PUBLIC ACCOUNTABILITY. COMMUNITY PROGRESS.</p>
              <h1 id="hero-title">
                Every Public Work Deserves Public Accountability.
              </h1>
              <p className="hero-description">
                GramWatch helps citizens explore local infrastructure, report problems,
                and track accountability from the ground up.
              </p>
              <div className="hero-actions">
                <a className="hero-button hero-button--light" href="#about">
                  Explore GramWatch
                </a>
                <Link
                  className="hero-button hero-button--outline"
                  to="/citizen"
                >
                  Citizen Portal
                </Link>
                <Link
                  className="hero-button hero-button--outline"
                  to="/official"
                >
                  Official Portal
                </Link>
              </div>
            </section>

            <figure className="hero-visual">
              <img
                className="hero-photo"
                src={heroPhoto}
                alt="Construction workers and a crane at a road infrastructure project in Andhra Pradesh, India"
              />
              <figcaption>
                <details>
                  <summary>Photo credits</summary>
                  <span>
                    Photo:{' '}
                    <a
                      href="https://commons.wikimedia.org/wiki/File:Construction_workers_and_a_crane_in_Andhra_Pradesh.png"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Narendra Modi via Wikimedia Commons
                    </a>
                    {' · '}
                    <a
                      href="https://creativecommons.org/licenses/by/3.0/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      CC BY 3.0
                    </a>
                  </span>
                </details>
              </figcaption>
            </figure>
          </div>
        </section>

        <section
          className="about-section"
          id="about"
          aria-labelledby="about-title"
        >
          <div className="about-inner">
            <div className="about-heading">
              <p className="eyebrow">WHY GRAMWATCH</p>
              <h2 id="about-title">
                Making Local Infrastructure Transparent. Giving Citizens a Voice.
              </h2>
              <p className="about-description">
                GramWatch helps citizens access information about village
                infrastructure projects, report problems in Telugu or English, and follow
                the actions taken.
              </p>
            </div>

            <div className="about-grid">
              <article className="about-card about-card--projects">
                <div className="about-card__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 20h14M7 20V9l5-4 5 4v11M10 12h.01M14 12h.01M10 16h.01M14 16h.01" />
                  </svg>
                </div>
                <p className="about-card__label">PROJECT VISIBILITY</p>
                <h3>Know Your Projects</h3>
                <p>
                  Understand project details, sanctioned amounts, expenditure
                  and progress.
                </p>
              </article>

              <article className="about-card about-card--voice">
                <div className="about-card__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 5h16v12H9l-5 3V5Z" />
                    <path d="M8 9h8m-8 4h5" />
                  </svg>
                </div>
                <p className="about-card__label">CITIZEN VOICE</p>
                <h3>Raise Your Voice</h3>
                <p>Report public-work problems using Telugu or English.</p>
              </article>

              <article className="about-card about-card--accountability">
                <div className="about-card__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="6" cy="5" r="2" />
                    <path d="M6 7v12h7m0 0v-4m0 4 2.5 2.5L20 17m-3-7h3m-3 0 1.5-1.5M17 10l1.5 1.5" />
                  </svg>
                </div>
                <p className="about-card__label">FOLLOW THROUGH</p>
                <h3>Track Accountability</h3>
                <p>
                  Follow complaints, investigation updates, and recorded
                  actions.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          className="workflow-section"
          id="how-it-works"
          aria-labelledby="workflow-title"
        >
          <div className="workflow-inner">
            <header className="workflow-heading">
              <p className="eyebrow">FROM DISCOVERY TO FOLLOW-THROUGH</p>
              <h2 id="workflow-title">How GramWatch Works</h2>
            </header>

            <ol className="workflow-track">
              {workflowStages.map((stage, index) => {
                const isActive = activeStageIndex === index
                const descriptionId = `workflow-description-${stage.id}`

                return (
                  <li
                    className={`workflow-step${isActive ? ' workflow-step--active' : ''}`}
                    key={stage.id}
                  >
                    <button
                      type="button"
                      className={`workflow-stage-button${isActive ? ' workflow-stage-button--active' : ''}`}
                      aria-pressed={isActive}
                      aria-controls="workflow-selected-stage"
                      aria-describedby={descriptionId}
                      onClick={() => setActiveStageIndex(index)}
                    >
                      <span className="workflow-marker">
                        <span className="workflow-marker__number">
                          {stage.number}
                        </span>
                        <span className="workflow-marker__icon">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            focusable="false"
                            aria-hidden="true"
                          >
                            {stage.id === 'discover' && (
                              <>
                                <path d="m3.5 6 5-2 7 2 5-2v14l-5 2-7-2-5 2V6Z" />
                                <path d="M8.5 4v14m7-12v14" />
                              </>
                            )}
                            {stage.id === 'report' && (
                              <>
                                <path d="M4 5h16v12h-9l-7 3V5Z" />
                                <path d="M8 9h8m-8 4h5" />
                              </>
                            )}
                            {stage.id === 'investigate' && (
                              <>
                                <rect x="5" y="4" width="12" height="16" rx="2" />
                                <path d="M8 8h6m-6 4h4m-4 4 1.5 1.5L13 14" />
                                <path d="m17 17 4 4" />
                              </>
                            )}
                            {stage.id === 'track' && (
                              <>
                                <path d="M5 5v14h6m0 0v-4m0 4 2.5 2.5L19 16" />
                                <circle cx="5" cy="5" r="1.5" />
                                <path d="M14 6h5m-5 4h5" />
                              </>
                            )}
                          </svg>
                        </span>
                      </span>
                      <span className="workflow-stage-title">{stage.title}</span>
                      <span
                        className={`workflow-stage-actor${stage.actor === 'Officer action' ? ' workflow-stage-actor--officer' : ''}`}
                      >
                        {stage.actor}
                      </span>
                    </button>
                    <p className="workflow-stage-description" id={descriptionId}>
                      {stage.description}
                    </p>
                  </li>
                )
              })}
            </ol>

            <div
              className="workflow-selected"
              id="workflow-selected-stage"
              aria-live="polite"
              aria-atomic="true"
            >
              <p className="workflow-selected__label">
                Selected stage: {activeStage.number} — {activeStage.title}
              </p>
              <p className="workflow-selected__description">
                {activeStage.description}
              </p>
            </div>
          </div>
        </section>

        <section
          className="features-section"
          id="features"
          aria-labelledby="features-title"
        >
          <div className="features-inner">
            <header className="features-heading">
              <p className="eyebrow">TOOLS FOR SHARED ACCOUNTABILITY</p>
              <h2 id="features-title">Key Features of GramWatch</h2>
              <p>
                Clear project information and complaint follow-through for
                citizens and public servants.
              </p>
            </header>

            <article className="feature-spotlight">
              <div className="feature-spotlight__copy">
                <p className="feature-kicker">01 / PROJECT VISIBILITY</p>
                <h3>PROJECT TRANSPARENCY</h3>
                <p>
                  Help citizens understand project details, sanctioned amounts,
                  expenditure and progress.
                </p>
              </div>

              <figure
                className="feature-preview"
                aria-label="Illustrative interface preview; not live project data"
              >
                <figcaption className="feature-preview__caption">
                  <span>ILLUSTRATIVE PREVIEW</span>
                  <span>Not live project data</span>
                </figcaption>
                <div className="feature-preview__window" aria-hidden="true">
                  <div className="feature-preview__topline">
                    <span />
                    <span />
                    <span />
                  </div>
                  <p className="feature-preview__title">Project overview</p>
                  <div className="feature-preview__row">
                    <span>Project details</span>
                    <i />
                  </div>
                  <div className="feature-preview__row">
                    <span>Sanctioned amount</span>
                    <i />
                  </div>
                  <div className="feature-preview__row">
                    <span>Expenditure</span>
                    <i />
                  </div>
                  <div className="feature-preview__row">
                    <span>Project progress</span>
                    <i />
                  </div>
                </div>
              </figure>
            </article>

            <div className="feature-support">
              <article className="feature-support__item">
                <span className="feature-support__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 5h16v12h-9l-7 3V5Z" />
                    <path d="M12 8v5m0 3h.01" />
                  </svg>
                </span>
                <div>
                  <p className="feature-support__number">02</p>
                  <h3>TELUGU &amp; ENGLISH VOICE COMPLAINTS</h3>
                  <p>
                    Make it easier for citizens to report public-work problems
                    in their preferred language.
                  </p>
                </div>
              </article>

              <article className="feature-support__item">
                <span className="feature-support__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 10.5c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z" />
                    <circle cx="12" cy="10" r="2.2" />
                    <path d="M16.5 4.5h3m-1.5-1.5v3" />
                  </svg>
                </span>
                <div>
                  <p className="feature-support__number">03</p>
                  <h3>GPS &amp; PHOTO EVIDENCE</h3>
                  <p>
                    Allow complaints to include location and supporting
                    photographs.
                  </p>
                </div>
              </article>

              <article className="feature-support__item">
                <span className="feature-support__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="5" cy="6" r="2" />
                    <circle cx="5" cy="18" r="2" />
                    <path d="M5 8v8m5-9h9m-9 5h9m-9 5h9" />
                  </svg>
                </span>
                <div>
                  <p className="feature-support__number">04</p>
                  <h3>COMPLAINT TRACKING</h3>
                  <p>
                    Help citizens follow complaint status, investigation
                    updates and recorded actions.
                  </p>
                </div>
              </article>

              <article className="feature-support__item">
                <span className="feature-support__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="5" y="4" width="14" height="17" rx="2" />
                    <path d="M9 4V3h6v1m-6 7h6m-6 4h3m3 1 1.5 1.5L22 14" />
                  </svg>
                </span>
                <div>
                  <p className="feature-support__number">05</p>
                  <h3>OFFICER ACCOUNTABILITY</h3>
                  <p>
                    Allow officers to review complaints, record investigation
                    findings and document actions taken.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="matters-section" aria-labelledby="matters-title">
          <div className="matters-inner">
            <header className="matters-heading">
              <p className="eyebrow">SHARED RESPONSIBILITY</p>
              <h2 id="matters-title">Why GramWatch Matters</h2>
            </header>

            <div className="matters-dialogue">
              <article className="matters-perspective matters-perspective--citizens">
                <p className="matters-perspective__label">CITIZENS / 01</p>
                <h3>Know what is happening. Make your voice heard.</h3>
                <p>
                  Understand local projects, report problems in Telugu or
                  English, and follow complaint progress.
                </p>
              </article>

              <div className="matters-connector">
                <svg
                  viewBox="0 0 64 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M4 12h56m-8-8 8 8-8 8M12 4l-8 8 8 8" />
                  <circle cx="32" cy="12" r="3" fill="currentColor" />
                </svg>
                <p>Shared accountability</p>
              </div>

              <article className="matters-perspective matters-perspective--officers">
                <p className="matters-perspective__label">OFFICERS / 02</p>
                <h3>Review concerns. Make follow-through visible.</h3>
                <p>
                  Receive structured complaints, review evidence, record
                  inspection findings, and communicate actions transparently.
                </p>
              </article>
            </div>

            <footer className="matters-impact">
              <p className="matters-impact__label">THE IMPACT</p>
              <h3>
                Better communication. Transparent records. Stronger public
                accountability.
              </h3>
            </footer>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__main">
            <div className="site-footer__identity">
              <a className="footer-brand" href="#home" aria-label="GramWatch home">
                <span className="brand-mark" aria-hidden="true">
                  <svg
                    viewBox="0 0 40 40"
                    fill="none"
                    focusable="false"
                    aria-hidden="true"
                  >
                    <path
                      d="M20 35s10-10.1 10-19.2a10 10 0 1 0-20 0C10 24.9 20 35 20 35Z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M14.4 15.3c1.4-2.1 3.3-3.2 5.6-3.2s4.2 1.1 5.6 3.2c-1.4 2.1-3.3 3.2-5.6 3.2s-4.2-1.1-5.6-3.2Z"
                      fill="currentColor"
                    />
                    <circle cx="20" cy="15.3" r="1.5" fill="#176b58" />
                    <path
                      d="m16.8 23 2.2 2.2 4.4-4.4"
                      stroke="#a9d8b7"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="brand-name">GramWatch</span>
              </a>
              <p className="site-footer__tagline">
                Track Projects. Verify Progress. Raise Your Voice.
              </p>
              <p className="site-footer__description">
                GramWatch helps citizens understand local infrastructure, report
                concerns, and follow the actions taken.
              </p>
            </div>

            <nav className="site-footer__navigation" aria-label="Footer navigation">
              <div className="site-footer__link-group">
                <h2>Explore</h2>
                <ul>
                  <li><a href="#home">Home</a></li>
                  <li><a href="#about">About</a></li>
                  <li><a href="#how-it-works">How It Works</a></li>
                  <li><a href="#features">Features</a></li>
                </ul>
              </div>
              <div className="site-footer__link-group">
                <h2>Portals</h2>
                <ul>
                  <li><Link to="/citizen">Citizen Portal</Link></li>
                  <li><Link to="/official">Official Portal</Link></li>
                </ul>
              </div>
            </nav>
          </div>

          <div className="site-footer__meta">
            <p>
              Demonstration project data is illustrative and not official
              government data.
            </p>
            <p>© {new Date().getFullYear()} GramWatch. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default HomePage
