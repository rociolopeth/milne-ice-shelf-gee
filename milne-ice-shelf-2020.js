// =====================================================================
// Milne Ice Shelf (Ellesmere Island, Nunavut): a timeline of the 2020
// break-up and the loss of Canada's last epishelf lake
// (Bonneau et al., Scientific Reports 2026).
//
// Storymap-style app. Step 1 is a regional overview (MODIS summer composite)
// that shows where we are; going to step 2 the map flies (zooms in) to Milne
// Fiord, and going back to step 1 it zooms out. Step types:
//   type 'context' -> MODIS true-colour composite (regional overview)
//   type 'optical' -> Sentinel-2 SWIR false colour of that day
//   type 'change'  -> Sentinel-1 radar change composite between two days
//                     (R = before, G = B = after)
// Step through with the slider, Previous/Next or by clicking an event.
//
// The optical (Sentinel-2) images are clipped to the area SHARED by every
// optical date (computed once at start-up), and the fjord view is centred on
// that area. Radar (Sentinel-1) images are not clipped.
// =====================================================================

// Set to false before publishing the app (prints checks to the Console).
var DIAGNOSTIC = false;

// ---------------- 1. THE STORY (edit dates/texts here) ----------------
var TIMELINE = [
  {type: 'context', dateLabel: 'Summer 2019 (overview)',
   title: 'Where are we?', short: 'Where are we?',
   text: 'The Milne Ice Shelf lies on the north coast of Ellesmere Island ' +
         '(Nunavut), in the Canadian High Arctic, at about 82.7\u00B0 N, facing the ' +
         'Arctic Ocean. This summer 2019 satellite composite shows the region. ' +
         'The red and yellow points mark the ice shelf and the epishelf lake, ' +
         'in Milne Fiord, where we will zoom in.'},
  {type: 'optical', date: '2019-07-25',
   title: 'One year before', short: 'Intact ice shelf',
   text: 'Summer 2019: the Milne Ice Shelf is intact, with its typical rolling ' +
         'surface. Behind it, in Milne Fiord, lies the epishelf lake.'},
  {type: 'optical', date: '2020-06-29',
   title: 'Early summer 2020', short: 'Sea ice still attached',
   text: 'Landfast sea ice is still attached to the front of the ice shelf, ' +
         'protecting it from the open ocean.'},
  {type: 'optical', date: '2020-07-19',
   title: 'Protective sea ice gone', short: 'Sea ice buttress lost',
   text: 'On 14 July 2020 a 5-10 km wide band of landfast sea ice broke free. ' +
         'The shelf front is now exposed to open water.'},
  {type: 'optical', date: '2020-07-29',
   title: 'The day before', short: 'Day before break-up',
   text: 'Large meltwater ponds cover the shelf surface. Water filling ' +
         'crevasses (hydrofracture) is the most likely trigger of the break-up.'},
  {type: 'change', before: '2020-07-19', after: '2020-07-29',
   title: 'Before the break-up, seen by radar (19 Jul -> 29 Jul)', short: 'Radar: before break-up',
   text: 'Radar change composite of the 10 days before the break-up. ' +
         'Changes appear mainly in the sea ice in front of the shelf, which ' +
         'started to move after 23 July. On the shelf itself, wet snow and ' +
         'melt ponds may lower the signal (reddish tones), but no new ' +
         'fractures are visible: the breaking point was not visible from space.'},
  {type: 'change', before: '2020-07-29', after: '2020-08-05',
   title: 'Break-up seen by radar (29 Jul -> 5 Aug)', short: 'Radar: break-up',
   text: 'Radar change composite. Red: backscatter decrease, the ice shelf was ' +
         'replaced by open water. Cyan: backscatter increase, where the ice ' +
         'islands and fragments drifted. Grey: no change.'},
  {type: 'optical', date: '2020-08-18',
   title: 'After the break-up', short: 'After break-up',
   text: '45 % of the shelf was lost. Open water now reaches the remaining ' +
         'shelf, and the dam holding the epishelf lake is gone: the lake ' +
         'starts draining into the Arctic Ocean.'},
  {type: 'optical', date: '2024-08-12',
   title: 'Four years later', short: 'Four years later',
   text: 'No recovery: the fjord is turning into a seasonally ice-free fjord ' +
         'and the freshwater layer of the lake has not re-formed.'},
  {type: 'change', before: '2020-07-19', after: '2024-07-19', window: 15,
   title: 'Four years of change, seen by radar (Jul 2020 -> Jul 2024)', short: 'Radar: 2020 vs 2024',
   text: 'Radar change composite between the same time of year before the ' +
         'break-up (July 2020) and four years later (July 2024). Red: thick ' +
         'shelf ice that has been replaced by open water or thinner sea ice. ' +
         'Grey: no change (land, remaining shelf). Note: sea ice and wind ' +
         'conditions on each date also affect the colours, and the 2024 image ' +
         'comes from a different acquisition mode (IW, 10 m) than 2020 (EW, 40 m).'}
];

// ---------------- 2. Area, views and reference points ----------------
var lon = -81.3;
var lat = 82.68;
var aoi = ee.Geometry.Point(lon, lat).buffer(40000);

// Views. The overview shows Ellesmere Island and its surroundings (zoom 3 =
// even wider, zoom 5 = closer). The fjord view is centred on the shared area
// (roi), which is computed at start-up; FJORD_ZOOM 7 shows about 80 km across
// (8 = about 40 km, 9 = about 20 km, closer).
var CONTEXT_VIEW = {lon: -80, lat: 79, zoom: 3};
var FJORD_ZOOM = 7;
var fjordView = {lon: lon, lat: lat, zoom: FJORD_ZOOM};   // updated in start()

// Milne Ice Shelf (Canadian Geographical Names): 82.7333 N, 81.75 W
// Milne Fiord epishelf lake site: 82.6213 N, 80.991 W
var shelfPoint = ee.Geometry.Point(-81.75, 82.7333);
var lakePoint  = ee.Geometry.Point(-80.991, 82.6213);

// Display window. It is set at start-up to the area shared by all optical
// dates (see section 6). DEFAULT_ROI is only used if that computation fails.
var DEFAULT_ROI = ee.Geometry.Rectangle([-83.0, 82.43, -79.6, 82.93]);
var roi = DEFAULT_ROI;

// ---------------- 3. Data ----------------
var s2 = ee.ImageCollection('COPERNICUS/S2_HARMONIZED').filterBounds(aoi);
// Any acquisition mode with HH polarisation: EW (40 m, wide swath, most
// common here until 2021) or IW (10 m; the only mode over the site in 2024).
// Both are calibrated backscatter in dB, so HH can be compared across modes.
var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(aoi)
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'HH'))
  .select('HH');

// Overview composite: MODIS Terra daily surface reflectance (500 m), median
// of the period below, in natural (true) colour: bands 1-4-3 = red-green-blue.
// (MCD43A4 was tried but it is a land product: it leaves the ocean empty.)
var MODIS_START = '2019-07-15';
var MODIS_END   = '2019-08-01';

var swirVis   = {bands: ['B11', 'B8', 'B4'], min: 0, max: 9000, gamma: 1.2};
var changeVis = {min: -25, max: -2};
// If the overview looks too dark or too bright, adjust min / max here.
var modisVis  = {bands: ['sur_refl_b01', 'sur_refl_b04', 'sur_refl_b03'],
                 min: -100, max: 8000, gamma: 1.2};

function onDay(col, day) {
  var d = ee.Date(day);
  return col.filterDate(d, d.advance(1, 'day'));
}
// Only the OPTICAL images are clipped to the shared area `roi` (global, final
// before any layer is built). Radar footprints are very different, so radar
// steps are NOT clipped and show their full extent.
function opticalImage(day) { return onDay(s2, day).mosaic().clip(roi); }
function radarImage(day) {
  return onDay(s1, day).mean().focalMedian(100, 'circle', 'meters');   // speckle filter
}
// Sentinel-1 does not pass every day. For radar steps, use the pass closest
// to the chosen date (within +-RADAR_WINDOW days) that covers both points.
// Default window; a step can set its own with  window: N  (days)
var RADAR_WINDOW = 3;
function nearestRadarDay(day, win) {
  var w = win || RADAR_WINDOW;
  var d = ee.Date(day);
  var col = s1.filterDate(d.advance(-w, 'day'), d.advance(w + 1, 'day'))
              .filterBounds(shelfPoint).filterBounds(lakePoint)
              .map(function (img) {
                return img.set('dt', ee.Number(img.get('system:time_start'))
                                       .subtract(d.millis()).abs());
              });
  return ee.Date(ee.Image(col.sort('dt').first()).get('system:time_start'))
           .format('YYYY-MM-dd');
}

// Overview layer: MODIS true-colour median composite.
function contextLayer() {
  var composite = ee.ImageCollection('MODIS/061/MOD09GA')
    .filterDate(MODIS_START, MODIS_END)
    .select(['sur_refl_b01', 'sur_refl_b04', 'sur_refl_b03'])
    .median();
  return ui.Map.Layer(composite, modisVis,
                      'MODIS overview ' + MODIS_START + ' to ' + MODIS_END);
}

function layerFor(ev) {
  if (ev.type === 'context') { return contextLayer(); }
  if (ev.type === 'change') {
    var b = radarImage(nearestRadarDay(ev.before, ev.window)),
        a = radarImage(nearestRadarDay(ev.after, ev.window));
    return ui.Map.Layer(ee.Image.cat(b, a, a).rename(['R', 'G', 'B']), changeVis,
                        'Radar change ' + ev.before + ' -> ' + ev.after);
  }
  return ui.Map.Layer(opticalImage(ev.date), swirVis, 'Sentinel-2 ' + ev.date);
}

var legends = {
  context: 'MODIS Terra (NASA), natural colour, median of ' +
           MODIS_START + ' to ' + MODIS_END + ': white = snow, ice and ' +
           'clouds, dark = open water, brown/grey = bare land.',
  optical: 'Sentinel-2, SWIR false colour (B11-B8-B4): cyan = ice and snow, ' +
           'black = open water, brown = rock, white/pink = clouds.',
  change: 'Sentinel-1 radar (HH), change composite: red = decrease (ice -> open water), ' +
          'cyan = increase (drifting ice islands, rough ice), grey = no change.'
};

// ---------------- 4. Map and side panel ----------------
var map = ui.Map();
map.setCenter(CONTEXT_VIEW.lon, CONTEXT_VIEW.lat, CONTEXT_VIEW.zoom);
var dateLabel = ui.Label('', {position: 'top-left', fontWeight: 'bold', fontSize: '15px'});
map.add(dateLabel);

var stepLabel  = ui.Label('', {fontSize: '12px', color: 'gray'});
var titleLabel = ui.Label('', {fontWeight: 'bold', fontSize: '15px'});
var textLabel  = ui.Label('', {fontSize: '13px', whiteSpace: 'pre-wrap'});
var warnLabel  = ui.Label('', {fontSize: '12px', color: 'red'});
var legendLabel = ui.Label('', {fontSize: '12px', whiteSpace: 'pre-wrap'});

var slider = ui.Slider({min: 1, max: TIMELINE.length, step: 1, value: 1,
                        style: {stretch: 'horizontal'}});
var prevButton = ui.Button('< Previous', function () {
  slider.setValue(Math.max(1, slider.getValue() - 1));
});
var nextButton = ui.Button('Next >', function () {
  slider.setValue(Math.min(TIMELINE.length, slider.getValue() + 1));
});

var eventList = ui.Panel();
TIMELINE.forEach(function (ev, i) {
  // Short label: radar steps show only the year(s), optical steps the date
  var when = ev.type === 'change'
    ? (ev.before.slice(0, 4) === ev.after.slice(0, 4) ? ev.before.slice(0, 4)
                                                      : ev.before.slice(0, 4) + '-' + ev.after.slice(0, 4))
    : (ev.date || 'Overview');
  eventList.add(ui.Button({
    label: (i + 1) + '. ' + when + '  ' + ev.short,
    onClick: function () { slider.setValue(i + 1); },
    style: {stretch: 'horizontal', fontSize: '11px'}
  }));
});

var sidePanel = ui.Panel({style: {width: '360px', padding: '8px'}});
sidePanel.add(ui.Label('Milne Ice Shelf: timeline of a collapse',
                       {fontWeight: 'bold', fontSize: '17px'}));
sidePanel.add(ui.Label(
  'On 30-31 July 2020, the Milne Ice Shelf (Ellesmere Island, Nunavut), ' +
  'Canada\'s last intact ice shelf, lost 45 % of its area. The shelf acted as a ' +
  'dam for the epishelf lake in Milne Fiord: a layer of freshwater floating on ' +
  'seawater that hosted a unique ice-dependent ecosystem. After the break-up the ' +
  'lake drained into the Arctic Ocean and has not recovered.',
  {fontSize: '12px', whiteSpace: 'pre-wrap'}));
sidePanel.add(ui.Label(
  'This timeline follows the event with Sentinel-2 (optical) and Sentinel-1 ' +
  '(radar) images. Red point = ice shelf, yellow point = epishelf lake site.',
  {fontSize: '12px', whiteSpace: 'pre-wrap'}));
sidePanel.add(ui.Label('Source: Bonneau et al. (2026), Scientific Reports',
  {fontSize: '12px', color: '1a73e8'},
  'https://doi.org/10.1038/s41598-026-68201-6'));
sidePanel.add(stepLabel);
sidePanel.add(titleLabel);
sidePanel.add(textLabel);
sidePanel.add(warnLabel);
sidePanel.add(slider);
sidePanel.add(ui.Panel([prevButton, nextButton], ui.Panel.Layout.flow('horizontal')));
sidePanel.add(legendLabel);
sidePanel.add(ui.Label('Timeline (click to jump)', {fontWeight: 'bold'}));
sidePanel.add(eventList);
sidePanel.add(ui.Label(
  'App by Rocío López Peco. Data: contains modified Copernicus Sentinel data ' +
  '(2019-2024); MODIS (NASA). Paper: Bonneau et al. (2026).',
  {fontSize: '11px', color: 'gray'}));
ui.root.clear();
ui.root.add(sidePanel);
ui.root.add(map);

// Live zoom level, bottom-right (only while DIAGNOSTIC = true), to check which
// zoom is really applied in each step.
if (DIAGNOSTIC && map.onChangeZoom) {
  var zoomLabel = ui.Label('', {position: 'bottom-right', fontSize: '12px'});
  map.add(zoomLabel);
  map.onChangeZoom(function (z) { zoomLabel.setValue('zoom ' + z); });
}

// Map legend for the two points (visible in every step)
function legendRow(color, text) {
  return ui.Panel([
    ui.Label('\u25CF', {color: color, fontSize: '20px', margin: '0 6px 0 0', padding: '0'}),
    ui.Label(text, {fontSize: '13px', margin: '4px 0 0 0', padding: '0'})
  ], ui.Panel.Layout.flow('horizontal'));
}
var pointLegend = ui.Panel({
  widgets: [legendRow('red', 'Milne Ice Shelf'),
            legendRow('#e6b800', 'Milne Fiord epishelf lake')],
  style: {position: 'bottom-left', padding: '6px 10px'}
});
map.add(pointLegend);

// ---------------- 5. Layers: loaded in order, then shown by fading ----------------
// Hidden layers use opacity 0.01 and NOT 0 (with 0 the map may not request
// tiles). If a faint "ghost" of hidden layers is visible, lower it (0.003).
// To avoid saturating the tile requests:
//  - only the layer of the current step is added at first (once the map is ready);
//  - the fjord layers (everything except the overview) are preloaded one by
//    one in the background, but only after the first fjord step is shown;
//  - while the overview is shown, the fjord layers are hidden (setShown(false)),
//    so they do not request tiles for a view where they are not needed.
var HIDDEN = 0.01;
var PRELOAD_DELAY = 2500;   // ms between background layers

var tools = map.drawingTools();
tools.setShown(false);            // hide the drawing toolbar
tools.setLinked(false);

var stepLayers = [];
var added = [];
var ready = false;
var current = null;
var currentViewName = null;
var liveView = null;     // view currently set on the map (updated while flying)
var viewTimer = null;
var FLY_DELAY = 500;     // ms per zoom level in the fly-in / fly-out effect
var preloadStarted = false;
var fadeTimer = null;
var FADE_STEPS = 8;      // number of opacity steps
var FADE_DELAY = 40;     // ms between steps (~0.3 s fade)

function isCtx(k) { return TIMELINE[k].type === 'context'; }

function ensureAdded(k) {
  if (!added[k]) {
    added[k] = true;
    map.layers().add(stepLayers[k]);
  }
}

// Overview step: only its layer is shown. Fjord steps: all fjord layers shown.
function updateShown(to) {
  stepLayers.forEach(function (l, k) {
    l.setShown(isCtx(to) ? k === to : !isCtx(k));
  });
}

function crossFade(from, to) {
  if (fadeTimer !== null && ui.util.clearTimeout) { ui.util.clearTimeout(fadeTimer); }
  // layers that must be visible during the transition
  stepLayers[to].setShown(true);
  if (!isCtx(to)) {
    stepLayers.forEach(function (l, k) { if (!isCtx(k)) { l.setShown(true); } });
  }
  stepLayers.forEach(function (l, k) { if (k !== from && k !== to) { l.setOpacity(HIDDEN); } });
  if (from === null || !ui.util.setInterval) {           // no animation available
    if (from !== null) { stepLayers[from].setOpacity(HIDDEN); }
    stepLayers[to].setOpacity(1);
    updateShown(to);
    return;
  }
  var n = 0;
  fadeTimer = ui.util.setInterval(function () {
    n++;
    var a = Math.min(1, n / FADE_STEPS);
    stepLayers[to].setOpacity(Math.max(HIDDEN, a));
    if (from !== to) { stepLayers[from].setOpacity(Math.max(HIDDEN, 1 - a)); }
    if (a >= 1) {
      ui.util.clearTimeout(fadeTimer);
      fadeTimer = null;
      updateShown(to);
    }
  }, FADE_DELAY);
}

// Moves the map to view `v` zooming one level at a time (fly effect), moving
// the centre gradually. Calls onDone() when it arrives. If it is the first
// view (or there is no timer support) it jumps there at once.
function flyTo(v, onDone) {
  if (viewTimer !== null && ui.util.clearTimeout) {
    ui.util.clearTimeout(viewTimer);
    viewTimer = null;
  }
  var from = liveView;
  if (from === null || !ui.util.setInterval) {
    map.setCenter(v.lon, v.lat, v.zoom);
    liveView = {lon: v.lon, lat: v.lat, zoom: v.zoom};
    if (onDone) { onDone(); }
    return;
  }
  var frames = Math.max(1, Math.abs(v.zoom - from.zoom));
  var n = 0;
  viewTimer = ui.util.setInterval(function () {
    n++;
    var t = Math.min(1, n / frames);
    var z = n >= frames ? v.zoom : Math.round(from.zoom + (v.zoom - from.zoom) * t);
    liveView = {lon: from.lon + (v.lon - from.lon) * t,
                lat: from.lat + (v.lat - from.lat) * t,
                zoom: z};
    map.setCenter(liveView.lon, liveView.lat, z);
    if (n >= frames) {
      ui.util.clearTimeout(viewTimer);
      viewTimer = null;
      if (onDone) { onDone(); }
    }
  }, FLY_DELAY);
}

// Shows step i: changes the layer and, when the kind of view changes
// (overview <-> fjord), flies the map. Going to the fjord: first zoom in over
// the (cheap) overview image, then reveal the fjord layer. Going back to the
// overview: switch to the overview image at once, then zoom out.
// The view is only reset when the kind of step changes, so panning/zooming
// inside the fjord steps is not undone every time the step changes.
function goTo(i) {
  var name = isCtx(i) ? 'context' : 'fjord';
  var v = name === 'context' ? CONTEXT_VIEW : fjordView;
  var prev = current;
  current = i;
  if (prev === null) {                         // first display: no animation
    crossFade(null, i);
    flyTo(v, null);
    currentViewName = name;
    if (name === 'fjord') { startPreload(); }
    return;
  }
  if (name === currentViewName) {              // same kind of view: only the layer
    crossFade(prev, i);
    if (name === 'fjord') { startPreload(); }
    return;
  }
  currentViewName = name;
  if (name === 'fjord') {                      // overview -> fjord
    flyTo(v, function () {
      if (current !== i) { return; }           // the user already moved on
      crossFade(prev, i);
      startPreload();
    });
  } else {                                     // fjord -> overview
    crossFade(prev, i);
    flyTo(v, null);
  }
}

// Adds the fjord layers to the map one by one in the background.
function startPreload() {
  if (preloadStarted) { return; }
  preloadStarted = true;
  var queue = [];
  TIMELINE.forEach(function (ev, k) { if (!isCtx(k)) { queue.push(k); } });
  function next() {
    while (queue.length && added[queue[0]]) { queue.shift(); }
    if (!queue.length) { return; }
    ensureAdded(queue.shift());
    ui.util.setTimeout(next, PRELOAD_DELAY);
  }
  if (ui.util.setTimeout) {
    ui.util.setTimeout(next, PRELOAD_DELAY);
  } else {
    queue.forEach(ensureAdded);
  }
}

function show(i) {
  var ev = TIMELINE[i];
  stepLabel.setValue('Step ' + (i + 1) + ' of ' + TIMELINE.length);
  titleLabel.setValue(ev.title);
  textLabel.setValue(ev.text);
  legendLabel.setValue(legends[ev.type]);
  dateLabel.setValue(ev.type === 'change' ? ev.before + ' -> ' + ev.after
                                          : (ev.date || ev.dateLabel));
  if (ready) {
    ensureAdded(i);
    goTo(i);
  }

  warnLabel.setValue(ready ? '' : 'Preparing the map (computing the area shared by all images)...');
  if (!ready) { return; }
  if (ev.type === 'context') { return; }

  // Radar steps: show which passes were actually used
  if (ev.type === 'change') {
    ee.List([nearestRadarDay(ev.before, ev.window), nearestRadarDay(ev.after, ev.window)])
      .evaluate(function (d, err) {
      if (slider.getValue() !== i + 1) { return; }
      if (err) {
        warnLabel.setValue('No Sentinel-1 pass covering both points within +-' +
                           (ev.window || RADAR_WINDOW) + ' days of ' + ev.before + ' or ' +
                           ev.after + '. See the list of radar dates in the Console.');
        return;
      }
      dateLabel.setValue('Radar ' + d[0] + ' -> ' + d[1]);
      if (d[0] !== ev.before || d[1] !== ev.after) {
        warnLabel.setValue('Note: closest radar passes used: ' + d[0] + ' and ' + d[1] + '.');
      }
    });
    return;
  }

  // Optical steps: check that the chosen day really has data over both points
  var days = [ev.date];
  ee.List(days.map(function (d) {
    var c = onDay(s2, d);
    return ee.List([c.filterBounds(shelfPoint).size(), c.filterBounds(lakePoint).size()]);
  })).evaluate(function (counts) {
    if (slider.getValue() !== i + 1) { return; }   // user already moved on
    var missing = [];
    counts.forEach(function (c, k) {
      if (c[0] === 0 || c[1] === 0) { missing.push(days[k]); }
    });
    if (missing.length) {
      warnLabel.setValue('Warning: no data over both points on ' + missing.join(', ') +
                         '. Check this date in TIMELINE.');
    }
  });
}

slider.onChange(function (v) { show(v - 1); });

// Builds all layers (optical ones clipped to the final roi) and shows the
// current step (the overview at start).
function start(finalRoi, center) {
  roi = finalRoi;
  fjordView = {lon: center.lon, lat: center.lat, zoom: FJORD_ZOOM};
  stepLayers = TIMELINE.map(function (ev) {
    var l = layerFor(ev);
    l.setOpacity(HIDDEN);
    return l;
  });
  added = TIMELINE.map(function () { return false; });
  ready = true;
  current = null;
  currentViewName = null;
  liveView = null;
  show(slider.getValue() - 1);          // adds and shows only the current layer

  // Reference points drawn on the client (drawing-tools layers): they appear
  // instantly and always stay on top, even while the images are loading.
  tools.layers().reset([
    ui.Map.GeometryLayer({geometries: [shelfPoint], name: 'Milne Ice Shelf',
                          color: 'ff0000', locked: true}),
    ui.Map.GeometryLayer({geometries: [lakePoint], name: 'Milne Fiord epishelf lake',
                          color: 'ffd700', locked: true})
  ]);

  if (DIAGNOSTIC) { runDiagnostic(); }
}

// ---------------- 6. Area shared by ALL optical dates ----------------
// Intersection of the footprints of the Sentinel-2 images of every optical
// step, shrunk by 1 km to avoid ragged tile edges. Computed once on the
// server and then used as a fixed clipping geometry for every optical layer
// and to centre the fjord view.
var commonFootprint = TIMELINE.filter(function (e) { return e.type === 'optical'; })
  .map(function (e) { return onDay(s2, e.date).geometry(); })
  .reduce(function (a, b) { return a.intersection(b, ee.ErrorMargin(100)); });
var commonRoi = commonFootprint.buffer(-1000, 100).simplify(100);

// Centre (lon, lat) of the bounding box of a GeoJSON geometry, or null.
function bboxCenter(geo) {
  var box = {w: 999, s: 999, e: -999, n: -999};
  function walk(c) {
    if (typeof c[0] === 'number') {
      box.w = Math.min(box.w, c[0]); box.e = Math.max(box.e, c[0]);
      box.s = Math.min(box.s, c[1]); box.n = Math.max(box.n, c[1]);
    } else {
      c.forEach(walk);
    }
  }
  if (geo.geometries) {
    geo.geometries.forEach(function (g) { walk(g.coordinates); });
  } else if (geo.coordinates) {
    walk(geo.coordinates);
  }
  if (box.w > box.e || box.s > box.n) { return null; }
  return {lon: (box.w + box.e) / 2, lat: (box.s + box.n) / 2};
}

ee.Dictionary({geo: commonRoi, area: commonRoi.area(100)})
  .evaluate(function (res, err) {
    var bad = err || !res || !res.area || res.area < 1e8;   // < 100 km2 -> suspicious
    var center = bad ? null : bboxCenter(res.geo);
    if (bad || !center) {
      print('Could not compute the common area (' + (err || 'too small or empty') +
            '): using DEFAULT_ROI.');
      start(DEFAULT_ROI, {lon: lon, lat: lat});
    } else {
      start(ee.Geometry(res.geo), center);
    }
  });

// ---------------- 7. DIAGNOSTIC (Console only; set DIAGNOSTIC = false to publish) ----------------
function runDiagnostic() {
  print('ROI area (km2)', roi.area(100).divide(1e6));
  print('Fjord view centre (lon, lat) and zoom', fjordView);
  print('ROI contains the shelf point?', roi.contains(shelfPoint, ee.ErrorMargin(10)));
  print('ROI contains the lake point?', roi.contains(lakePoint, ee.ErrorMargin(10)));
  TIMELINE.forEach(function (e) {
    if (e.type !== 'optical') { return; }
    var valid = onDay(s2, e.date).mosaic().select('B8').mask()
      .reduceRegion({reducer: ee.Reducer.mean(), geometry: roi, scale: 200,
                     maxPixels: 1e9, bestEffort: true}).get('B8');
    print('Fraction of ROI with valid data on ' + e.date + ' (1 = full)', valid);
  });
}