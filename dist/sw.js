const CACHE='pokebacon-map-studio-v4.79.3';
// Every recovered module remains available after an offline restart.
const RECOVERED_CORE=['./source-held-rules.js','./source-held-rules-ui.js','./source-held-rule-items.js','./source-move-effects-ui.js','./emerald-source-custom-move.js','./emerald-source-custom-move-ui.js','./emerald-source-ability.js','./source-held-form.js','./source-move-effects.js','./move-animation-reuse.js','./move-animation-selector.js','./move-impact-studio.js','./move-animation-preview.js','./move-animation-demo-route.js','./hns206-tile-animation.js','./menu-donor-catalog.js','./menu-studio-model.js','./menu-party-palette.js','./menu-screen-palette.js','./menu-studio-ui.js','./ui-text-colours.js','./ui-rom-assets.js','./bag-art.js','./bag-library.js','./battle-bars.js','./bag-art-ui.js','./bag-screen.js','./bag-screen-ui.js','./start-menu.js','./start-menu-ui.js','./trainer-card.js','./trainer-card-ui.js','./trainer-badges.js','./trainer-badge-profiles.js','./options-screen.js','./options-screen-ui.js','./battle-menu.js','./battle-menu-ui.js','./health-boxes.js','./health-box-ui.js','./battle-panel.js','./battle-panel-ui.js','./rom-screen-check.js','./rom-screen-check-ui.js','./long-notes.js','./map-pins.js','./wardrobe-native.js','./wardrobe-palette.js','./sha256.js','./ui-engine-source.js','./ui-native.js','./ui-screen-catalog.js','./ui-source-editor.js','./ui-theme.js','./ui-preview.js','./ui-gba.js','./sprite-mobile.js','./sprite-mobile.css'];
// Continuous route boundaries and explicit portal arrival directions.
// Original puddle artwork is bundled with the app and available offline.
const cacheFresh=(cache,urls)=>cache.addAll([...new Set(urls)].map(url=>new Request(url,{cache:'reload'})));
const CORE=['./app-appearance.js','./ui-game-assets.js','./ui-captures.js','./music-track-style.js','./music-track-development.js','./region-plan.js','./region-generator.js','./region-builder-ui.js','./generation-access.js','./install.html','./tutorials.html','./manual.html','./manual.js','./tutorials.js','./install.js','./install.css','./compact.css','./shell.css','./export-escalation.js','./palette-packing.js','./palette-meter.js','./regional-dex.js','./regional-dex-ui.js','./trainer-legality.js','./trainer-money.js','./tmhm-data.js','./tutor-data.js','./rom-constants.js','./native-iv-ev.js','./native-iv-ev-profiles.js','./native-summary-patch.js','./native-nature.js','./native-nature-profiles.js','./native-simple-fishing.js','./native-safari-steps.js','./native-national-mode.js','./dex-order.js','./cartographer-data.js','./cartographer-import.js','./cartographer-art.js','./cartographer-ui.js','./vendor/js-yaml/js-yaml.mjs','./vendor/js-yaml/LICENSE','./vendor/rgss-autotile/table.js','./vendor/rgss-autotile/LICENSE','./vendor/magenta/LICENSE-Protobufjs.txt','./vendor/magenta/LICENSE-Tonal.txt','./vendor/magenta/tf-backend-wasm.min.js','./vendor/magenta/tfjs-backend-wasm.wasm','./vendor/magenta/tfjs-backend-wasm-simd.wasm','./music-neural.js','./music-neural-score.js','./music-neural-worker.js','./vendor/magenta/LICENSE-TensorFlow.txt','./vendor/magenta/tf.min.js','./vendor/magenta/music_rnn.js','./vendor/magenta/NOTICE.txt','./vendor/magenta/LICENSE-Magenta.txt','./vendor/magenta/manifest.json','./vendor/magenta/LICENSE-Model.txt','./vendor/magenta/chord_pitches_improv/config.json','./vendor/magenta/chord_pitches_improv/group1-shard1of2','./vendor/magenta/chord_pitches_improv/group1-shard2of2','./vendor/magenta/chord_pitches_improv/weights_manifest.json','./music-quick-presets.js','./music-game-score.js','./music-cartridge-voices.js','./music-quick-bank.js','./music-quick-ui.js','./source-archive.js','./source-features.js','./source-gameplay-options.js','./source-evolutions.js','./source-evolutions-ui.js','./source-assets.js','./source-project.js','./source-ui.js','./native-source/build-source-project.py','./music-styles.js','./music-learning.js','./music-vocabulary.js','./music-phrase-engine.js','./music-song-motif.js','./music-range-ui.js','./quest-presets.js','./region-discovery.js','./rom-capabilities.js','./rom-npc-profile.js','./rom-items.js','./town-districts.js','./town-urban.js','./music-song.js','./music-piano-roll.js','./department-store.js','./settlement-library.js','./settlement-generator.js','./cave-generator.js','./assets/settlements/library.json','./object-cutouts.js','./town-plan.js','./town-custom.js','./assets/creator/native-town-water.png','./tile-grammar.js','./native-assemblies.js','./native-objects-ui.js','./rom-objects.js','./map-check.js','./town-generator.js','./ups.js','./assets/rom-object-recipes.json','./music-controls.js','./music-midi.js','./music-reference-ui.js','./music-names.js','./game-rules.js','./tileset-animation.js','./tileset-animation-ui.js','./tileset-runtime-code.js','./music-arrange.js','./engine-text.js','./travel-editor.js','./travel-ui.js','./hm-rules.js','./hm-rules-ui.js','./hm-native.js','./hm-profiles.js','./hm-runtime-code.js','./pcm-sample.js','./cry-editor.js','./cry-names.js','./cry-ui.js','./canvas-cache.js','./native-priority.js','./region-map.js','./region-ui.js','./world-map-workshop.js','./world-map-native-bindings.js','./world-map-geography.js','./world-map-asset-bank.js','./world-map-native-artwork.js','./world-map-settlement-relocation.js','./region-custom-tiles.js','./world-map-custom-art.js','./world-map-emerald-artwork.js','./event-presets.js','./field-persistence.js','./rom-text.js','./scene-effects.js','./team-import.js','./reference-report.js','./export-files.js','./pokedaisy-kit.js','./pokedaisy-kit-ui.js','./assets/credits/game-maker.txt','./authoring.css','./authoring-model.js','./authoring-native.js','./authoring-ui.js','./npc-workshop.js','./tile-workshop.js','./pokemon-workshop.js','./scene-compiler.js','./scene-ui.js','./choice-native.js','./item-maker.js','./music-parser.js','./music-assets.js','./music-preview.js','./music-ui.js','./music-compose.js','./music-motifs.js','./music-analysis-ui.js','./door-animation.js','./door-animation-ui.js','./music-compose-ui.js','./music-worker.js','./presentation-maker.js','./workspace.css','./map-toolbox.js','./link-model.js','./link-ui.js','./source-cells.js','./crop-model.js','./crop-ui.js','./interior-model.js','./interior-ui.js','./rom-geometry.js','./','./index.html','./style.css','./gba-theme.css','./app.js','./edit-history.js','./project-store.js','./save-worker.js','./memory-cache.js','./model.js','./smart-model.js','./smart-canvas.js','./smart-ui.js','./shared-library.js','./world-model.js','./gate-cells.js','./gate-editor.js','./world-ui.js','./rom-writer.js','./rom-world.js','./builder-model.js','./builder-ui.js','./door-ui.js','./game-data.js','./game-runtime.js','./game-edits.js','./npc.js','./quest-model.js','./quest-runtime.js','./game-ui.js','./native-sprites.js','./sprite-ui.js','./colour-picker.js','./sprite-workbench.js','./sprite-selection.js','./creature-ui.js','./decomp-project.js','./decomp-build/worker.js','./decomp-build/make.js','./creature-model.js','./expanded-form-native.js','./smol-sprites.js','./bps.js','./event-model.js','./event-ui.js','./gate-redraw.js','./field-defs.js','./field-model.js','./field-profile.js','./field-rom.js','./field-ui.js','./playtest-core.js','./playtest-ui.js','./playtest-storage.js','./playtest-jump.js','./vendor/mgba/mgba.js','./vendor/mgba/mgba.wasm','./vendor/mgba/LICENSE.txt','./vendor/mgba/NOTICE.txt','./script-engine.js','./script-data.js','./assets/smart-catalog.json','./zip.js','./rom.js','./rom-import.js','./manifest.webmanifest','./assets/catalog.json','./assets/icon-192.png','./assets/icon-512.png','./assets/credits/ekat-public-tiles.txt','./assets/credits/tiny-interiors.txt','./assets/credits/kanto-paths.txt','./assets/credits/creator-assets.txt'];
CORE.push('./manual-img/yellow-catch-09-native-battle.png','./manual-img/yellow-catch-10-native-lab.png');
CORE.push('./manual-img/yellow-catch-01-grass.png','./manual-img/yellow-catch-02-trigger.png','./manual-img/yellow-catch-03-enter.png','./manual-img/yellow-catch-04-lead.png','./manual-img/yellow-catch-05-back-role.png','./manual-img/yellow-catch-06-import.png','./manual-img/yellow-catch-07-frames.png','./manual-img/yellow-catch-08-review.png');
CORE.push('./manual-img/yellow-02-cry-original.png');
CORE.push('./manual-img/yellow-01-cry-tools.png','./manual-img/yellow-01-new-project.png','./manual-img/yellow-02-source-workspace.png','./manual-img/yellow-03-cry-import.png','./manual-img/yellow-03-import-source.png','./manual-img/yellow-04-cry-confirm.png','./manual-img/yellow-04-intro-before.png','./manual-img/yellow-05-intro-pikachu.png','./manual-img/yellow-06-cry-review.png','./manual-img/yellow-06-review.png','./manual-img/yellow-07-cry-reopened.png','./manual-img/yellow-07-reopened.png');
CORE.push('./pokemon-reference.js','./pokemon-reference-data.js','./update-check.js','./version-ui.js','./npc-picker.js','./npc-graphics-native.js','./native-studio.js','./native-studio-code.js','./native-timeline.js');
CORE.push('./viewport-menu.js');
CORE.push('./native-encounter-weights.js');
CORE.push('./export-doctor.js','./export-doctor-ui.js');
CORE.push(...RECOVERED_CORE,'./native-dialogue-composer.js');
CORE.push('./sprite-library.js','./starter-npc-art.js');
CORE.push('./native-story-state.js');
CORE.push('./assets/objects/emerald-route120-puddle.png','./assets/objects/emerald-puddle-terrain.png','./assets/objects/emerald-puddle-preview.png');
CORE.push('./gate-placement.js','./map-environment.js','./asset-browser.js','./asset-extras.js','./assets/objects/studio-puddle-blue.png','./assets/objects/studio-puddle-mud.png','./assets/objects/studio-puddle-small.png');
CORE.push('./map-seams.js','./seam-native.js','./portal-facing.js');
CORE.push('./source-intro-pokemon.js','./source-storage.js','./ui-source-layouts.js','./platform-adapters.js','./platform-runtime.js','./gba-source-project.js');
CORE.push('./verified-frlg.js','./movement-defaults.js','./movement-ui.js','./native-layers.js','./toolbar-ui.js','./footprint-ui.js','./event-overlay.js','./story-model.js','./story-ui.js','./editor-controls.css','./story.css');
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cacheFresh(cache,CORE);const response=await fetch('./assets/catalog.json',{cache:'reload'}),catalog=await response.json();await cacheFresh(cache,catalog.map(a=>'./'+a.src));const smart=await (await fetch('./assets/smart-catalog.json',{cache:'reload'})).json();await cacheFresh(cache,[...new Set([...smart.assets.map(a=>'./'+a.src),...(smart.interiors||[]).map(t=>t.preview?'./'+t.preview:null).filter(Boolean)])]);const organized=await(await fetch('./assets/organized-catalog.json',{cache:'reload'})).json();await cacheFresh(cache,organized.assets.map(a=>'./'+a.src));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith('pokebacon-')||key.includes('map-studio-'))&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin||event.request.url.endsWith('.apk'))return;event.respondWith((async()=>{const cached=await caches.match(event.request);if(cached)return cached;try{const response=await fetch(event.request);return response;}catch(error){if(event.request.mode==='navigate')return await caches.match('./index.html');throw error;}})());});

CORE.push('./rom-terrain.js','./assets/kanto-path-profiles.json');

CORE.push('./asset-organizer.js','./asset-pieces.js');

CORE.push('./assets/organized-catalog.json');
CORE.push('./music-aftermath-treatment.js','./music-musigan-score.js','./music-musigan-worker.js','./vendor/musigan/meta.json','./vendor/musigan/tokens.json','./vendor/musigan/weights.bin');

CORE.push('./map-border.js');

// Offline type for the shell design tokens.
CORE.push('./vendor/inter/inter-latin-wght-normal.woff2','./vendor/inter/LICENSE.txt');
CORE.push('./home.js');

CORE.push('./format-upgrade.js','./storage-upgrade.js');

CORE.push('./release-audit.js','./engine-install.js','./engine-install-ui.js','./assets/engines/manifest.json');

CORE.push('./engine-profiles.js');

CORE.push('./assets/engines/expanded-firered.bps','./assets/engines/notices/README.txt','./assets/engines/notices/CFRU-README.md','./assets/engines/notices/DPE-README.md','./assets/engines/notices/CFRU-Credits.txt','./assets/engines/notices/DPE-LICENSE.txt','./assets/engines/notices/GPL-3.txt');

CORE.push('./music-pack-parts.js');

// Reconciled production modules must be available on the first offline launch.
CORE.push('./ability-maker.js','./ability-native.js','./ability-runtime-data.js','./ability-runtime-profile.js','./ability-studio-model.js','./background-repair-upgrade.js','./building-floors.js','./compressed-text.js','./edit-set.js','./edit-set-ui.js','./rse-game-data.js','./effect-recipes.js','./expanded-field-graphics.js','./foreground-split-ui.js','./foreground-split.js','./gba-lz.js','./item-effects-ui.js','./item-expansion-data.js','./item-expansion.js','./item-runtime-data.js','./landscape-field.js','./map-reconstruction.js','./movement-visuals.js','./native-artwork-pack.js','./native-cell.js','./native-event-suppression.js','./native-exit-review.js','./native-export-check.js','./native-layer-encoding.js','./native-layout-table.js','./native-palette-pair.js','./native-story-ui.js','./native-story.js','./object-recovery.js','./pixel-mask-editor.js','./project-authority-ui.js','./project-authority.js','./reconstruction-ground.js','./reconstruction-scripts.js','./reconstruction-stamps.js','./reconstruction-ui.js','./region-atmosphere.js','./region-capacity.js','./region-caverns.js','./region-climate.js','./region-events.js','./region-help.js','./region-landforms.js','./region-landmarks.js','./region-population.js','./region-progression.js','./region-ridges.js','./region-roster.js','./region-start.js','./region-transitions.js','./region-water.js','./render-intent.js','./rom-archive.js','./rom-event-match.js','./rom-free-space.js','./rom-project.js','./rom-refresh.js','./save-profiles.js','./scene-map-model.js','./scene-map-ui.js','./script-tile-bindings.js','./shattered-adapter-data.js','./shattered-adapter.js','./shattered-gates-data.js','./shattered-south-gate-data.js','./shattered-systems-ui.js','./sprite-png.js','./story-flow-ui.js','./story-flow.js','./story-readable.js','./sw.js','./tileset-storage.js','./warp-removal.js');

CORE.push('./event-recipes.js','./event-json.js');
CORE.push('./species-pack.js','./species-pack-ui.js','./emerald-native-species-profile.candidate.js','./reviewed-native-build.js','./decomp-build/reviewed-native-tools.js','./decomp-build/checkpoint-cache.js','./decomp-build/generated-shell.js','./decomp-build/expansion-generators.js','./decomp-build/learnset-generators.js');

CORE.push('./scene-outline.js');

CORE.push('./learnset-tools.js');

CORE.push('./item-markers.js');

CORE.push('./water-atlas.js');
CORE.push('./owned-free-space.js');
// Transition controls and diagnostics must be available on first offline use.
CORE.push('./door-transition-ui.js','./door-audit.js','./quick-player.js');
CORE.push('./rom-render-snapshot.js');
// Shell revision: desktop chip overlap fix.

CORE.push('./firered-source-options.js');

CORE.push('./npc-mixer.js');

// Reconciled HMA project formats must be available on first offline use.
CORE.push('./hma-engine-count.js','./hma-engine-manifest.js','./hma-hex-navigation.js','./hma-hex-ui.js','./hma-linked-expansion.js','./hma-linked-ui.js','./hma-pointer-navigation.js','./hma-table-workspace.js','./hma-thumb-workspace.js','./hma-raw-automation.js','./native-hex-workspace.js','./ips.js');

CORE.push('./source-wild-encounters.js','./source-wild-encounters-ui.js','./source-wild-weights.js','./encounter-avatars.js','./encounter-ui.css','./source-tool-navigation.js','./source-tools.css');

CORE.push('./source-bg-events.js','./source-bg-event-ui.js');

CORE.push('./source-cries.js','./source-cries-ui.js');
