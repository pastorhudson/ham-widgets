# Ham Widgets

Interactive ham radio widgets for WordPress's block editor. Each widget is a white card with sliders, live formulas and charts that redraw as you drag.

The first set goes with NI3N's article [Understanding the Smith Chart: A Practical NanoVNA Guide for Amateur Radio](https://ni3n.net/2026/12/21/understanding-the-smith-chart-nanovna-guide/). The widgets use the article's notation, and their starting values reproduce its worked examples (75 + j25 Ω normalizing to 1.5 + j0.5, 2:1 reflecting 11.11%, the 5.10 m element growing 4.57 cm, the ⅛ λ coax giving 40 + j30 Ω, the 0.283 µH and 226 pF L-network, and so on).

**[Try the widgets live](https://pastorhudson.github.io/ham-widgets/)**: every slider works, no WordPress needed.

![Impedance explorer: dragging the reactance and resistance sliders moves the point around the Smith chart](docs/previews/explorer.gif)

> **Disclaimer:** these widgets are for learning. The math is real, but don't rely on the results for your station: confirm with your own measurements. Every operator is responsible for their own equipment and how they operate it. Each widget shows this note under its formulas.

## The widgets

| Widget | Article section | What readers can slide |
|---|---|---|
| `explorer` Impedance explorer | 1, 2, 4, 5 | R and X. The point moves on the Smith chart with its resistance circle, reactance arc and SWR circle; z, Γ, SWR, return loss, S11, reflected power and mismatch loss update. Says whether the load is matched, resonant but mismatched, inductive or capacitive. |
| `length` Element length estimate | 3 | Current length, measured resonance, target frequency, band. Shows L_new ≈ L_old × (f_old / f_target), the change in cm and inches, and whether to lengthen or shorten. |
| `swr` SWR and reflected power | 5 | SWR or return loss, incident power. Constant-SWR circles, accepted vs reflected power bar, \|Γ\|, S11, mismatch loss. |
| `sweep` Reading a 20 m sweep | 6 | Zero-reactance frequency, resistance at resonance, sharpness, SWR limit, marker. Smith chart trace with frequency markers, SWR curve, R and X curves, both crossings and the bandwidth. At the defaults the trace passes exactly through the article's sample table. |
| `coax` Coax rotation and loss | 7 | Load R and X, electrical length, one-way loss, frequency, velocity factor. The load rotates clockwise on its SWR circle; loss spirals it inward. Also plots shack SWR against cable loss. |
| `match` Matching components | 8 | Frequency, load R and X; "Cancel reactance" or "L-network to 50 Ω". Gives part values and draws the path on the chart. |
| `qwt` Quarter-wave transformer | 7, 8 | Load and line impedance. Z_t = √(Z_S × Z_L) and Z_in = Z_0² / Z_L. |

## Previews

Each animation is recorded from the real widget while a slider moves. To drag them yourself, open the [live demo](https://pastorhudson.github.io/ham-widgets/).

### Element length estimate
![Element length: moving the target frequency switches between lengthen and shorten](docs/previews/length.gif)

### SWR, return loss and reflected power
![SWR: raising the SWR grows the circle and the reflected power](docs/previews/swr.gif)

### Reading a 20 m sweep
![Sweep: moving resonance and sharpness reshapes the trace, the SWR curve and the bandwidth](docs/previews/sweep.gif)

### Coax rotation and loss
![Coax: lengthening the line turns the point clockwise; adding loss pulls it toward the center](docs/previews/coax.gif)

### Matching components
![Matching: changing the load resistance redesigns the L-network](docs/previews/match.gif)

### Quarter-wave transformer
![Quarter-wave: changing the line impedance moves the input impedance](docs/previews/qwt.gif)

It also fits phones: [phone screenshot](docs/screenshots/phone-explorer.png).

## Install (for the site owner)

1. Download the newest `ham-widgets-YYYY.MM.DD.zip` from this repository's **Releases** page.
2. In WordPress go to **Plugins → Add New Plugin → Upload Plugin**, choose the zip, then **Install Now** and **Activate**.
3. Edit the post. Where a widget should go, click **+**, search for **Smith Chart Interactive**, and add the block. Pick the widget in the block's dropdown.
4. Click **Preview** to try the sliders. The editor shows a placeholder; readers see the live widget.

Later releases show up as normal updates on the **Plugins** screen. If the site uses a page cache (LiteSpeed Cache, WP Rocket and the like), purge it after an update.

## Shortcode (to set starting values)

Add a **Shortcode** block and type, for example:

```
[ham_widget widget="explorer" r="50" x="-30"]
[ham_widget widget="coax" r="200" length="0.25"]
[ham_widget widget="match" mode="lnet" r="25" x="0" freq="14.074"]
```

Every widget also takes `title="..."` to replace its heading.

| Widget | Starting values it accepts |
|---|---|
| `explorer` | `r`, `x` (ohms) |
| `swr` | `swr`, `power` (W) |
| `length` | `length` (m), `fold`, `ftarget` (MHz), `band` (`160m` … `6m`) |
| `sweep` | `f0` (MHz), `r0` (Ω), `sharpness`, `limit` (`1.5`, `2`, `3`), `marker` (MHz) |
| `coax` | `r`, `x`, `length` (wavelengths), `loss` (dB), `freq` (MHz), `vf` |
| `match` | `mode` (`series` or `lnet`), `freq` (MHz), `r`, `x` |
| `qwt` | `load`, `line` (ohms) |

## Matches what a NanoVNA shows

The widgets use the same conventions as the NanoVNA firmware (edy555 and DiSlord's NanoVNA-D) and NanoVNA Saver, checked against their source code:

- **Reference impedance:** 50 Ω, Γ = (Z − 50) / (Z + 50), and Z = 50 × (1 + Γ) / (1 − Γ) for the R + jX readout.
- **Smith chart:** short at the left, open at the right, inductive (+jX) in the upper half.
- **Phase:** −180° to +180°, measured the same way as the NanoVNA's PHASE trace and Z phase.
- **SWR:** (1 + |Γ|) / (1 − |Γ|). NanoVNA-D shows SWR above about 199:1 as ∞, and the impedance explorer flags those cases.
- **S11 and return loss:** S11 log magnitude (the NanoVNA's LOGMAG trace) is negative, and return loss is the same number made positive, as in NI3N's article. NanoVNA Saver labels that number "return loss" and shows it negative unless its Display settings are set to Positive.
- **L and C:** the matching widget shows the load the way the NanoVNA's R + L/C marker does: L = X / 2πf for +jX, C = −1 / (2πf X) for −jX.

## How it's built

- No build step and no outside libraries: one script (`assets/ham-widgets.js`), one stylesheet and a small block-editor script. Charts are SVG, so they stay sharp and scale to phones.
- Scripts and styles load only on pages that use a widget.
- The card styles are scoped so a theme's dark colors, small root font size or global input styles don't leak in.
- `includes/class-updater.php` offers new GitHub releases through WordPress's own Update button (same as W3PIE Games).

## Development

- `node tests/math.test.js` checks the widget math against every worked number in the article, then checks each widget's displayed results against independent formulas (lossy-line tanh formula, rebuilt matching networks, bisection for sweep crossings) across edge cases such as shorts, opens, R = 0 and very high SWR.
- `docker compose up -d` starts a local WordPress at http://localhost:8080 with this folder as the plugin.
- Pushing to `main` publishes a dated release zip (such as `2026.12.22`, then `2026.12.22.2`). Pull requests get a test zip on the workflow run instead.
- Pushing changes to `assets/` or `docs/demo/` to `main` updates the [live demo](https://pastorhudson.github.io/ham-widgets/) on GitHub Pages. The page is `docs/demo/index.html`, and it loads the plugin's own `assets/` files, so the demo is always the shipped code. Re-record the README animations with any headless browser if the widgets change.
