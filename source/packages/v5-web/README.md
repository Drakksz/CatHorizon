# CatHorizon V5 web variant

These versioned assets reconstruct the V5 web interface from its stored deployment files. JavaScript is formatted and display names are rebranded; imports, backend routes, storage identifiers and service URLs are preserved. These files are generated JavaScript, not recovered original TSX. `provenance.json` records source and output hashes for every asset. The executable and native runtime are not included.

The CLI builder selects this variant with `--web-assets=v5`. It validates the complete manifest before embedding the files. Building from this source distribution requires no access to `recovered/engine-sources`. The ordinary frontend sources remain under `packages/app`.

The public source's MIT license and existing third-party notices remain unchanged. Recovered-only code provenance does not imply a recovered license grant for every original component.
