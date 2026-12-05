# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Engineers studying on their own: learning technical topics and working toward a promotion (for example SDE → Principal at Microsoft). They run Learn Anything's `/learn` commands inside their AI coding tool (Claude Code, Cursor, Codex…), then open the dashboard (`npx learn-anything-cli serve`, local) to see their plan, read lessons, check progress and take quizzes.

## Product Purpose

Learn Anything turns an AI coding assistant into a tutor. The CLI installs skills/commands for 30+ AI tools; the skills write learning state to `./.learn/` (knowledge maps, lesson notes, exercises, quiz decks, skill matches). The dashboard is a local, read-mostly companion that makes progress, lessons and the next step obvious. Success: the learner always knows where they stand and what to do next, and studies more.

## Positioning

The AI writes, the page shows. Teaching happens in the learner's own AI tool; the dashboard never pretends to run the AI. It renders what the skills wrote, copies the right command, and updates live when files change. Everything is local files the learner owns.

## Operating Context

- Learner switches between the AI tool (terminal/editor) and the dashboard in a browser tab on localhost.
- Data lives in `.learn/topics/<topic>/` (state.json, knowledge-map.md, sessions/, exercises/, quizzes/, match.json, reports/) plus `.learn/career-levels.json` and `.learn/profile/`.
- Career tracks: company ladders (levels, optional comp) linked to a course topic whose domains are promotions.

## Capabilities and Constraints

- Views: dashboard of topics, topic page (Knowledge map / Progress / Skill match), career levels comparison, onboarding (resume + LinkedIn → skill match), file viewer, quiz modal, search.
- Skill match rates every lesson green / yellow / red with evidence; lessons combine explain → practice → quiz.
- Live reload over SSE when files change.
- Personal data (profile, match.json, reports) must never be published or sent anywhere.
- Vue 3 + Vite + Tailwind v4; i18n en and zh-CN exist and stay.

## Brand Commitments

- The user chose **Untitled UI** as the design system to move to (binding visual constraint; this is a Vue app, so it is adopted as tokens and component patterns, not the React library).

## Evidence on Hand

- Real course: `~/.learn/topics/microsoft-principal-engineer` (27 lessons with notes, exercises, quizzes).
- Example profile/match (personal, local only; never publish).
- No testimonials, metrics or users to cite; do not invent any.

## Product Principles

1. The AI writes, the page shows: make the next command obvious and copyable; never fake AI actions in the browser.
2. Always answer "where am I, what next?" within one glance.
3. Local-first and private: minimal network calls, only opt-in (video thumbnails, logos); personal data stays on the machine.
4. Calm, focused study surface: restraint over decoration.

## Accessibility & Inclusion

- Light and dark mode on every screen.
- WCAG AA contrast for text and controls; full keyboard access.
