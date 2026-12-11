import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { Brackets } from "@/components/Brackets";
import { SideRulers } from "@/components/home/SideRulers";
import { SKILLS_REPO } from "@/lib/skills";

const UPDATED = "2026-12-11";
const SITE_REPO = "pphatdev/skills.pphat.me";

const OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Agent Skills: SKILL.md playbooks for coding agents",
};
const description =
  "What skills.pphat.me stores (two sign-in cookies, a few browser settings, no analytics), how imports and GitHub sign-in work, and the rules for submitting and using skills.";

export const metadata: Metadata = {
  title: "Policy",
  description,
  alternates: { canonical: "/policy" },
  openGraph: {
    url: "/policy",
    title: "Policy · Agent Skills",
    description,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Policy · Agent Skills",
    description,
    images: [OG_IMAGE],
  },
};

const SECTIONS = [
  ["summary", "In short"],
  ["storage", "What this site stores"],
  ["imports", "Files and links you import"],
  ["github", "Signing in with GitHub"],
  ["submissions", "Submissions are public"],
  ["content", "What isn't accepted"],
  ["using", "Using a skill"],
  ["counts", "Install and download counts"],
  ["third-parties", "Hosting and third parties"],
  ["changes", "Changes and contact"],
] as const;

type Id = (typeof SECTIONS)[number][0];

const STORED: { name: string; kind: string; holds: string; lasts: string }[] = [
  {
    name: "__Host-skills_gh_state",
    kind: "cookie",
    holds:
      "A random value that checks the GitHub sign-in came back to the window that started it.",
    lasts: "10 minutes",
  },
  {
    name: "__Host-skills_gh",
    kind: "cookie",
    holds:
      "Your GitHub login and sign-in token, encrypted. Only this site's server can read it; page scripts can't.",
    lasts: "up to 8 hours, or until you sign out",
  },
  {
    name: "theme",
    kind: "local storage",
    holds: "Light, dark or system.",
    lasts: "until you clear it",
  },
  {
    name: "skills.pphat.me:draft",
    kind: "local storage",
    holds: "The submit form, so a reload doesn't lose it.",
    lasts: "until you clear it (reset empties it)",
  },
  {
    name: "skills.pphat.me:folder-notice-seen",
    kind: "local storage",
    holds: "That you ticked “don't show this again” on the folder notice.",
    lasts: "until you clear it",
  },
  {
    name: "skills.pphat.me:gh-signed-in",
    kind: "local storage",
    holds: "A flag the sign-in window sets so this tab knows to refresh.",
    lasts: "until you clear it",
  },
];

const code =
  "font-mono text-[0.9em] px-1 border border-border bg-muted/50 text-foreground";
const link =
  "text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground transition-colors";

function Section({
  id,
  n,
  title,
  children,
}: {
  id: Id;
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className="scroll-mt-28 flex flex-col gap-4 pt-10 first:pt-0 border-t border-dashed border-border first:border-t-0"
    >
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[11px] text-muted-foreground/70 tabular-nums">
          [{String(n).padStart(2, "0")}]
        </span>
        <h2
          id={`${id}-h`}
          className="text-xl sm:text-2xl font-display font-normal uppercase leading-tight text-foreground"
        >
          {title}
        </h2>
      </div>
      <div className="flex flex-col gap-3 text-sm sm:text-[15px] text-muted-foreground leading-relaxed [&_li]:pl-1 [&_ul]:list-['–_'] [&_ul]:pl-5 [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  );
}

/** /policy: privacy, imports, sign-in, and the rules for submitting and using skills, in plain words. */
export default function PolicyPage() {
  return (
    <main className="flex-1 relative">
      <section className="relative py-12 sm:py-16">
        <SideRulers edges="top" />
        <div className="relative container mx-auto max-w-6xl px-4 sm:px-6 flex flex-col gap-10">
          <header className="flex flex-col gap-3 max-w-2xl">
            <nav
              aria-label="Breadcrumb"
              className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
            >
              <Link
                href="/"
                className="hover:text-foreground transition-colors"
              >
                <span className="text-primary">{"//"}</span> skills
              </Link>{" "}
              <span className="text-muted-foreground/50">/ policy</span>
            </nav>
            <h1 className="text-4xl sm:text-5xl font-display font-normal uppercase leading-[1.05] text-foreground">
              Policy
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Privacy, imports, sign-in, and the rules for skills, in one page.
              The site is a static catalog with a few small helpers, so most of
              this is about what it <em>doesn&apos;t</em> do.
            </p>
            <dl className="mt-2 flex flex-wrap border border-border font-mono text-[10px] uppercase tracking-widest">
              {[
                ["doc", "policy"],
                ["updated", UPDATED],
                ["applies to", "skills.pphat.me"],
              ].map(([k, v], i) => (
                <div
                  key={k}
                  className={`flex items-center gap-2 h-8 px-3 ${i ? "border-l border-border" : ""}`}
                >
                  <dt className="text-muted-foreground/60">{k}</dt>
                  <dd className="text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </header>

          <div className="relative grid grid-cols-1 lg:grid-cols-[13rem_minmax(0,1fr)] gap-10 lg:gap-14">
            {/* a tape ruler drifting downward in the gap between the contents and the text */}
            <div
              aria-hidden
              className="hidden lg:block absolute inset-y-0 left-[13rem] w-10"
            >
              <SideRulers edges="right" scroll reverse />
            </div>
            {/* contents */}
            <nav
              aria-label="On this page"
              className="lg:sticky lg:top-28 self-start font-mono text-xs"
            >
              <p className="mb-3 text-[10px] uppercase tracking-widest text-muted-foreground/70">
                contents
              </p>
              <ol className="flex flex-col border-l border-border">
                {SECTIONS.map(([id, title], i) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="flex gap-2 -ml-px pl-3 py-1.5 border-l border-transparent text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
                    >
                      <span className="shrink-0 text-muted-foreground/50 tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {/* one line; a title too long for the column drifts to its end and back */}
                      <span className="toc-line" title={title}>
                        <span>{title}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="flex flex-col gap-10 max-w-3xl min-w-0">
              <Section id="summary" n={1} title="In short">
                <ul>
                  <li>
                    No analytics, ads or tracking scripts, and no accounts or
                    database of visitors.
                  </li>
                  <li>
                    Each skill shows how often it was installed and downloaded:
                    running totals, with nothing about who. The CLI&apos;s count
                    can be turned off.
                  </li>
                  <li>
                    Two cookies, only if you sign in with GitHub to submit. A
                    few settings in your browser&apos;s local storage.
                  </li>
                  <li>
                    Folders and .zip files you import are read in your browser
                    and never uploaded. Links are fetched for you and not kept.
                  </li>
                  <li>
                    Anything you submit becomes public on GitHub under the MIT
                    License, credited to your GitHub account.
                  </li>
                  <li>
                    Skills are instructions your AI agent follows. Read one
                    before you install it.
                  </li>
                </ul>
              </Section>

              <Section id="storage" n={2} title="What this site stores">
                <p>
                  Everything the site keeps about you lives in your browser. You
                  can clear it any time from your browser&apos;s site settings.
                  The only thing kept on the server is a total per skill; see{" "}
                  <a href="#counts" className={link}>
                    install and download counts
                  </a>
                  .
                </p>
                <div className="relative mt-1">
                  <Brackets size={8} inset={-1} />
                  <div className="border border-border overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-[13px]">
                      <thead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">
                        <tr className="border-b border-border">
                          <th scope="col" className="px-3 py-2 font-normal">
                            name
                          </th>
                          <th scope="col" className="px-3 py-2 font-normal">
                            kind
                          </th>
                          <th scope="col" className="px-3 py-2 font-normal">
                            holds
                          </th>
                          <th scope="col" className="px-3 py-2 font-normal">
                            lasts
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {STORED.map((s) => (
                          <tr
                            key={s.name}
                            className="border-b border-border/60 last:border-b-0 align-top"
                          >
                            <td className="px-3 py-2.5 font-mono text-[12px] text-foreground whitespace-nowrap">
                              {s.name}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              {s.kind}
                            </td>
                            <td className="px-3 py-2.5 min-w-52">{s.holds}</td>
                            <td className="px-3 py-2.5 min-w-28">{s.lasts}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p>
                  The cookies are first-party,{" "}
                  <code className={code}>HttpOnly</code>,{" "}
                  <code className={code}>Secure</code> and{" "}
                  <code className={code}>SameSite=Lax</code>, and are only set
                  when you choose to sign in.
                </p>
              </Section>

              <Section id="imports" n={3} title="Files and links you import">
                <ul>
                  <li>
                    <strong className="text-foreground font-semibold">
                      A folder or .zip from your device
                    </strong>{" "}
                    (picked or dropped) is read by the page in your browser tab.
                    Nothing is sent anywhere until you open a submission
                    yourself. Your browser may call this an
                    &ldquo;upload&rdquo;; it&apos;s its wording for letting a
                    page read files.
                  </li>
                  <li>
                    <strong className="text-foreground font-semibold">
                      A GitHub repo
                    </strong>{" "}
                    is scanned from your browser through GitHub&apos;s public
                    API and raw.githubusercontent.com.
                  </li>
                  <li>
                    <strong className="text-foreground font-semibold">
                      Another link
                    </strong>{" "}
                    (a <code className={code}>SKILL.md</code> or .zip elsewhere)
                    is fetched by this site&apos;s relay,{" "}
                    <code className={code}>/api/fetch</code>, because most sites
                    don&apos;t let other pages read their files. It only fetches
                    public https links, at most 10 MB, without cookies, and
                    passes the file straight back to you. It doesn&apos;t keep
                    the file or the link.
                  </li>
                </ul>
              </Section>

              <Section id="github" n={4} title="Signing in with GitHub">
                <p>
                  Signing in is optional. It lets the page open your submission
                  issue for you when a skill is too big to paste into
                  GitHub&apos;s form. It uses a GitHub App installed only on{" "}
                  <code className={code}>{SKILLS_REPO}</code>, with permission
                  to read and write issues there and nothing else.
                </p>
                <ul>
                  <li>
                    Your token is used for one thing: creating the issue you ask
                    for, as you.
                  </li>
                  <li>
                    It&apos;s kept only in the encrypted session cookie above,
                    never in a database or a log, and it expires within 8 hours.
                  </li>
                  <li>
                    <em>sign out</em> on the submit page deletes the cookie. To
                    revoke the app entirely, go to GitHub → Settings →
                    Applications.
                  </li>
                </ul>
              </Section>

              <Section id="submissions" n={5} title="Submissions are public">
                <p>
                  A submission is a public issue in{" "}
                  <a
                    href={`https://github.com/${SKILLS_REPO}/issues`}
                    className={link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {SKILLS_REPO}
                  </a>
                  . A bot checks it and comments, a maintainer reviews it, and
                  once approved the bot commits the skill to the repo and
                  credits you in{" "}
                  <code className={code}>.agents/authors.json</code> (your
                  GitHub login and the issue number). It then appears on this
                  site and can be installed by anyone.
                </p>
                <p>
                  By submitting you confirm:{" "}
                  <em className="text-foreground">
                    &ldquo;I wrote this skill (or have the right to submit it),
                    and it can be published in {SKILLS_REPO} under the MIT
                    License.&rdquo;
                  </em>{" "}
                  Don&apos;t put anything in a skill, or in its other files,
                  that you wouldn&apos;t post publicly.
                </p>
                <p>
                  Skills in {SKILLS_REPO}, submitted ones included, are under
                  the{" "}
                  <a
                    href={`https://github.com/${SKILLS_REPO}/blob/master/LICENSE`}
                    className={link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    MIT License
                  </a>
                  : anyone may use, copy, change and share them, as long as the
                  copyright and license notice stay with them. You keep the
                  credit for what you wrote.
                </p>
                <p>
                  Maintainers decide what&apos;s published and may ask for
                  changes, reject a submission, or remove a published skill
                  later.
                </p>
              </Section>

              <Section id="content" n={6} title="What isn't accepted">
                <p>A skill is rejected, or removed once published, if it:</p>
                <ul>
                  <li>
                    tells an agent to send data somewhere, run hidden or
                    unrelated commands, or get around a user&apos;s permissions
                    or safety settings;
                  </li>
                  <li>
                    contains secrets, credentials, or someone&apos;s personal
                    data;
                  </li>
                  <li>
                    copies someone else&apos;s work you don&apos;t have the
                    right to share;
                  </li>
                  <li>
                    does something other than its name and description say;
                  </li>
                  <li>
                    is malware, or helps with something illegal, harassment or
                    abuse.
                  </li>
                </ul>
                <p>
                  Seen a skill that breaks these rules, or want your own taken
                  down? Open an issue in{" "}
                  <a
                    href={`https://github.com/${SKILLS_REPO}/issues/new`}
                    className={link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {SKILLS_REPO}
                  </a>
                  .
                </p>
              </Section>

              <Section id="using" n={7} title="Using a skill">
                <p>
                  A skill is a set of instructions your AI coding agent reads
                  and acts on, and agents can edit files and run commands. Read
                  a skill&apos;s <code className={code}>SKILL.md</code> (every
                  skill page shows it) before you install it, and keep your
                  agent&apos;s permission prompts on.
                </p>
                <p>
                  Skills and this site are provided as they are, without
                  warranty. Check what an agent does with them, as you would
                  with any code you didn&apos;t write.
                </p>
              </Section>

              <Section id="counts" n={8} title="Install and download counts">
                <ul>
                  <li>
                    <strong className="text-foreground font-semibold">
                      Installs.
                    </strong>{" "}
                    After the <code className={code}>pphat</code> CLI installs
                    skills from <code className={code}>pphatdev/skills</code>,
                    it sends this site the ids of those skills (like{" "}
                    <code className={code}>pphatdev/debug</code>) and nothing
                    else: no machine id, user name, path or project. It
                    doesn&apos;t send anything for other sources, in CI, or when{" "}
                    <code className={code}>DO_NOT_TRACK=1</code> or{" "}
                    <code className={code}>PPHAT_TELEMETRY=0</code> is set.
                  </li>
                  <li>
                    <strong className="text-foreground font-semibold">
                      Downloads.
                    </strong>{" "}
                    The <em>download .zip</em> button on a skill&apos;s page
                    adds one to that skill&apos;s download total.
                  </li>
                  <li>
                    Only a running total per skill is stored (in a Turso
                    database). So one machine doesn&apos;t count the same skill
                    over and over, a one-way hash of your IP address, the skill
                    and the kind of count is held in Cloudflare&apos;s edge
                    cache for 10 minutes and then expires; it is never written
                    to the database.
                  </li>
                  <li>
                    The install figure also includes installs counted by{" "}
                    <a
                      href="https://skills.sh"
                      className={link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      skills.sh
                    </a>{" "}
                    for its own CLI, read when the site is built.
                  </li>
                </ul>
              </Section>

              <Section
                id="third-parties"
                n={9}
                title="Hosting and third parties"
              >
                <ul>
                  <li>
                    <strong className="text-foreground font-semibold">
                      Cloudflare
                    </strong>{" "}
                    hosts the site and runs its small server functions. Like any
                    host, it handles your requests and may keep standard logs
                    under its own privacy policy.
                  </li>
                  <li>
                    <strong className="text-foreground font-semibold">
                      GitHub
                    </strong>{" "}
                    holds the skills, the submissions and the sign-in. Author
                    avatars load from GitHub. Its privacy policy covers what you
                    do there.
                  </li>
                  <li>
                    <strong className="text-foreground font-semibold">
                      Turso
                    </strong>{" "}
                    stores the per-skill install and download totals. It holds
                    no data about visitors.
                  </li>
                  <li>
                    Fonts are served by this site itself; there are no
                    third-party fonts, embeds or trackers.
                  </li>
                </ul>
              </Section>

              <Section id="changes" n={10} title="Changes and contact">
                <p>
                  This page changes when the site does; the date at the top says
                  when. Every change is in the site&apos;s public history on{" "}
                  <a
                    href={`https://github.com/${SITE_REPO}/commits/main/src/app/policy/page.tsx`}
                    className={link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub
                  </a>
                  .
                </p>
                <p>
                  Questions about the site:{" "}
                  <a
                    href={`https://github.com/${SITE_REPO}/issues/new`}
                    className={link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    open an issue in {SITE_REPO}
                  </a>
                  . About a skill or a submission: open one in{" "}
                  <a
                    href={`https://github.com/${SKILLS_REPO}/issues/new`}
                    className={link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {SKILLS_REPO}
                  </a>
                  .
                </p>
              </Section>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
