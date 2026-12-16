# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Noche de Ceniza: build, offline file and hosting

The game is a single self-contained file. Everything it needs (three.js, models, textures, sound) is inside it.

### Build

```sh
bash game-src/build.sh   # writes public/zombies.html from game-src/
bunx vitest run          # rule tests (points, costs, rounds)
```

Never edit `public/zombies.html` by hand.

### Play offline

Copy `public/zombies.html` anywhere (rename it `index.html` if you like) and open it in a browser. It runs from `file://` with no server and no network. On iPhone/iPad, open it once from a hosted address and use Share → Add to Home Screen to get a full-screen icon.

### Host it as a web app

Two ways, both keep assets working because there are no asset requests to break:

1. **This app (Lovable publish).** `src/routes/index.tsx` shows `/zombies.html` in a full-screen iframe. Publishing the project hosts it as is.
2. **Any static host** (Netlify, Vercel, GitHub Pages, Cloudflare Pages, S3, nginx). Upload `zombies.html` as `index.html`. No build step, no rewrites, no folders. It works from any sub-path because it references nothing by URL.

Checklist for hosting or embedding:

- Serve over HTTPS. Fullscreen, pointer lock, gamepads and Add to Home Screen need a secure origin.
- Serve it as `text/html; charset=utf-8` with compression on (the file is about 0.7 MB, about 0.2 MB compressed).
- Cache: `Cache-Control: no-cache` on the HTML (it revalidates and updates on the next visit), or long caching if you rename the file per release.
- If you embed it in your own page, give the iframe the whole viewport and these permissions, or mouse look, gamepads and sound stop working:
  ```html
  <iframe src="/zombies.html" allow="fullscreen; gamepad; autoplay" allowfullscreen
          style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>
  ```
- Touch: do not wrap the game in a scrolling page, and do not add your own headers or banners over it. The game sets its own viewport (`viewport-fit=cover`, no zoom), disables page scroll and pull-to-refresh, and keeps controls clear of the notch; a parent page that scrolls or zooms steals those gestures. The parent page needs `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- A Content-Security-Policy, if you set one, must allow inline script and style, `data:` and `blob:` images, and `blob:` media (user audio packs): `default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob: data:`.
- Settings and audio packs are saved per origin in the browser, so they do not follow a player from the offline file to the hosted address.
- Offline after hosting: a visited page is only kept by the normal browser cache. For guaranteed offline play, hand players the file itself. A host that wants an installable offline app can add its own service worker that caches the one HTML file; the game does not ship one, so it never interferes with previews or updates.

### Performance settings

Ajustes → Vídeo → Calidad. `auto` picks `high` on desktop and `medium`/`low` on phones and tablets.

| | resolution cap | shadows | warm point lights | surface relief |
| --- | --- | --- | --- | --- |
| low | 1x | off | lava only | off |
| medium | 1.5x | off | 2 | off |
| high | 2x | 2048 map | 5 | on |

In automatic mode the render resolution also drops and recovers with the frame rate. Static map detail is merged into two draw calls per map; a match draws about 130 to 190 calls. The menu backdrop runs at 30 fps and is destroyed when a match starts.
