# Noah Li Portfolio

Source for [noahliportfolio.com](https://noahliportfolio.com): film, graphic design and engineering work by Noah Li.

## How it's built

Plain HTML, CSS and JavaScript. There is no build step and nothing to install.

| Page | File |
| --- | --- |
| Home (hover / auto-playing video previews) | `index.html`, `style.css` |
| All work | `works.html`, `works-style.css` |
| Photo gallery (an open book) | `photos.html`, `photos-style.css`, `photos.js` |
| Adding photos (private tool) | `add-photos.html`, `add-photos.css`, `add-photos.js` |
| Engineering portfolio | `engineering.html` |
| Individual projects | `projects/*.html`, `projects/project-style.css` |

The "← BACK" link in the top left corner of All Work, the photo gallery and the film project pages is shared: `home-link.css` styles it, and `home-link.js` sends it to the page the visitor came from, or to the homepage if they opened the page directly.

On phones the pages drop to plain layouts: the film pages put the text above the videos, and the photo gallery is one list instead of a book.

The pen scribble that appears under clickable text on hover is `scribble.js`, loaded by every page except the photo tool. Its speed and thickness are set at the top of the file.

Clicking an email address copies it and shows an "Email copied" notification. That is `copy-email.js`, loaded by every page that shows an email address.

Media lives in `assets/`:

- `assets/videos/<project>/` holds the project clips. Clips are 1080p H.264 with "fast start" enabled so they begin playing before they finish downloading.
- Files ending in `_low.mp4` are small 540p copies used by the home page so previews start instantly.
- `assets/images/graphics/` holds the graphic design pieces as JPGs.
- `assets/videos/photos/busan.mp4` is the hidden video that plays when you click 부산 on the photo gallery.
- `assets/images/photos/` holds the gallery photos. `photos.json` lists them in order.
- `assets/Assembly_gltf/` and `assets/Pressure_Vessel/` hold the 3D models for the engineering pages.

## Preview locally

From the repo folder, run any static file server, for example:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Adding photos to the gallery

Open [noahliportfolio.com/add-photos.html](https://noahliportfolio.com/add-photos.html). The first visit on each device asks for a GitHub key: a fine-grained personal access token limited to this repository, with Contents set to read and write. After that, choose photos and press Publish.

The page shrinks each photo and removes its location data before uploading. It is not linked from the site, and it can't change anything without the key. Removing a photo takes it off the site, but it stays in this repository's public history.

## Adding a new video

Keep files small so the site stays fast. This ffmpeg command converts a clip to the same format as the rest of the site:

```sh
ffmpeg -i input.mp4 -vf "scale='min(1920,iw)':-2" -c:v libx264 -preset slow -crf 23 \
  -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart output.mp4
```

On the All Work and project pages, add the clip like this. `lazy-video.js` then loads and plays it only when it is about to come on screen. `width` and `height` are the clip's own size, so the page doesn't jump while it loads.

```html
<video src="output.mp4" width="1920" height="1080" data-lazy muted loop playsinline preload="none"></video>
```

For a home page preview, also make a `_low.mp4` copy next to it:

```sh
ffmpeg -i output.mp4 -vf "scale=-2:540" -c:v libx264 -crf 27 -an -movflags +faststart output_low.mp4
```

## Adding an episode to WE'RESTILLHERE

The series page, `projects/werestillhere.html`, builds itself from the `episodes` list near the bottom of the file. Put the video and a `.jpg` picture with the same name in `assets/videos/werestillhere/`, then add a line to the end of the list:

```js
{ title: 'Episode title', film: '2.mp4', length: '2:10', about: 'A line about it.' }
```

`length` and `about` are optional. For a video that lives on Instagram or YouTube, use `watch: 'https://...'` and `still: '2.jpg'` in place of `film`. The numbering, episode count and layout update on their own. The look is in `projects/series.css`, and the banner is `banner.mp4` (a silent loop) and `banner.jpg`.

## The photo behind the crooked frame

On the All Work wall (not on phones) the Milkrun frame hangs crooked. The first click straightens it and a behind-the-scenes photo falls out; the next click opens the project. To change the photo, replace `assets/images/behind/milkrun.jpg` with a JPG about 1600px on its long side. To move the secret to another film, move `crooked` and `behind` to that film's line in the `films` list in `works.html`. `drop` is how far the photo falls, so pick a film with empty wall below it.

## Deploying

The site is hosted on GitHub Pages with the custom domain in `CNAME`. Anything merged into `main` goes live within a minute or two.
