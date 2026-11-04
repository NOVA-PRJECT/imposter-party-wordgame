# Frontend redesign

The interface uses a tabletop visual direction: warm paper, ink typography, orange and lime accents, a mask wordmark, and playing-card artwork. All illustrations are local SVG/CSS; the design does not require a font or image service.

## Flow changes

- Home separates hosting from joining. Shared `?room=ABC123` links prefill the join form. Submission stays disabled until the server is connected, and shows progress while the room is created.
- The lobby separates the guest list from host settings. Online and reconnecting counts stay distinct. Hint mode and Meaning mode appear alongside the word pack picker. Room size and custom words are under “Make it your own.” Guests can see the host’s settings.
- Private roles start concealed and hide when the page moves into the background. Imposter-only guessing controls appear inside a deliberately revealed private card. Voting offers the same “View my private card” control to everyone.
- Voting uses player cards, separate selection and confirmation, server-accepted vote feedback, live progress, an explicit no-timer state, and a persistent action bar on narrow screens.
- Reveals, game-over, replay, and spectator views use the same layout and typography. The host retains the controls needed to progress the game while spectating.
- Shared dialogs support Escape, keyboard focus containment, return focus, scroll locking, and labeled headings. Leaving a room asks for confirmation before giving up the seat.

## Appearance and layout

Seven personal palettes preserve existing stored theme IDs. Sunday paper is the default. The layout adapts at 1050px, 760px, and 370px, includes touch-sized controls and focus indicators, and respects reduced-motion preferences. Existing sound and theme settings remain personal to the device.

## Verification

Run `npm --prefix frontend test` and `npm --prefix frontend run build`. Browser review captures are in `artifacts/ui-review/` (local review output). Local browser checks cover host creation, invite-link joining, synchronized three-player voting, private role reveal/hide, the final result, and replay. These are development-browser checks, not physical-device certification.
