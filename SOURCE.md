# Vector Studio source and redistribution

The application is GPL-2.0-only. See LICENSE and THIRD-PARTY-NOTICES.txt. The independent converter has its own MIT licence and third-party notices. The software is supplied without warranty.

## Obtaining and rebuilding the application

**Download source** retrieves `source.zip` from the same directory as the site. No account is needed. It includes the TypeScript and CSS, HTML, generation scripts, tests, lockfile, licences, source manifest and a nested archive of third-party sources. The nested archive is for reading and modifying dependencies. It is not downloaded during ordinary tracing.

With Node 22.20 and npm installed, unpack the source ZIP, enter the Vector-Studio directory and run:

```sh
npm ci
npm test
npm run build
```

npm retrieves pinned packages from the registry. The build regenerates the tracing adapter, test inputs, sample artwork and source ZIP. It checks dependency and engine digests and verifies the source download against the working files. The distributable files are in dist. Keep them together, including the source ZIP, licence, notices and converter directory. Rebuild whenever the source changes. Keep matching source available for each binary version offered for download.

## Third-party source inventory

Unpack vendor-sources.zip separately. The following directories contain upstream sources, interfaces, build configuration and notices. Test suites, unrelated apps, demonstration artwork and generated binaries are generally omitted. npm/packages contains additional distributed JS, declarations, metadata and licences for runtime packages, including nested versions. See package-lock.json for npm versions and integrity values.

- **potrace** contains the C/C++ files under wasm, headers, JS wrapper, TypeScript interface and Emscripten build scripts from [the npm gitHead for esm-potrace-wasm 0.5.1](https://github.com/tomayac/esm-potrace-wasm/tree/6e09291c5808435830a8d1c519057fd6bfcc2050). The upstream manifest at that commit still says 0.5.0. Its checked-in dist/index.js, including the embedded WebAssembly, matched the installed 0.5.1 file byte for byte. Its src/index.d.ts matched the npm declarations. The project uses GPL version 2. Original notices and licence texts remain in place.
- **react** contains React and React DOM 19.3.1 sources from facebook/react revision 61aa00df822d0eb76d0362eb8b6fdd3527693efe. **scheduler** uses revision 1d34f91dfde6bba84d08b683aaba164c7194dacb for 0.28.0. The respective package directories, shared implementation and build tooling accompany the npm JS.
- **lucide** includes the React and shared sources for lucide-icons/lucide 1.96.0 and the icon modules used here extracted from npm source maps. **fflate** comes from 101arrowz/fflate v0.8.4 and **svgo** from svg/svgo v4.1.0.
- **vtracer** contains the independent converter's Rust sources from [VTracer 1.1.0](https://github.com/visioncortex/vtracer/tree/cd4519a02808ab53c61ac2da21e6e05504fdcfd8). The published Node crate did not include a Cargo lockfile. A separate resolution for the WebAssembly target is included at nodejs/Cargo.lock with Rust package sources under rust. It is a reconstruction, not an assertion of a bit-identical Rust build. The website uses the pinned npm WASM verbatim. See CONVERTER-NOTICES.txt for credits and licence terms.
- **toolchain-notices** records additional compiler and standard library notices.

## Modifying the tracing engines

For Potrace, install Emscripten with em++ available, enter the unpacked potrace directory and run `npm ci --ignore-scripts` followed by `npm run build`. The upstream build compiles wasm/*.c, appends src/potrace.js, embeds the WASM and exports potrace and init. See build.sh and build.ps1. The application imports the resulting JS via esm-potrace-wasm. The upstream compiler version is not pinned.

For the independent converter, the Rust package's build command uses wasm-pack in vtracer/nodejs with the nodejs target. With Rust, the wasm32-unknown-unknown target and wasm-pack installed, run `wasm-pack build --target nodejs --out-dir pkg`. The browser adaptation is in tests/binding.mjs. It replaces the Node loader and exposes a one-file worker. This standalone utility does not import the application or Potrace. To use it independently, create a module Worker for converter/convert.js and send one PNG Blob via postMessage. Optionally send a JSON string containing VTracer options as a separate message before the file. The settings and file both stay in the browser. The worker replies with an SVG Blob or a plain-text error. Terminate it after receiving the reply. Its own code is under CONVERTER-LICENSE. Its Rust dependencies include Apache-2.0 components, which retain their separate terms.

After changing a dependency, install the revised package, update its preferred source and build scripts in vendor-sources.zip, review all notices and update the audited SHA-256 values in sources.json. Run npm run notices and rebuild. Add new application source paths to sources.json. The application archive is assembled from an explicit list rather than a recursive workspace copy. Do not include private artwork.

## Changes in this distribution

2026-12-28 — Vector Studio contributors added the source download and verification scripts, licence notices and a separate file-based colour converter. The VTracer loader changes are identified in its generated code. The Potrace runtime is used without source modifications. No permission is granted to relicense third-party software outside its original terms.
