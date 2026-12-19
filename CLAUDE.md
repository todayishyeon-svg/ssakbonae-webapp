# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

싹보내 (SsakBonae) is a responsive PWA that lets a single 50–60-year-old farm owner manage customers, products, orders and shipping labels from a phone. The repo has:

- `PRD/싹보내 (SsakBonae) PRD.md`: the full spec. Read the relevant section before building any feature. It defines 59 requirements with IDs (AUTH, CUS, GRD, PRD, ORD, C24, SHP, DSH, CRR) and 16 screens (S01–S16), marked P0 (first release) or P1 (within 2 weeks after release).
- `image/log/`: confirmed logo assets (wordmark, box-symbol logo) and cover images.
- `app/`: the React app, built from the Claude Design canvas (artifact `089daaa1-25c4-4245-931e-e1bcd925ad59`: mobile 390, tablet 820 and desktop 1440 prototypes). The visual source of truth is that design. Where it differs from the PRD, the design wins; for example, primary buttons are black, not green.
- `design/data/sample-cafe24-orders.csv`: the PRD §7-5 sample, used by the tests.

We skipped the plain-HTML mockup phase and went straight to the React app. Firebase is not connected yet: data lives in localStorage, and login is simulated (`auth/AuthContext.jsx`).

## Commands (run in `app/`)

- `npm install`: the `xlsx` package comes from the SheetJS CDN tarball, not npm.
- `npm run dev`: Vite on port 5173 (`host: true`, so phones on the same LAN can open it).
- `npm run build` / `npm run preview`
- `npm test`: Vitest. To run one test: `npx vitest run -t "주문번호로 묶고"`. Tests live in `src/lib/lib.test.js` and cover the Cafe24 parser, CSV export, phone, dates, stats, SMS and tracking.

## App layout (`app/src`)

- `routes.jsx`: `createBrowserRouter`. Route `handle` flags:
  - `tab`: the active mobile tab.
  - `nav`: the active tablet/desktop menu item.
  - `form`: hides the mobile tab bar.
  - `split`: on tablet and desktop, the page manages its own scroll (list | detail split, or table + drawer).
- `layouts/Layouts.jsx`: `AppShell` picks `MobileLayout` / `TabletLayout` / `DesktopLayout` from `useBreakpoint()`.
- `components/Page.jsx`: every screen renders `<Page title back actions fab footer narrow>`.
  - On mobile it draws the sticky header, the floating button and the sticky footer.
  - On tablet and desktop it draws a title bar with action buttons.
  - It applies the font-size `zoom` from settings.
- `data/DataContext.jsx`:
  - It subscribes to every collection through `repo`.
  - It exposes data plus `actions`, which hold all writes and business rules (customer auto-create, cafe24 import, tracking save → shipped, hide used couriers).
  - Status actions return an `undo` function for the 5-second toast.
  - Customer aggregates are computed from orders (`lib/stats.js`), not stored.
- `components/Feedback.jsx`: `showToast(msg, {undo})`, `saved()` and `await confirm({...})`.
- Styles: `styles/tokens.css` (tokens + Pretendard fonts in `public/fonts`), `components.css` (design classes such as `.btn`, `.tg`, `.ocard`, `.slip`, `.fsec`, …, with the same names as the design) and `layouts.css`.
- Order list filters live in the URL query (`q`, `period`, `tab`, `from`, `to`, `sort`, `dir`).

## Planned build phases (PRD §8-1)

1. **Design mockups (`design/`)**: plain HTML/CSS/JS with no build step. `mobile.html`, `tablet.html` and `desktop.html` all share `js/store.js` (localStorage), so data entered on one page shows on the others. `js/sample-data.js` seeds 20 customers, 8 products and 60 orders through "샘플 넣기 / 모두 지우기" buttons.
2. **React app (`app/`)**: React 18 + Vite (TypeScript optional), React Router 6, CSS Modules + `styles/tokens.css`. It replaces the three mockup pages with one app. Breakpoint layouts (`MobileLayout` 0–767px, `TabletLayout` 768–1279px, `DesktopLayout` ≥1280px) are swapped with media queries and a `useBreakpoint()` hook.
3. **Firebase (`app/`)**: Auth (Google), Firestore, Hosting. There is no backend server. It runs on the free Spark plan, with no Firebase Storage because the app stores no photos.
4. **Python admin scripts (`scripts/`)**: `firebase-admin` + pandas, for localStorage-JSON → Firestore migration and backups.

## Core architecture rules

- **Screens touch data only through the repository adapter** (`app/src/data/repository.js`), which exposes `list/get/add/update/remove/subscribe(col, …)`. `VITE_STORAGE=local|firestore` picks `localAdapter` or `firestoreAdapter`, so the localStorage → Firestore switch must need no screen changes. localStorage keys are versioned: `ssakbonae:v1:{col}`. The local adapter dispatches a `ssak:change` event and listens to `storage` events for `subscribe`.
- **Data lives under `users/{uid}/`** in the subcollections `customers`, `products`, `orders`, `grades` and `couriers`. Settings (farm info, SMS templates, `cafe24Mapping`, defaults) are stored on the `users/{uid}` doc. Security rules allow only the owner to read or write (PRD §7-2). Field lists are in PRD §7-1.
- **Search and aggregation run in the browser**: subscribe with `onSnapshot`, keep the results in memory, and filter after a 300ms debounce. Phone search compares digits only (`phoneDigits.includes()`). Records keep a precomputed `searchText`.
- **Orders snapshot product data**: `items[] = {productId, name, spec, price, qty}`, copied when the order is saved. Editing a product must never change past orders.
- **Customer aggregates** (`totalAmount`, `orderCount`, `lastOrderDate`) are updated in the same `writeBatch` as every order create, delete or clone, and are reverted when one is cancelled.
- **Dates**: `orderDate` is a KST `YYYY-MM-DD` string used for day/week/month range queries; `orderedAt` is a Timestamp used for sorting. Use dayjs with the Asia/Seoul timezone, and weeks start on Monday.
- **Order cloning (§7-10)**: copy only buyer fields and items (`structuredClone`), then reset status, payment and courier. Set `copiedFrom`, and never modify the source order.
- **Cafe24 import is file-only** (no API). SheetJS parses .xlsx/.csv, and a CSV that isn't UTF-8 falls back to EUC-KR (`codepage: 949`). Columns map through `CAFE24_ALIASES`, and manual mappings are saved to `cafe24Mapping`. Rows are grouped by `주문번호` into one order each. Orders whose `cafe24OrderNo` already exists are skipped, and imports default to `paid: true`. The total payment amount repeats on each row, so count it once and compute line amounts as price × qty. Test file: `design/data/sample-cafe24-orders.csv` (format in PRD §7-5).
- **Label (송장) CSV export** starts with a UTF-8 BOM, quotes values that contain commas, quotes or newlines, and formats phone numbers as `010-1234-5678`. Per-courier column layouts are defined in `lib/couriers.js`, and an .xlsx export option is offered too.
- **Couriers are user-editable data**, not constants. The 5 defaults (PRD §7-7) are seeded on first login. `trackingUrl` holds a `{운송장번호}` slot; if it is missing, open the homepage and copy the tracking number to the clipboard. A courier already used by orders is hidden (`active: false`), not deleted. Orders also store `courierName`.
- **SMS and phone calls use native links only**: `sms:` (`&body=` on iOS, `?body=` elsewhere) and `tel:`. On PC the SMS button copies the text instead. Saving a tracking number sets `shipStatus: 'sent'` and `shippedAt`.
- **Auth**: `signInWithRedirect` on mobile/tablet, `signInWithPopup` on PC, `browserLocalPersistence`. Detect in-app browsers (KakaoTalk, etc.) and show an "open in Chrome/Safari" notice. First login creates the user doc, the 2 default grades (일반회원, 정회원) and the 5 default couriers.
- **Persistence**: Firestore `persistentLocalCache`. Order forms in progress are auto-saved to `sessionStorage` so a refresh doesn't lose input.

## UI rules for elderly users (PRD §4)

These are hard requirements, not style preferences:

- Body text ≥18px; dashboard numbers 32px (40px on PC). Buttons, inputs and touch targets ≥56px, with ≥12px between them. Contrast ≥4.5:1, and 7:1 for key numbers.
- Every icon has a Korean text label; no icon-only buttons. **No English terms in the UI**: CSV → "송장 파일", Dashboard → "오늘 현황".
- Labels always sit above inputs; never use a placeholder as the label. Forms use a single column on mobile. Use `inputmode="numeric"` for numbers.
- Deletes always show a confirm dialog. A status toggle shows a 5-second "되돌리기" (undo) toast. Saving shows a "저장했어요" toast and vibrates the device where supported.
- Status is shown with color and text together (colorblind-safe): 미발송, 발송완료 ✓, 미입금, 입금 ✓.
- Copy uses the polite "~해요" tone. Error messages state the cause and the fix.
- Money is shown in full with `toLocaleString('ko-KR')` + "원"; never abbreviate to 만 units.
- Design tokens (colors, font sizes, radius, spacing) are in PRD §4-4. Keep `tokens.css` as the single source of truth.

## Planned deployment (PRD §8-2)

- `.env`: `VITE_FIREBASE_*` config values plus `VITE_STORAGE=firestore`. Firestore region is `asia-northeast3`.
- `firebase deploy --only firestore:rules,firestore:indexes`, then `npm run build` and `firebase deploy --only hosting`. GitHub Actions will auto-deploy on merge to `main`.
- Indexes: orders(orderDate desc), orders(shipStatus, orderDate), orders(paid, orderDate), orders(cafe24OrderNo).

## Open questions (PRD §8-5)

These still need answers from the farm owner: the real Cafe24 export format, the courier's actual upload template and the shipping-fee policy. Until then, use the placeholder formats in the PRD, and keep alias tables and courier templates easy to edit.
