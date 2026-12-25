// demo.js - stand-in data for trying TV Home in a browser on a computer.
'use strict';

var DEMO = {
  apps: [
    ['org.tizen.netflix-app', 'Netflix'], ['com.samsung.tv.cobalt-yt', 'YouTube'], ['org.tizen.primevideo', 'Prime Video'],
    ['MCmYXNxgcu.DisneyPlus', 'Disney+'], ['rJeHak5zRg.Spotify', 'Spotify'], ['com.samsung.tv.aria-video', 'Apple TV'],
    ['AprZAARz4r.Jellyfin', 'Jellyfin'], ['org.tizen.browser', 'Internet'], ['com.samsung.tv.gallery', 'Gallery'],
    ['com.samsung.tv.store', 'Apps'], ['com.samsung.tv.csfs', 'Home'], ['vetrotvapp.app', 'Vetro'], ['abcdefghij.Weather', 'Weather Channel Live']
  ].map(function (a) { return { id: a[0], name: a[1], packageId: a[0].split('.')[0], iconPath: '', show: true }; }),
  sources: { connected: [{ type: 'TV', number: 1 }, { type: 'HDMI', number: 1 }, { type: 'HDMI', number: 2 }], disconnected: [{ type: 'HDMI', number: 3 }] }
};
