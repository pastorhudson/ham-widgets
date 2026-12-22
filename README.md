# Ham Widgets

Interactive ham radio widgets for WordPress's block editor. Each widget is a white card with sliders, live formulas and charts that redraw as you drag.

The first set goes with NI3N's article [Understanding the Smith Chart: A Practical NanoVNA Guide for Amateur Radio](https://ni3n.net/2026/12/21/understanding-the-smith-chart-nanovna-guide/). The widgets use the article's notation, and their starting values reproduce its worked examples (75 + j25 Ω normalizing to 1.5 + j0.5, 2:1 reflecting 11.11%, the 5.10 m element growing 4.57 cm, the ⅛ λ coax giving 40 + j30 Ω, the 0.283 µH and 226 pF L-network, and so on).

![Impedance explorer](docs/screenshots/explorer.png)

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

More screenshots: [length](docs/screenshots/length.png), [SWR](docs/screenshots/swr.png), [sweep](docs/screenshots/sweep.png), [coax](docs/screenshots/coax.png), [matching](docs/screenshots/match.png), [quarter-wave](docs/screenshots/qwt.png), [on a phone](docs/screenshots/phone-explorer.png).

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

## How it's built

- No build step and no outside libraries: one script (`assets/ham-widgets.js`), one stylesheet and a small block-editor script. Charts are SVG, so they stay sharp and scale to phones.
- Scripts and styles load only on pages that use a widget.
- The card styles are scoped so a theme's dark colors, small root font size or global input styles don't leak in.
- `includes/class-updater.php` offers new GitHub releases through WordPress's own Update button (same as W3PIE Games).

## Development

- `node tests/math.test.js` checks the widget math against every worked number in the article.
- `docker compose up -d` starts a local WordPress at http://localhost:8080 with this folder as the plugin.
- Pushing to `main` publishes a dated release zip (such as `2026.12.22`, then `2026.12.22.2`). Pull requests get a test zip on the workflow run instead.
