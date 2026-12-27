# AGENTS.md

## Scope

These instructions apply to the entire `website` branch unless a more specific `AGENTS.md` exists in a subdirectory.

## Project at a glance

This branch contains HANJI's public product website, separate from the desktop application branch.

- Stack: Astro 5, TypeScript (Astro strict config), Tailwind CSS 4 through the Vite plugin, and `lucide-astro`.
- Rendering: static site output, deployed to GitHub Pages.
- Public URL: `https://kurai021.github.io/HANJI/`.
- Astro is configured with `base: "/HANJI"`. Asset and internal URL paths must respect this deployment base.
- The current site is intentionally small: one landing page, a shared layout, global styles, static assets, and a dedicated Pages deployment workflow.
- The website is a product presence and explanation for an independently developed desktop app, not a SaaS funnel or a separate web application.

The website should make HANJI understandable, desirable, and credible while remaining faithful to the released product.

## Product and brand direction

Treat these as product constraints, not optional visual inspiration:

- HANJI is a local, keyboard-first, source-first Markdown editor for people who enjoy writing.
- The Markdown document is the source of truth. Do not describe HANJI as a WYSIWYG editor, word processor, cloud writing service, IDE, or personal-knowledge-management platform.
- The website should communicate a considered writing experience: calm, editorial, typographic, warm, and modern.
- Preserve the established visual language: paper and ink foundations, graphite, clay/terracotta, stone, teal, and sage accents; restrained decoration; strong typography and deliberate composition.
- Avoid generic startup styling: corporate blue, gratuitous gradients, glassmorphism, neumorphism, excessive cards, dashboard patterns, and decorative motion without purpose.
- The brand line is “Made for people who ♥ to write.” Keep the voice human, confident, and specific rather than sales-heavy.
- Do not imply a team, company, commercial service, roadmap commitment, or capability that the project has not established.
- Describe only features and platform support that exist in the released application. When uncertain, inspect the application branch or release artifacts rather than guessing.

## Before making changes

1. Inspect the relevant page, layout, styles, assets, and deployment configuration before editing.
2. Check how the site is built and deployed, including `astro.config.mjs`, `package.json`, `package-lock.json`, and `.github/workflows/deploy-pages.yml`.
3. Preserve the existing branch separation: website work belongs on `website`; do not merge website files into the application branch or change the release workflow.
4. Make the smallest coherent change. Avoid redesigning unrelated sections or introducing a new design system for a local adjustment.
5. Verify whether a claim, screenshot, link, or download target is still accurate before publishing it.
6. Preserve unrelated work and never overwrite assets or content merely to make the page look more consistent.

## Architecture and implementation

### Astro, rendering, and interactive components

- Keep Astro as the site's foundation: it owns routing, page composition, layouts, static generation, and the overall delivery model.
- Static-first is a rendering strategy, not a prohibition on interactive frameworks. Use Astro components and build-time rendering for content that does not need client-side behavior.
- Use Svelte when an interactive or animated experience benefits from component state, lifecycle, transitions, or richer interaction. Good candidates include expressive navigation, interactive product demonstrations, playful editorial details, scroll-aware experiences, and other moments where motion or responsiveness makes the page feel more alive.
- Prefer Svelte for new framework-powered interactive islands unless a concrete requirement makes another framework a better fit. Do not introduce React, Vue, or multiple competing frameworks by default.
- Keep hydration scoped to the components that need it. Use Astro's client directives deliberately; do not hydrate an entire page merely because one component is interactive.
- When Svelte is needed, add and configure the official Astro Svelte integration and its dependencies, keeping the existing static output and GitHub Pages deployment model intact. Update the lockfile and verify the production build.
- Do not add a framework just to wrap a static element or reproduce behavior that HTML and CSS already handle cleanly. Equally, do not avoid Svelte when it materially improves the interaction or creative possibilities.
- Keep page structure and shared document structure in Astro, reusable interactive experiences in focused Svelte components, shared behavior in focused utilities, and presentation in the existing styling system.
- Avoid unnecessary component architecture, but allow the complexity justified by a genuinely richer experience.
- Keep TypeScript strict. Avoid `any`, unsafe casts, non-null assertions, and suppression comments unless there is a documented reason.
- Follow the existing code style and formatting in the file being changed. Do not reformat unrelated files.

### URLs and assets

- Treat `/HANJI` as a required deployment base, not an incidental hosting detail.
- Use the existing `asset()` helper in `src/utils/path.ts` for public assets. Do not construct asset paths by hand or bypass the helper without a concrete reason.
- Use Astro's base-aware URL facilities for internal routes and links where applicable. Verify generated URLs against the actual GitHub Pages deployment path.
- Do not assume the site is hosted at the domain root.
- Keep asset filenames and references synchronized. Remove obsolete assets only after checking every reference.
- Prefer appropriately sized, compressed images and SVG for suitable interface illustrations. Avoid shipping unnecessarily large source artwork to the browser.
- Product screenshots must represent the real released application. Do not alter the app UI to fabricate features or a different product state; crop, frame, or annotate outside the application image when needed.
- Provide meaningful alternative text for informative images and empty alternative text for purely decorative images.

### Styling and responsive design

- Extend the established design tokens and CSS variables instead of scattering new hard-coded colors, spacing values, and typography choices.
- Preserve the site's editorial hierarchy, readable line lengths, generous but purposeful whitespace, and clear contrast between display typography and body copy.
- Use responsive layouts deliberately. Check narrow mobile, tablet, and wide desktop widths; do not treat a desktop layout that merely shrinks as responsive design.
- Avoid layout shifts and oversized media. Give images intrinsic dimensions or a stable aspect ratio when practical.
- Keep hover, focus, active, and disabled states coherent with the visual system.
- Respect `prefers-reduced-motion`. Motion must remain optional and must not carry essential information.
- Do not introduce animation, blur, sticky behavior, or scroll effects merely for novelty; consider performance, readability, and touch devices.

## Content and product accuracy

- The landing page is product storytelling, not a complete application manual. Prioritize a clear value proposition, an honest explanation of the writing experience, a small number of meaningful product details, and an obvious route to try the app.
- Keep copy concise, concrete, and natural. Avoid vague superlatives, inflated claims, generic AI-generated marketing language, and repetitive calls to action.
- Do not claim privacy, security, offline behavior, file compatibility, platform support, or feature availability beyond what the product implementation and release actually support.
- Keep release/download links pointed at the intended official GitHub release destination. Do not hard-code a version when the latest-release route is intended.
- Keep navigation labels, section anchors, footer links, and calls to action consistent and functional.
- The primary site language is English. Do not introduce mixed-language interface copy without an explicit product decision.
- If product behavior changes, verify that website copy and screenshots remain accurate. Do not use the website to announce unreleased functionality as if it were available.

## Accessibility, privacy, and performance

- Use semantic landmarks and a logical heading hierarchy. A page should remain understandable without relying on visual styling.
- All interactive controls must be keyboard-operable, have accessible names, expose state where relevant, and show visible focus.
- Mobile navigation must expose its expanded/collapsed state correctly and remain usable with keyboard and touch input.
- Theme controls must communicate their purpose and current behavior accessibly; do not rely on icon appearance alone.
- Maintain readable contrast in both light and dark themes.
- Test reduced-motion behavior and ensure content remains available when JavaScript is unavailable or fails.
- Do not add analytics, tracking pixels, telemetry, advertising scripts, or third-party embeds without explicit approval.
- Treat external font services and other third-party requests as privacy and availability trade-offs. Prefer local or system fallbacks where practical; do not add another external dependency casually.
- Keep JavaScript, CSS, fonts, and images lean. Avoid dependencies for functionality that can be implemented with the platform already in use.

## Dependencies and tooling

- Use the package manager and lockfile already present: npm with `package-lock.json`.
- Use `npm ci` for reproducible local or CI installation. Do not use `npm install` to update the lockfile unintentionally.
- Do not add dependencies, change major versions, or alter build tooling for convenience. Explain the need and impact first.
- The currently defined npm scripts are `dev`, `build`, and `preview`. Do not assume lint, test, or formatting scripts exist.
- Do not add a new toolchain merely to satisfy an imagined quality gate. If a recurring check is genuinely needed, propose the smallest maintainable addition.

## Validation

For changes affecting the site, run the checks that exist:

```sh
npm ci
npm run build
npm run preview
```

- Confirm the production build completes without errors.
- Inspect the built site locally through the preview server, especially after changing routing, asset paths, layout, or interactive behavior.
- Check the deployed-base assumptions: assets and internal links must work under `/HANJI/`, not just at `localhost/`.
- Manually review the affected page at mobile and desktop widths, in light and dark themes, and with reduced motion enabled when relevant.
- Check keyboard navigation, visible focus, link destinations, image alternatives, and browser-console errors for affected interactions.
- If a check cannot be run, say so. Never report a build, preview, accessibility check, or deployment as successful unless it was actually verified.
- A successful local build does not prove that GitHub Pages deployment succeeded. Check the workflow run or deployed site when deployment status matters.

There is currently no dedicated test, lint, or formatting script in `package.json`. Do not claim those checks were run unless such tooling is added and executed.

## GitHub Pages and release boundaries

- The `website` branch has its own GitHub Pages workflow. Preserve its branch trigger, least-privilege permissions, artifact path, and deployment environment unless a requested change requires otherwise.
- Do not move website deployment into the desktop application's release workflow.
- Do not change repository Pages settings, release assets, application versions, tags, or deployment credentials without explicit authorization.
- Do not commit, push, create a pull request, publish a release, or trigger a deployment unless the user asks for that action.
- Never place secrets, access tokens, private URLs, or personal data in source files or generated site content.

## Documentation and completion

- Update relevant documentation when changing the site's architecture, build/deployment process, asset conventions, or content-maintenance workflow.
- Keep instructions consistent with the actual scripts and configuration. Do not invent commands or describe planned tooling as existing.
- In the final report, state what changed and why, which checks were actually run and their results, and any remaining risks or unverified behavior.
- Prefer a small, accurate, maintainable website over unnecessary abstraction or visual complexity.
