# Accessibility checklist

With the grant, your HUD replaces the Wrapper's control bar, so its
accessibility is yours. Check each item with a keyboard, a screen reader, and
200% zoom.

## Controls

- [ ] Every control (each stake, Bet, Cash out, autoplay) is a real `<button>`,
      or, on a canvas, has an accessible equivalent: PixiJS's accessibility
      layer (`accessible`, `accessibleTitle`, `accessibleType`), or DOM buttons
      over the canvas.
- [ ] Every control is reachable and usable with the keyboard alone, in a
      sensible order, with a visible focus indicator.
- [ ] Enter or Space on Bet places one bet: the Wrapper counts a key press as a
      press, one start per press.
- [ ] Targets are at least 44 by 44 CSS pixels.
- [ ] The armed stake is marked by more than colour (for example `aria-pressed`,
      a border, and text).
- [ ] A disabled control says why, or the reason is announced.

## Text and announcements

- [ ] The result of every round is announced in a polite live region
      (`aria-live="polite"`), not only drawn.
- [ ] Each refusal you show ([errors](./errors.md)) is announced the same way.
- [ ] With `toasts: "game"`, the statuses you show (`preparing`, `settling`,
      `confirming`, `autoplay`) are announced too.
- [ ] Text has a contrast of at least 4.5:1 (3:1 for large text and for the
      edges of controls).
- [ ] Your page has a `lang` attribute, matching the snapshot's
      `context.language` where you translate.
- [ ] Text survives 200% zoom and increased letter and line spacing without
      being cut off.

## Motion and sound

- [ ] With `prefers-reduced-motion: reduce`, your reveals are shortened or
      replaced by a fade; nothing flashes more than three times a second.
- [ ] While granted, your game owns sound: offer a sound control in your HUD,
      and start muted or quiet.

## The Wrapper's parts

The Wrapper's receipt, menu, chip, badge, covers, and dialogs are accessible on
their own, and sit outside your frame. Keep their area of the screen free of
your controls, so that the player can always reach them.
