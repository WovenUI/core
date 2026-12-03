# Changelog

All notable changes to `@wovenui/core` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.6.0] - 2026-12-03

### Added

- `focus-ring([$offset])` mixin: the focus outline from the `border-focus` tokens, with an optional offset (a `$border-widths` key, negative allowed, a length, `calc()` or `var()`).
- Every theme block and the `dark-theme` mixin set `color-scheme`, so scrollbars, date pickers and other native parts follow the theme.

### Changed

- `border-focus-offset` defaults to `0px` (was `2px`), and base buttons draw a thin `text-on-brand` line inside the ring. Set `"border-focus-offset": 2px` in `$light-theme` and `$dark-theme` for the earlier gap.
- The `hidden` attribute always hides, whatever display class or rule the element has; `hidden="until-found"` excepted. Remove the attribute to show the element.
- `apply()` emits mixins with child rules (`gap`, `gap-x`, `gap-y`, `stretch`, `space-x`, `space-y`) last in each group, so a group gives one parent rule, then its child rules.

## [2.5.0] - 2026-11-18

### Added

- Object fit mixins and classes: `fit-cover`, `fit-contain`, `fit-fill`, `fit-none` and `fit-scale-down` set `object-fit`. Classes `.fit-cover` and the others, with `@{breakpoint}` forms (`.fit-contain@md`).
- `fit-position($value)` sets `object-position` from a `$fit-position-values` key (`top-left` gives `top left`) or one, two or four parts in the CSS `<position>` grammar, each a position keyword, a length or percentage, `calc()` or `var()`. Three parts, two keywords on one axis, `center` in the four-part form or a CSS-wide keyword with other parts raise an error naming the accepted forms. Classes `.fit-position-{key}` with `@{breakpoint}` forms.
- Background size mixins and classes: `bg-cover` and `bg-contain` set `background-size`, with `@{breakpoint}` forms (`.bg-cover@lg`).
- The new classes belong to the `sizing` feature flag.
- A role, hue or basic color named `cover` or `contain`, or a custom theme key `bg-cover` or `bg-contain`, raises an error, since its color class would be the background-size class.
- `justify-self($value)` sets `justify-self` to `start`, `end`, `center`, `stretch` or `var()`; any other value raises an error naming the accepted values. Classes `.justify-self-start`, `.justify-self-end`, `.justify-self-center` and `.justify-self-stretch` stand alone (on any grid item, no `.grid` needed), with `@{breakpoint}` forms, under the `grid` feature flag.
- `min-h-screen` mixin and class set `min-height: 100dvh`, like `h-screen` (`sizing` feature flag).
- `$font-families` configuration map: `sans` (defaults to `$font-family`) and `mono` (`ui-monospace, "SF Mono", "SFMono-Regular", "Menlo", "Consolas", "Liberation Mono", monospace`). Projects may add keys. Every key emits a fixed `--wu-font-family-{key}` token; `--wu-font-family` is unchanged and still follows `$font-family`.
- `font-family($value...)`: a `$font-families` key gives its token (`font-family(mono)` gives `var(--wu-font-family-mono)`, the stack itself with the `theme` flag off); a stack is written as separate arguments (`font-family("SF Mono", Menlo, monospace)`), and a single quoted family name, a family name of several words, a generic family, `-apple-system`, a CSS-wide keyword or `var()` pass through. Bare generic families, `-apple-system` and CSS-wide keywords match in any case and are emitted lowercase and unquoted; other family names are emitted quoted. A quoted string is always a family name, as in CSS (`font-family("serif")` gives `"serif"`). An unknown bare word or a quoted stack with commas raises an error listing the keys.
- Classes `.font-sans`, `.font-mono` and `.font-{key}` for every `$font-families` key, with `@{breakpoint}` forms, under the `typography` feature flag.
- A `$font-families` key equal to a `$font-weights` key (`bold`) raises an error, since its class would be the font weight class. A custom theme key equal to a font family token (`font-family-mono`) raises the reserved-name error.

### Changed

- Base styles: `code`, `pre`, `kbd` and `samp` use `--wu-font-family-mono` (the `mono` stack when the `theme` flag is off) instead of `"Courier New", Courier, monospace`. `pre`, `kbd` and `samp` had no font family in the base layer before. The debugger uses the same stack. With the `base` flag on, `$font-families` must keep the `mono` key; removing it raises an error.

### Fixed

- `origin()` validates the `transform-origin` grammar, not only each part: `origin(left left left)`, `origin(top 10px)`, a percentage or keyword as the third (z) part, and a CSS-wide keyword with other parts raise an error naming the accepted forms. A value with a `var()` part is checked part by part only.

## [2.4.1] - 2026-11-15

### Fixed

- `apply()` emits one `@media` block per breakpoint, holding the items without a state and then one rule per state (was one `@media` block per item). Repeated states share one rule, with or without a breakpoint. Order and declarations are unchanged.

## [2.4.0] - 2026-11-12

### Visual changes

- Light role fills for `brand` and `danger` move from stop 700 to 600, with hover at 700 and active at 800. `success` and `info` keep 700, 800 and 900 as light exceptions, like `warning`, which is unchanged.
- Light `text-inverted` is now `#fff` (was `#f1f1f1`).
- Form fields (`input`, `textarea`, `select`) focus with a 2 px outline at offset 0, so the edge turns the focus color. Buttons keep the offset ring.

### Added

- Autofilled fields (`:autofill`, `:-webkit-autofill`) keep the `bg-surface` background and the `text-regular` color.

## [2.3.0] - 2026-11-11

### Changed

- Border tokens `border-regular`, `border-strong`, `border-control` and `border-control-hover` are now semi-transparent black in light (`rgb(0 0 0 / 8%)`, `12%`, `45%`, `60%`) and semi-transparent white in dark (`rgb(255 255 255 / 4%)`, `12%`, `41%`, `60%`), so edges adapt to the surface under them. `border-control` keeps 3:1 contrast on the page, surface, raised and hover backgrounds in both themes.

### Fixed

- Dark theme `bg-hover` is now `#454545` (was `#3a3a3a`, the same as `bg-raised`), so hover shows on raised surfaces such as menus and popovers.
- Dark theme `text-muted` is now `#b2b2b2` (was `#a8a8a8`), so muted text keeps 4.5:1 contrast on `bg-hover`.
- Placeholders in the base field styles use `text-muted` (was `text-subtle`, 3.03:1 on `bg-surface`), so placeholder text reaches 4.5:1 in both themes.
- Light `text-warning` is now warning stop 900 (was 800, 4.42:1 on gray 100), so warning text reaches 4.5:1 on every light surface. The accepted contrast exception is removed.

## [2.2.3] - 2026-11-09

### Changed

- Faster load: `@wovenui/core/mixins` and the full entry load faster per compilation. Theme validation and the token maps do less work at load, and the theme declarations of each setting are computed once. Output is unchanged.

## [2.2.2] - 2026-10-27

### Added

- `apply()` reports an unknown mixin with its own message instead of Sass's raw error, and links to the docs search: `apply(font-weight(semibold)): unknown mixin font-weight. Docs: https://wovenui.com/search?q=font-weight`.
- A text item that passes arguments to a mixin that takes none raises `apply(transition(colors)): transition takes no arguments. Docs: https://wovenui.com/search?q=transition`. A no-argument mixin called with arguments through its function form with `as *` (`apply(flex(1))`) keeps Sass's own error, so valid code compiles as fast as before.

## [2.2.1] - 2026-10-23

### Fixed

- Breakpoint order: `$breakpoints` is sorted by width after configuration, so responsive classes (`.p-4@tablet`) and `apply()` breakpoint items are emitted from the smallest width up whatever the key order. Before, a key added after `2xl` (`"tablet": 900px`) came last in the CSS and overrode the larger breakpoints. When the widths are not all numbers in compatible units (`em` and `rem` mixed, `calc()`), the configured order is kept. The default breakpoints give the same CSS as before.
- `docs/llms-full.txt`: the utility class format now states that color classes have no breakpoint form, with or without a state prefix, and points to `apply()` (`text-color(white) hover md`); it adds the `hover:opacity-75@sm` example and documents the breakpoint order.

- Combining transition property classes and mixins: `class="transition-colors transition-transform"` and `apply(transition-colors, transition-transform)` transitioned only the last group, because each one set `transition-property` on its own. Each group (`colors`, `opacity`, `shadow`, `transform`) now sets its own internal variable, `--wu-transition-colors`, `--wu-transition-opacity`, `--wu-transition-shadow` or `--wu-transition-transform`, and every group class and mixin writes one combined `transition-property: var(--wu-transition-colors, --wu-none), ...` list, so any combination transitions every group it names. The variables are registered with `@property` (`syntax: "*"`, `inherits: false`) whenever the package loads, so a child does not take its parent's groups. A single group transitions the same properties as before; its computed `transition-property` now also lists `--wu-none`, a property name nothing animates, once for each unset group. `.transition` and `.transition-none` still come before the group classes, so a group class on the same element replaces them; in `apply()` the last of them decides.

## [2.2.0] - 2026-10-23

### Changed

- Doc comments in the source follow the SassDoc standard: `///` blocks on every public mixin, function and `!default` variable, and one `////` poster per file.

### Added

- `@wovenui/core/sassdoc.json` export: the SassDoc data of every documented mixin, function and variable, for editor tooling.

---

Earlier releases (2024 to 2026) were published under a previous name; their notes are in the repository history.
