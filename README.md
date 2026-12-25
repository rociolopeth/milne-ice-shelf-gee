# Milne Ice Shelf 2020: timeline of a collapse

An interactive, storymap-style [Google Earth Engine](https://earthengine.google.com/) app that follows the July 2020 break-up of the Milne Ice Shelf (Ellesmere Island, Nunavut, Canadian High Arctic) and the loss of the Milne Fiord epishelf lake, using Sentinel-2, Sentinel-1 and MODIS imagery.

**Live app:** <https://rociolopeth.users.earthengine.app/view/milne-ice-shelf-2020>

![The app: step 1, regional overview](images/app-overview.jpg)

<table>
  <tr>
    <td><img src="images/fjord-2020-06-29.jpg" alt="Milne Fiord, 29 June 2020 (Sentinel-2)"><br><sub>29 June 2020, before the break-up (Sentinel-2, SWIR false colour)</sub></td>
    <td><img src="images/fjord-2020-08-18.jpg" alt="Milne Fiord, 18 August 2020 (Sentinel-2)"><br><sub>18 August 2020, after the break-up</sub></td>
  </tr>
  <tr>
    <td><img src="images/radar-2020-breakup.jpg" alt="Sentinel-1 change composite, 28 July to 4 August 2020"><br><sub>Sentinel-1 change composite, 28 July to 4 August 2020</sub></td>
    <td><img src="images/radar-2020-2024.jpg" alt="Sentinel-1 change composite, July 2020 to July 2024"><br><sub>Sentinel-1 change composite, July 2020 to July 2024</sub></td>
  </tr>
</table>

## Background

On 30-31 July 2020 the Milne Ice Shelf lost 45 % of its area. The shelf had dammed an epishelf lake in Milne Fiord: a layer of freshwater floating directly on seawater that hosted an ice-dependent ecosystem. After the break-up the lake drained into the Arctic Ocean. The app tells this story step by step, following the study by Bonneau et al. (2026).

## What the app shows

The app has 10 steps, navigated with a slider, *Previous / Next* buttons or the clickable timeline. Moving from the overview to the fjord, the map zooms in; going back, it zooms out.

| # | Type | Date(s) | Content |
|---|------|---------|---------|
| 1 | Overview (MODIS) | median of 15 Jul - 1 Aug 2019 | Where are we? Northern Ellesmere Island |
| 2 | Optical (Sentinel-2) | 2019-07-25 | Intact ice shelf, one year before |
| 3 | Optical (Sentinel-2) | 2020-06-29 | Sea ice still attached to the shelf front |
| 4 | Optical (Sentinel-2) | 2020-07-19 | Sea ice buttress lost |
| 5 | Optical (Sentinel-2) | 2020-07-29 | The day before the break-up |
| 6 | Radar change (Sentinel-1) | 2020-07-19 -> 2020-07-29 | Before the break-up |
| 7 | Radar change (Sentinel-1) | 2020-07-29 -> 2020-08-05 | The break-up |
| 8 | Optical (Sentinel-2) | 2020-08-18 | After the break-up |
| 9 | Optical (Sentinel-2) | 2024-08-12 | Four years later |
| 10 | Radar change (Sentinel-1) | July 2020 -> July 2024 | Four years of change |

**How to read the colours**

- *Overview:* natural colour. White = snow, ice and clouds; dark = open water; brown/grey = bare land.
- *Optical steps:* SWIR false colour (Sentinel-2 B11-B8-B4). Cyan = ice and snow; black = open water; brown = rock; white/pink = clouds.
- *Radar steps:* Sentinel-1 HH backscatter change composite. Red = decrease (ice replaced by open water); cyan = increase (drifting ice, rough ice); grey = no change.

Red and yellow points mark the ice shelf and the epishelf lake site.

## Data

| Dataset | Earth Engine ID | Use |
|---------|-----------------|-----|
| Sentinel-2 MSI Level-1C (harmonised) | `COPERNICUS/S2_HARMONIZED` | Optical steps (SWIR false colour) |
| Sentinel-1 GRD, HH polarisation | `COPERNICUS/S1_GRD` | Radar change composites |
| MODIS Terra surface reflectance, daily 500 m (v061) | `MODIS/061/MOD09GA` | Regional overview |

## Method

- **Exact dates.** Every optical step uses an image of exactly the date chosen in the `TIMELINE` array (mosaic of that day's scenes). There is no automatic date search.
- **Shared area.** The optical images are clipped to the area covered by *all* the optical dates (intersection of their footprints, shrunk by 1 km). This makes every optical step show exactly the same area. The fjord view is centred on it. Radar images are not clipped because their footprints are very different.
- **Radar change composites.** Sentinel-1 HH images (EW or IW mode) are averaged per day and smoothed with a 100 m focal median to reduce speckle. For each date, the pass closest to the chosen day (within +-3 days, +-15 days for the 2020-2024 comparison) that covers both reference points is used. The composite is displayed with R = before, G = B = after (range -25 to -2 dB). The app shows which passes were actually used.
- **Overview.** Median of MODIS Terra daily surface reflectance (15 Jul - 1 Aug 2019), bands 1-4-3 as red-green-blue.
- **Checks.** For each optical step the app verifies that the chosen day has data over both reference points and shows a warning if not.
- **Performance.** Earth Engine computes tiles on demand, so the app first loads only the layer of the current step and preloads the rest in the background, and it only fades opacities when changing steps.

## Run or edit the script

1. Open the [Earth Engine Code Editor](https://code.earthengine.google.com/) (an Earth Engine account is required).
2. Create a new script and paste the contents of [`gee/milne-ice-shelf-2020.js`](gee/milne-ice-shelf-2020.js).
3. Click *Run*.

To change the story, edit the `TIMELINE` array at the top of the script (dates, titles and texts). Setting `DIAGNOSTIC = true` shows the current zoom level on the map and prints checks to the Console (area of the shared region, valid-data fraction per date). `CONTEXT_VIEW` and `FJORD_ZOOM` control the zoom of the overview and of the fjord steps.

## Limitations

- The 2020 radar images were mostly acquired in EW mode (40 m) and the 2024 one in IW mode (10 m). Backscatter is comparable in dB, but sea ice and wind conditions on each date also affect the colours.
- Radar steps are not clipped to the shared area, so their extent differs from the optical steps.
- The MODIS overview has 500 m pixels and is a median, so some cloud may remain.
- Dates were selected manually; a step may need a different date if the available scenes change.

## Credits and references

- Bonneau J, Hamilton AK, Mueller D, Laval BE, Forrest AL, Crawford AJ, Antropova YK, Shoapik J, Pijamini S & Vincent WF (2026). Regime shift in high arctic fjord signals the vulnerability of the Arctic's Last Ice Area. *Scientific Reports*. <https://doi.org/10.1038/s41598-026-68201-6>
- Gorelick N, Hancher M, Dixon M, Ilyushchenko S, Thau D & Moore R (2017). Google Earth Engine: planetary-scale geospatial analysis for everyone. *Remote Sensing of Environment*, 202, 18-27.
- Contains modified Copernicus Sentinel data (2019-2024). MODIS data: NASA LP DAAC.

## Author

Rocío López Peco. Developed as part of the Copernicus Master in Digital Earth (University of Salzburg), course: *Big Earth Data*.
