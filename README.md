# Vector Studio

Vector Studio turns PNG, JPEG and WebP images into editable SVG paths. Tracing runs in a browser worker. There is no image upload service, account or analytics.

## Run locally

Use Node.js 22.20 or another compatible version and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Choose a file, select a preset and click **Trace image**. Use **Compare** to check the edges or **Outline** to inspect the paths. You can edit colours, compare optimisation levels and export individual SVGs or a ZIP.

| Preset | Best starting point |
| --- | --- |
| Digital illustration | Colour drawings with shading and organic curves |
| Flat illustration | Stickers and simple artwork with a few solid fills. Set the target to match your palette. |
| Logo | Strong corners and clean geometric forms |
| Line art | Black ink on white paper. Adjust the threshold to keep faint strokes. |
| High detail | Fine texture and small features that need a broad palette |
| Simplified vector | Fewer colours and smoother shapes, with less detail |
| Custom | Your latest manual tracing settings |

Tracing approximates the original. Soft transparency, photographs and textures may produce seams, missing fine marks or large files. Animated WebP uses the first decoded frame. Inputs over 24 megapixels or 40 MB require explicit downsampling. Lossless is the default SVG optimisation setting. It compares rendered pixels before and after optimisation at up to 2,048 pixels on the longest side.

## Development and testing

```sh
npm test
npm run build
```

The development and production scripts automatically regenerate the browser binding and sample images from source. Run `npm run generate` to do that separately. Production builds verify the third-party notices against the lockfile. After reviewing any dependency licence changes, regenerate the notices with `npm run notices`.

For browser testing, install Chrome and run `npx playwright install firefox webkit`. With the development server running on port 5173, run `npm run qa`, `node tests/mobile.mjs` and `node tests/probe.mjs`. The probe compares source masks and rendered SVGs using generated test fixtures.

## Privacy and artwork

The repository contains source code for the demo and test drawings in [tests/fixtures.mjs](tests/fixtures.mjs). No artwork files are required in Git. The only sample images in the build are the three generated demos. The software source download is assembled from an explicit file list. The browser remembers interface preferences and custom tracing settings, including any sampled background colour. Imported images are held in memory and exports go to your chosen download location.

Keep private artwork outside this directory. The Git ignore rules allow only expected source and documentation types. Check staged changes before committing, including text and metadata. When reporting an issue, share only examples you have permission to publish.

## Licence

Copyright © 2026 Vector Studio contributors.

Vector Studio is free software under the [GNU General Public License, version 2 only](LICENSE) (SPDX `GPL-2.0-only`). You may use, modify and redistribute it under those terms. It comes without warranty. This licence covers the application and sample generator. The independent image converter and its loader generator are distributed under [their own MIT licence](CONVERTER-LICENSE), with [separate notices](CONVERTER-NOTICES.txt). You retain your rights to your own artwork. Tracing an image grants no additional rights to its contents.

Third-party software retains its own terms. See [Third-party notices](THIRD-PARTY-NOTICES.txt) for the runtime dependency tree and licence texts.

- [VTracer 1.1.0](https://github.com/visioncortex/vtracer/tree/cd4519a02808ab53c61ac2da21e6e05504fdcfd8) uses the MIT option. The binding generator adapts the Node loader for browser WebAssembly.
- [esm-potrace-wasm 0.5.1](https://github.com/tomayac/esm-potrace-wasm/tree/6e09291c5808435830a8d1c519057fd6bfcc2050) provides GPLv2 tracing for monochrome curves and flat-colour masks. This link uses the npm package's recorded source revision. Its upstream package manifest still reads 0.5.0.
- React, Lucide, SVGO and fflate provide the interface, icons, optimisation and ZIP export.

The compiled site includes a **Download source** link, licence text, warranty disclaimer and third-party notices. See [Source and redistribution](SOURCE.md) for the contents, dependency revisions, rebuild commands and requirements for modified releases. Keep the matching source download with every distributed build.
