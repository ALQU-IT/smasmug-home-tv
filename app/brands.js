// brands.js - tile colours for well-known apps, used when an app's own icon
// cannot be read (the tile then shows its name in this colour) and behind
// icons without a background. The order is also the dock's order at first.
'use strict';

var BRANDS = [
  [/netflix/i, '#b20710'],
  [/youtube|tizentube|cobalt-yt/i, '#c4001f'],
  [/prime ?video/i, '#0f6fb8'],
  [/disney/i, '#0b3a6b'],
  [/spotify/i, '#15803d'],
  [/apple ?tv|aria-video/i, '#1b1b1f'],
  [/emby/i, '#2f7d2a'],
  [/jellyfin/i, '#4b3f8f'],
  [/plex/i, '#8a5a00'],
  [/stremio/i, '#5b3fa8'],
  [/\bmax\b|hbo/i, '#1c2aa8'],
  [/paramount/i, '#0a4bd0'],
  [/hulu/i, '#0f7a4d'],
  [/dazn/i, '#26261f'],
  [/twitch/i, '#6d3fd0'],
  [/apple ?music/i, '#c0263f'],
  [/xbox/i, '#107c10'],
  [/geforce/i, '#4b7a00'],
  [/browser|internet/i, '#2f6fde'],
  [/tv ?plus/i, '#2747c7'],
  [/smartthings/i, '#0b72b5'],
  [/gallery|photo/i, '#7b4fd6'],
  [/vetro/i, '#3a4a5c'],
  [/store|^apps$/i, '#2f9e5b']
];
var NEUTRAL = '#3a3f4a';

function brandIndex(t) {
  for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i][0].test(t.name) || BRANDS[i][0].test(t.id)) return i;
  return -1;
}
function brandColor(t) { var i = brandIndex(t); return i === -1 ? NEUTRAL : BRANDS[i][1]; }

// TV Home's own tiles, as on LG: grey for the inputs, white line icons.
var ICONS = {
  gamepad: '<svg viewBox="0 0 224 134"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M86 48h52c9 0 14 5 17 13l7 25c3 10-2 18-10 18-6 0-9-3-13-8l-6-7H91l-6 7c-4 5-7 8-13 8-8 0-13-8-10-18l7-25c3-8 8-13 17-13z"/><path d="M103 48v-8h18v8M90 60v16M82 68h16"/></g><g fill="#fff"><circle cx="133" cy="60" r="3.6"/><circle cx="133" cy="76" r="3.6"/><circle cx="125" cy="68" r="3.6"/><circle cx="141" cy="68" r="3.6"/></g></svg>',
  hdmi: '<svg viewBox="0 0 224 134"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M74 48h76v22l-12 14H86L74 70z"/><path d="M92 60h40M112 84v18"/></g></svg>',
  tv: '<svg viewBox="0 0 224 134"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="74" y="34" width="76" height="50" rx="8"/><path d="M96 100h32"/></g><path d="M105 49v20l17-10z" fill="#fff"/></svg>',
  home: '<svg viewBox="0 0 224 134"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M78 68l34-30 34 30"/><path d="M87 62v36h50V62"/></g></svg>',
  gear: '<svg viewBox="0 0 224 134"><g fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"><path d="M105.3 42.9L106.4 34.5L117.6 34.5L118.7 42.9L124.3 45.2L131.1 40.1L138.9 47.9L133.8 54.7L136.1 60.3L144.5 61.4L144.5 72.6L136.1 73.7L133.8 79.3L138.9 86.1L131.1 93.9L124.3 88.8L118.7 91.1L117.6 99.5L106.4 99.5L105.3 91.1L99.7 88.8L92.9 93.9L85.1 86.1L90.2 79.3L87.9 73.7L79.5 72.6L79.5 61.4L87.9 60.3L90.2 54.7L85.1 47.9L92.9 40.1L99.7 45.2z"/><circle cx="112" cy="67" r="10"/></g></svg>',
  sliders: '<svg viewBox="0 0 224 134"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M78 48h34M132 48h14M78 86h14M112 86h34"/><circle cx="122" cy="48" r="9"/><circle cx="102" cy="86" r="9"/></g></svg>'
};
