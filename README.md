# TV Home for Samsung TVs

The calm Home screen of [TV Home for LG](https://github.com/ALQU-IT/lg-webos-tv-home)
as an app for Samsung TVs: your photos, the clock, and your apps in a dock.

![Samsung's Home screen and TV Home, side by side](docs/before-after.gif)

<sub>▶ [Drag the divider yourself](https://alqu-it.github.io/smasmug-home-tv/)</sub>

![All apps](docs/all-apps.jpg)

## What you need

| | |
|---|---|
| [**Apps2Samsung**](https://github.com/Apps2Samsung/Apps2Samsung) | puts TV Home and Vetro on the TV; runs on your computer or phone |
| [**Vetro**](https://github.com/andrearicci93/vetro) | runs on the TV and opens TV Home when you press the Home button; needs root, which it sets up itself |
| A Samsung account | Apps2Samsung asks you to sign in once, to make the certificate for your TV |

Without Vetro, TV Home still runs, but only as an app you open yourself: the Home button keeps opening Samsung's Home.

Needs Tizen 6.0 or newer (about 2021 on), the same as Vetro. Vetro does not get root on every model and firmware:
check its [compatibility list](https://github.com/andrearicci93/vetro#compatibility) first.
It runs on a real Samsung TV; other models may behave differently - see [What is tested](#what-is-tested).

## Install

The TV and your computer (or phone) must be on the same network. *Restart* means hold the remote's power button until the
logo shows, or unplug the TV for 30 seconds; standby is not enough.

**1. Get Apps2Samsung and TV Home**

Install Apps2Samsung. On Windows:

```powershell
winget install Apps2Samsung.Apps2Samsung
```

For macOS, Linux, Android and iPhone, see [its download page](https://github.com/Apps2Samsung/Apps2Samsung#get-it).
Then download [`TV-Home-1.4.0.wgt`](dist/TV-Home-1.4.0.wgt) from this repository.

**2. Prepare the TV**

1. On the TV, open **Apps** and type **12345** (on Tizen 10, go to **App Settings** in Apps first).
2. Switch **Developer Mode** on and set **Host PC IP** to the address of the computer or phone with Apps2Samsung.
3. Restart the TV.

**3. Install Vetro and TV Home**

1. Open Apps2Samsung and choose your TV. The first time, sign in to your Samsung account.
2. Find **Vetro** in the catalog and install it. It is marked *root*: confirm when asked.
3. Choose **Install a file…**, pick `TV-Home-1.4.0.wgt` and install it.
4. On the TV, open **Vetro** once and **TV Home** once.

**4. Let Vetro start**

1. On the TV, open **Apps**, type **12345** again and set **Host PC IP** to `127.0.0.1`.
2. Restart the TV and wait a minute or two.
3. On your phone or computer, open `http://<tv-ip>:8099`. It should say *Root agent: connected*. If not, see
   [Vetro's help](https://github.com/andrearicci93/vetro/blob/HEAD/app/docs/INSTALLATION.md#if-the-dashboard-says-the-root-agent-is-not-connected).

**5. Put TV Home on the Home button**

On that page, open **Vetro UI → Launcher**: turn the Vetro launcher off if it is on, choose another app, and pick **TV Home**.
Press Home on the remote: TV Home opens.

Leave **Let TV Home control Vetro** off. TV Home does not need it, and it would give the app root rights.

### Update TV Home

Set **Host PC IP** to your computer's address and restart the TV, install the new `.wgt` with Apps2Samsung, then set it back to
`127.0.0.1` and restart again.

### Samsung's Home and settings

Samsung's Home stays one press away: the **Samsung Home** tile in All apps.
The TV's own settings are the **Settings** tile in the dock. It opens the full settings at
their network page. What works differs between TVs: if another menu opens, hold OK on the tile, choose **Open in another
way** and try them; the tile keeps your choice. One of them presses the remote's Menu key through the TV's network
remote: the TV asks once whether TV Home may do that, choose **Allow**.

## Remote

| Key | What it does |
|---|---|
| ◀ ▶ | move along the dock |
| **OK** | open the app or input |
| **hold OK** | move, add to / remove from the dock, hide |
| ▼ | All apps (▲ or Back to return) |
| ▲ | photos only (◀ ▶ change the photo; ▼, OK or Back to return) |

The **TV Home** tile in All apps has the clock format, moving photos on/off, the language, and a way out of a forgotten password.

## Photos, names and password

Open the address at the bottom of All apps (`http://<tv-ip>:8651`) on your phone: add, reorder and remove photos,
set the seconds per photo, the name in the greeting, the names of the HDMI inputs ("PS5"), and a password.

<img src="docs/photo-page.jpg" alt="The photo page on a phone" width="300">

When you add a photo, a 16:9 frame shows what the TV will: drag the photo, zoom, centre or rotate it. **Add all** takes the
other photos as they come: centred, a little above the middle so that faces stay in.

Until you add photos, the TV shows four built-in pictures. Up to 200 photos, 400 MB in all.

Without a password, anyone on your home network can use that page. It can only manage photos and these settings, other
websites cannot use it, and nothing leaves your home.

## Language

English and Italian. TV Home follows the language of the TV, and the photo page that of the phone, until you choose one
in the **TV Home** tile or on the photo page: that one then counts for both. The texts are in `app/lang.js`.

## What is different from the LG version

- **No Uninstall** in the options: a Samsung app may not do that without root. Use Samsung's Apps or Vetro.
- **Inputs**: a TV that does not tell apps its inputs gets TV and HDMI 1 to 4 anyway; hide the ones it does not have. Hold OK on
  one to see what the TV answered.
- **Input names** are set on the phone page; Samsung does not tell apps the names from its Source menu.
- **Icons**: tiles use the app's own icon where the TV lets it be read, otherwise its name on a colour.

## What is tested

On one Samsung TV, versions up to 1.3.1 were installed and used, with a photo added from a phone. Version 1.4.0 has not been
confirmed on a TV yet.

`npm test` drives the Home screen with the remote's keys against a stand-in for Samsung's API, together with the real
photo service and phone page. It also ran on Chromium 76 and Node.js 12, the generation in Tizen 6 TVs, and Vetro's own
check accepts the app as a custom launcher. What can differ from one TV model to another: the icons, switching to HDMI, which
menu the Settings tile opens, and how smoothly it runs.

## Development

```bash
npm run demo     # the photo service on this computer; open app/index.html in a browser for the Home screen
npm run build    # dist/TV-Home-<version>.wgt (version: app/config.xml)
npm test         # needs Playwright
```

| | |
|---|---|
| `app/app.js` | dock, All apps, options, remote |
| `app/tv.js` | everything that talks to the TV |
| `app/lang.js` | the Italian texts |
| `app/photos.js` | background photos and the frosted glass |
| `app/service/remote.js` | the Menu key for the Settings tile |
| `app/service/main.js` | the photo service and phone page (`app/photos-ui/`) |

## Credits

Design, photo page and photo service: [TV Home for LG](https://github.com/ALQU-IT/lg-webos-tv-home) (MIT).
How Samsung TVs list apps, icons and inputs: [Settle](https://github.com/SherrySingh03/settle) (MIT), and through it
switching inputs without the TV's list: [APL Launcher](https://github.com/Knikt/APL-Launcher-for-TizenOS) (MIT).
Font: [Inter](https://github.com/rsms/inter) (OFL, `app/fonts/LICENSE-Inter.txt`). [MIT](LICENSE) licence.
The picture of Samsung's Home screen is cropped from one by Samsung. Not affiliated with Samsung.
