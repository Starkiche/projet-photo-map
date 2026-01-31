# Copilot Instructions for photo-map

## Project Overview
- **Framework:** Vue 3 (with Vite)
- **State Management:** Pinia
- **Routing:** Vue Router
- **UI Library:** Vuetify (beta)
- **Testing:** Vitest + @vue/test-utils
- **Type Checking:** TypeScript with `vue-tsc`

## Key Files & Structure
- `src/main.ts`: App entry point. Sets up Pinia, router, and mounts the app.
- `src/App.vue`: Root component. Renders `<RouterView />`.
- `src/router/index.ts`: Router setup. Add routes here.
- `src/stores/counter.ts`: Example Pinia store (composition API style).
- `src/__tests__/App.spec.ts`: Example unit test using Vitest and Vue Test Utils.

## Developer Workflows
- **Install dependencies:**
  ```sh
  npm install
  ```
- **Start dev server (hot reload):**
  ```sh
  npm run dev
  ```
- **Type check:**
  ```sh
  npm run type-check
  ```
- **Build for production:**
  ```sh
  npm run build
  ```
- **Run unit tests:**
  ```sh
  npm run test:unit
  ```
- **Lint & format:**
  ```sh
  npm run lint
  npm run format
  ```

## Project-Specific Conventions
- **TypeScript + Vue:** Use `vue-tsc` for type checking `.vue` files. Do not use plain `tsc`.
- **Pinia stores:** Use the composition API (`defineStore` with a function).
- **Testing:** Place tests in `src/__tests__`. Use Vitest and `@vue/test-utils`.
- **Linting:** Both ESLint and Oxlint are used. Run both via `npm run lint`.
- **Formatting:** Use Prettier via `npm run format` (targets `src/`).

## Integration & Patterns
- **Router:** Add new routes in `src/router/index.ts`.
- **State:** Add new stores in `src/stores/` using the Pinia pattern from `counter.ts`.
- **UI:** Vuetify is installed but not yet used in the root component.
- **Testing:** Example test expects the root app to render "You did it!" (update as needed).

## Editor & Tooling
- **Recommended:** VS Code + Volar extension (not Vetur) for best TypeScript/Vue support.
- **Browser:** Use Vue.js devtools for debugging components.

## References
- See `README.md` for more details on setup and tooling.
- See `package.json` for all scripts and dependencies.

---

**When adding new features, follow the patterns in `src/` and update this file if you introduce new conventions or workflows.**
