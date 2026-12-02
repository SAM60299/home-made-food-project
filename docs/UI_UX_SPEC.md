# UI / UX Specification

Derived from `final2 Home Food & Grocery (1).pdf`.

## Reference pages

- **Page 18:** simulated AI dietary insights, safety notices, source coverage, assistant panel.
- **Page 20:** health and dietary profile, privacy messaging, separate personalization consent.
- **Page 21:** per-report AI consent gate and medical-report upload form.
- **Page 19:** placeholder only; do not treat it as a report-management reference.

The proposal does not show a complete report list/detail screen, so those states use the same account-shell components and privacy language.

## Color tokens

| Token | Hex | Use |
|---|---|---|
| Brand primary | `#557A46` | Primary buttons, links, active states |
| Brand dark | `#3F6133` | Headings, hover, dark green text |
| Cream | `#FFF9F0` | Marketplace/profile canvas |
| Account canvas | `#F7F6F2` | Reports/consent/insights canvas |
| Surface | `#FFFFFF` | Cards and inputs |
| Sage | `#EDF3EA` | Privacy, success, selected navigation |
| Warning | `#FFF6DB` | Safety notices |
| Alert | `#FFF0E9` | Consent required, educational caveats |
| Danger | `#A74D32` | Terracotta warning text |
| Coral | `#D97757` | Small attention accent |
| Text | `#252923` | Primary text |
| Muted | `#697067` | Secondary text |
| Disabled | `#AEBEA4` | Disabled sage buttons |
| Border | `#ECE8DF` | Cards and inputs |
| Dashed border | `#E5E7E0` | Upload dropzone |

Always pair status color with text or an icon.

## Typography

- Page titles: serif, Georgia/Lora-like, 40–44px, line-height about 1.15.
- Body: Inter-like sans-serif, 15–16px / 24px.
- Section titles: 20–24px, semibold.
- Labels/buttons: 14px, semibold.
- Helper text: 12–13px, muted.
- Use sentence case.

## Layout

- Desktop account shell: fixed 320px white sidebar, `#F7F6F2` content canvas.
- Sidebar: back link, user identity, account navigation with report count, privacy card.
- Active navigation: sage fill and dark-green text.
- Content gutter: 32–40px.
- Cards: white, 1px warm border, 16px radius, 24px padding, minimal shadow.
- Spacing rhythm: 8, 16, 24, 32, 40, 48px.
- Controls: 44–48px high, 10–12px radius.
- Focus: green outline with soft sage ring.
- Mobile: drawer navigation, single-column cards, 16–20px gutters, full-width primary actions.

## Required states

- No reports, loading reports, failed report loading.
- Empty upload dropzone and selected-file card.
- Field-level and server-level errors.
- Saving a report must not trigger AI.
- Consent explanation: Purpose, Data shared, Limits, Your choice.
- Consent button disabled until the explicit checkbox is selected.
- Active consent, revoked consent, and re-consent.
- Simulated insight with educational-only disclaimer and no invented biomarkers.
- Delete/revoke confirmation.
- Protected file download loading/failure.

## Privacy language

- Reports are private to the account owner.
- Chefs, suppliers, delivery partners, and other customers cannot access reports.
- Report-processing consent is separate from any future health-profile personalization consent.
- Revoking consent hides AI insights and prevents further processing until explicit re-consent.
