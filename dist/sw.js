const CACHE='pokebacon-map-studio-v4.92.0';
// Every recovered module remains available after an offline restart.
const RECOVERED_CORE=["./native-object-event-summary.js","./native-object-sprite-preview.js","./progression-access.js","./source-progression-access.js","./progression-access-ui.js","./source-held-rules.js","./source-held-rules-ui.js","./source-held-rule-items.js","./source-move-effects-ui.js","./emerald-source-custom-move.js","./emerald-source-custom-move-ui.js","./emerald-source-ability.js","./source-held-form.js","./source-move-effects.js","./move-animation-reuse.js","./move-animation-selector.js","./move-impact-studio.js","./move-animation-preview.js","./move-animation-demo-route.js","./hns206-tile-animation.js","./menu-donor-catalog.js","./menu-studio-model.js","./menu-party-palette.js","./menu-screen-palette.js","./menu-studio-ui.js","./ui-text-colours.js","./ui-rom-assets.js","./bag-art.js","./bag-library.js","./battle-bars.js","./bag-art-ui.js","./bag-screen.js","./bag-screen-ui.js","./start-menu.js","./start-menu-ui.js","./trainer-card.js","./trainer-card-ui.js","./trainer-badges.js","./trainer-badge-profiles.js","./options-screen.js","./options-screen-ui.js","./battle-menu.js","./battle-menu-ui.js","./health-boxes.js","./health-box-ui.js","./battle-panel.js","./battle-panel-ui.js","./rom-screen-check.js","./rom-screen-check-ui.js","./long-notes.js","./map-pins.js","./wardrobe-native.js","./wardrobe-palette.js","./sha256.js","./ui-engine-source.js","./ui-native.js","./ui-screen-catalog.js","./ui-source-editor.js","./ui-theme.js","./ui-preview.js","./ui-gba.js","./sprite-mobile.js","./sprite-mobile.css","./source-canvas-map.js"];
// Continuous route boundaries and explicit portal arrival directions.
// Original puddle artwork is bundled with the app and available offline.
const cacheFresh=(cache,urls)=>cache.addAll([...new Set(urls)].map(url=>new Request(url,{cache:'reload'})));
const CORE=['./bag-capacity.js','./bag-capacity-ui.js','./bag-capacity-native-profile.js','./bag-capacity-converter.js','./app-appearance.js','./ui-game-assets.js','./ui-captures.js','./music-track-style.js','./music-track-development.js','./region-plan.js','./region-generator.js','./region-builder-ui.js','./generation-access.js','./install.html','./tutorials.html','./manual.html','./manual.js','./tutorials.js','./install.js','./install.css','./compact.css','./shell.css','./export-escalation.js','./palette-packing.js','./palette-meter.js','./regional-dex.js','./regional-dex-ui.js','./trainer-legality.js','./trainer-money.js','./tmhm-data.js','./tutor-data.js','./rom-constants.js','./native-iv-ev.js','./native-iv-ev-profiles.js','./native-summary-patch.js','./native-nature.js','./native-nature-profiles.js','./native-simple-fishing.js','./native-safari-steps.js','./native-national-mode.js','./dex-order.js','./cartographer-data.js','./cartographer-import.js','./cartographer-art.js','./cartographer-ui.js','./vendor/js-yaml/js-yaml.mjs','./vendor/js-yaml/LICENSE','./vendor/rgss-autotile/table.js','./vendor/rgss-autotile/LICENSE','./vendor/magenta/LICENSE-Protobufjs.txt','./vendor/magenta/LICENSE-Tonal.txt','./vendor/magenta/tf-backend-wasm.min.js','./vendor/magenta/tfjs-backend-wasm.wasm','./vendor/magenta/tfjs-backend-wasm-simd.wasm','./music-neural.js','./music-neural-score.js','./music-neural-worker.js','./vendor/magenta/LICENSE-TensorFlow.txt','./vendor/magenta/tf.min.js','./vendor/magenta/music_rnn.js','./vendor/magenta/NOTICE.txt','./vendor/magenta/LICENSE-Magenta.txt','./vendor/magenta/manifest.json','./vendor/magenta/LICENSE-Model.txt','./vendor/magenta/chord_pitches_improv/config.json','./vendor/magenta/chord_pitches_improv/group1-shard1of2','./vendor/magenta/chord_pitches_improv/group1-shard2of2','./vendor/magenta/chord_pitches_improv/weights_manifest.json','./music-quick-presets.js','./music-game-score.js','./music-cartridge-voices.js','./music-quick-bank.js','./music-quick-ui.js','./source-archive.js','./source-features.js','./source-regional-dex.js','./source-gameplay-options.js','./source-evolutions.js','./source-evolutions-ui.js','./source-assets.js','./source-project.js','./source-ui.js','./native-source/build-source-project.py','./music-styles.js','./music-learning.js','./music-vocabulary.js','./music-phrase-engine.js','./music-song-motif.js','./music-range-ui.js','./quest-presets.js','./region-discovery.js','./rom-capabilities.js','./rom-npc-profile.js','./rom-items.js','./town-districts.js','./town-urban.js','./music-song.js','./music-piano-roll.js','./department-store.js','./settlement-library.js','./settlement-generator.js','./cave-generator.js','./assets/settlements/library.json','./object-cutouts.js','./town-plan.js','./town-custom.js','./assets/creator/native-town-water.png','./tile-grammar.js','./native-assemblies.js','./native-objects-ui.js','./rom-objects.js','./map-check.js','./town-generator.js','./native-templates.js','./source-map-import.js','./ups.js','./assets/rom-object-recipes.json','./music-controls.js','./music-midi.js','./music-reference-ui.js','./music-names.js','./game-rules.js','./tileset-animation.js','./tileset-animation-ui.js','./tileset-runtime-code.js','./music-arrange.js','./engine-text.js','./travel-editor.js','./travel-ui.js','./hm-rules.js','./hm-rules-ui.js','./hm-native.js','./hm-profiles.js','./hm-runtime-code.js','./pcm-sample.js','./cry-workshop-dsp.js','./cry-workshop-ui.js','./cry-editor.js','./cry-names.js','./cry-ui.js','./canvas-cache.js','./native-priority.js','./region-map.js','./region-ui.js','./world-map-workshop.js','./world-map-native-bindings.js','./world-map-geography.js','./world-map-asset-bank.js','./world-map-native-artwork.js','./world-map-settlement-relocation.js','./region-custom-tiles.js','./world-map-custom-art.js','./world-map-emerald-artwork.js','./event-presets.js','./field-persistence.js','./rom-text.js','./scene-effects.js','./team-import.js','./reference-report.js','./export-files.js','./pokedaisy-kit.js','./pokedaisy-kit-ui.js','./assets/credits/game-maker.txt','./authoring.css','./authoring-model.js','./authoring-native.js','./authoring-ui.js','./npc-workshop.js','./tile-workshop.js','./pokemon-workshop.js','./scene-compiler.js','./scene-ui.js','./choice-native.js','./item-maker.js','./music-parser.js','./music-assets.js','./music-preview.js','./music-ui.js','./music-compose.js','./music-motifs.js','./music-analysis-ui.js','./door-animation.js','./door-animation-ui.js','./music-compose-ui.js','./music-worker.js','./presentation-maker.js','./workspace.css','./map-toolbox.js','./link-model.js','./link-ui.js','./source-cells.js','./crop-model.js','./crop-ui.js','./interior-model.js','./interior-ui.js','./rom-geometry.js','./','./index.html','./style.css','./gba-theme.css','./app.js','./edit-history.js','./project-store.js','./save-worker.js','./memory-cache.js','./model.js','./smart-model.js','./smart-canvas.js','./smart-ui.js','./shared-library.js','./world-model.js','./gate-cells.js','./gate-editor.js','./world-ui.js','./rom-writer.js','./rom-world.js','./builder-model.js','./builder-ui.js','./door-ui.js','./game-data.js','./game-runtime.js','./game-edits.js','./npc.js','./quest-model.js','./quest-runtime.js','./game-ui.js','./native-sprites.js','./sprite-ui.js','./colour-picker.js','./sprite-workbench.js','./community-mugshot-catalog.js','./community-mugshot-model.js','./community-mugshot-ui.js','./sprite-selection.js','./creature-ui.js','./decomp-project.js','./decomp-build/worker.js','./decomp-build/make.js','./creature-model.js','./expanded-form-native.js','./smol-sprites.js','./bps.js','./event-model.js','./event-ui.js','./gate-redraw.js','./field-defs.js','./field-model.js','./field-profile.js','./field-rom.js','./field-ui.js','./playtest-core.js','./playtest-ui.js','./playtest-storage.js','./playtest-jump.js','./vendor/mgba/mgba.js','./vendor/mgba/mgba.wasm','./vendor/mgba/LICENSE.txt','./vendor/mgba/NOTICE.txt','./script-engine.js','./script-data.js','./assets/smart-catalog.json','./zip.js','./rom.js','./rom-import.js','./manifest.webmanifest','./assets/catalog.json','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-512-maskable.png','./assets/icon-32.png','./assets/icon-180.png','./assets/credits/ekat-public-tiles.txt','./assets/credits/tiny-interiors.txt','./assets/credits/kanto-paths.txt','./assets/credits/creator-assets.txt'];
CORE.push('./title-workshop-guide.html','./title-workshop.js','./title-workshop-model.js','./compiled-title.js','./compiled-title-c27.js','./rom-save-compatibility.js');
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
CORE.push('./source-neighbour-house.js','./source-neighbour-house-ui.js','./source-player-appearance.js','./source-external-build.js','./source-yellow-lab.js','./source-yellow-lab-ui.js','./source-catch-tutorial.js','./source-catch-tutorial-ui.js','./source-map-movement-parser.js','./source-map-movements.js','./source-map-movement-ui.js','./source-map-dialogue.js','./source-dialogue-mugshot-native.js','./source-authored-dialogue-npc.js','./source-map-dialogue-ui.js','./source-intro-pokemon.js','./source-native-title.js','./source-native-intro.js','./source-native-intro-prefix.js','./source-storage.js','./ui-source-layouts.js','./platform-adapters.js','./platform-runtime.js','./gba-source-project.js');
CORE.push('./verified-frlg.js','./movement-defaults.js','./movement-ui.js','./native-layers.js','./toolbar-ui.js','./footprint-ui.js','./event-overlay.js','./story-model.js','./story-ui.js','./editor-controls.css','./story.css');
CORE.push('./source-yellow-parcel.js','./source-yellow-parcel-ui.js','./manual-img/yellow-elm-01-select-tool.png','./manual-img/yellow-elm-02-scene-plan.png','./manual-img/yellow-elm-03-dialogue-editor.png','./manual-img/yellow-elm-04-registration.png','./manual-img/yellow-elm-05-farewell.png','./manual-img/yellow-elm-06-queued.png','./manual-img/yellow-elm-07-review.png');
CORE.push('./manual-img/yellow-neighbour-02-template.png','./manual-img/yellow-neighbour-06-queued.png','./manual-img/yellow-neighbour-07-review.png','./manual-img/yellow-neighbour-01-tool.png','./manual-img/yellow-neighbour-05-red-greeting.png','./manual-img/yellow-neighbour-03-map-preview.png','./manual-img/yellow-neighbour-04-green-greeting.png');
CORE.push('./manual-img/yellow-r150-ui-red.png','./manual-img/yellow-r150-ui-dialogue.png','./manual-img/yellow-r150-ui-timing.png','./manual-img/yellow-r150-ui-lab-dialogue.png','./manual-img/yellow-r150-ui-review.png','./manual-img/yellow-r150-native-warning.png','./manual-img/yellow-r150-native-rustle.png','./manual-img/yellow-r150-native-reveal.png','./manual-img/yellow-r150-native-shield.png','./manual-img/yellow-r150-native-sleep.png','./manual-img/yellow-r150-native-caught.png','./manual-img/yellow-r150-native-cutscene.gif','./manual-img/yellow-r150-native-lab.png','./manual-img/yellow-r150-native-interception.gif','./manual-img/yellow-r150-native-rival-clear.png','./manual-img/yellow-r150-layer-controls.png','./manual-img/yellow-r150-layer-copy.png','./manual-img/yellow-r150-layer-queue.png','./manual-img/yellow-r150-warp-rule.png','./manual-img/yellow-r150-warp-queue.png');
CORE.push('./manual-img/yellow-doorway-06-doorway-review-before.png','./manual-img/yellow-doorway-07-doorway-rule.png','./manual-img/yellow-doorway-08-doorways-queued.png','./manual-img/yellow-doorway-09-doorway-review-after.png');
CORE.push('./manual-img/yellow-r150-native-lab-exit.png');
CORE.push('./manual-img/yellow-r153-native-rare-pikachu.png','./manual-img/yellow-r153-native-rival-loss-exit.png');
CORE.push('./manual-img/yellow-r153-native-red-visits-green.gif','./manual-img/yellow-r153-native-green-visits-red.gif');
CORE.push('./manual-img/yellow-r153-native-elm.gif','./manual-img/yellow-r153-native-elm-call.png','./manual-img/yellow-r153-native-oak-parcel.png','./manual-img/yellow-r153-native-oak-cold.png');
CORE.push('./manual-img/yellow-r153-native-cinnabar-research.png','./manual-img/yellow-r153-native-cinnabar-return.png');
CORE.push('./manual-img/palette-repair-01-warning.png','./manual-img/palette-repair-02-swatches.png','./manual-img/palette-repair-03-merged.png','./manual-img/layer-editing-details.png','./manual-img/layer-editing-walls.png');
CORE.push('./manual-img/yellow-pasture-01-original.png','./manual-img/yellow-pasture-02-pasture-art.png','./manual-img/yellow-pasture-02-visual-fence-brush.png','./manual-img/yellow-pasture-03-lab-exit.png','./manual-img/yellow-pasture-04-pair-doors.png','./manual-img/yellow-pasture-05-add-mon.png','./manual-img/yellow-pasture-06-neighbour-stroll.png','./manual-img/yellow-pasture-08-build-review.png','./manual-img/yellow-pasture-native-dex-seen.png','./manual-img/yellow-pasture-native-green-stroll-later.png','./manual-img/yellow-pasture-native-lab-return.png','./manual-img/yellow-pasture-native-pasture-entry.png','./manual-img/yellow-pasture-native-red-stroll-later.png','./source-map-additions-ui.js','./source-map-additions.js','./source-berry-patch.js','./source-native-map-plan.js','./source-berry-garden-expansion.js');
CORE.push('./manual-img/yellow-region-dex-01-find.png','./manual-img/yellow-region-dex-02-enabled.png','./manual-img/yellow-region-dex-03-scope.png','./manual-img/yellow-region-dex-04-review.png','./manual-img/yellow-region-dex-05-export.png');
CORE.push('./manual-img/yellow-region-dex-native-kanto.png','./manual-img/yellow-region-dex-native-alpha.png');
CORE.push('./manual-img/yellow-regional-summary-01-imported.png','./manual-img/yellow-regional-summary-02-queued.png','./manual-img/yellow-regional-summary-03-review.png');
CORE.push('./manual-img/yellow-regional-summary-native-pikachu.png','./manual-img/yellow-regional-summary-native-dex.png');
CORE.push('./manual-img/title-practice-01-import.png','./manual-img/title-practice-02-queued.png');
CORE.push('./manual-img/opening-practice-01-import.png','./manual-img/opening-practice-02-queued.png');
CORE.push('./manual-img/title-cry-practice-01-import.png','./manual-img/title-cry-practice-02-queued.png');
CORE.push('./source-paired-battle.js','./source-paired-battle-ui.js','./manual-img/pair-practice-01-setup.png','./manual-img/pair-practice-02-art.png','./manual-img/pair-practice-03-dialogue.png','./manual-img/pair-practice-04-review.png');
CORE.push('./manual-img/source-music-practice-01-library.png','./manual-img/source-music-practice-02-bind.png','./manual-img/source-music-practice-03-review.png');
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cacheFresh(cache,CORE);const response=await fetch('./assets/catalog.json',{cache:'reload'}),catalog=await response.json();await cacheFresh(cache,catalog.map(a=>'./'+a.src));const smart=await (await fetch('./assets/smart-catalog.json',{cache:'reload'})).json();await cacheFresh(cache,[...new Set([...smart.assets.map(a=>'./'+a.src),...(smart.interiors||[]).map(t=>t.preview?'./'+t.preview:null).filter(Boolean)])]);const organized=await(await fetch('./assets/organized-catalog.json',{cache:'reload'})).json();await cacheFresh(cache,organized.assets.map(a=>'./'+a.src));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith('pokebacon-')||key.includes('map-studio-'))&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin||event.request.url.endsWith('.apk'))return;event.respondWith((async()=>{const cached=await caches.match(event.request);if(cached)return cached;try{const response=await fetch(event.request);return response;}catch(error){if(event.request.mode==='navigate')return await caches.match('./index.html');throw error;}})());});

CORE.push('./rom-terrain.js','./assets/kanto-path-profiles.json');

CORE.push('./asset-organizer.js','./asset-pieces.js','./asset-transform.js','./asset-transform-ui.js');

CORE.push('./assets/organized-catalog.json');
CORE.push('./music-aftermath-treatment.js','./music-musigan-score.js','./music-musigan-worker.js','./vendor/musigan/meta.json','./vendor/musigan/tokens.json','./vendor/musigan/weights.bin');

CORE.push('./map-border.js');

// Offline type for the shell design tokens.
CORE.push('./vendor/inter/inter-latin-wght-normal.woff2','./vendor/inter/LICENSE.txt');
CORE.push('./home.js');
CORE.push('./project-context.js','./project-backup.js');
CORE.push('./manual-img/projects-context-portable-4.91.0.png');
CORE.push('./manual-img/projects-context-rom-source-4.91.0.png');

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
CORE.push('./manual-img/yellow-catch-09-native-battle.png','./manual-img/yellow-catch-10-native-lab.png');
CORE.push('./manual-img/yellow-catch-01-grass.png','./manual-img/yellow-catch-02-trigger.png','./manual-img/yellow-catch-03-enter.png','./manual-img/yellow-catch-04-lead.png','./manual-img/yellow-catch-05-back-role.png','./manual-img/yellow-catch-06-import.png','./manual-img/yellow-catch-07-frames.png','./manual-img/yellow-catch-08-review.png');
CORE.push('./manual-img/yellow-02-cry-original.png');
CORE.push('./manual-img/yellow-01-cry-tools.png','./manual-img/yellow-01-new-project.png','./manual-img/yellow-02-source-workspace.png','./manual-img/yellow-03-cry-import.png','./manual-img/yellow-03-import-source.png','./manual-img/yellow-04-cry-confirm.png','./manual-img/yellow-04-intro-before.png','./manual-img/yellow-05-intro-pikachu.png','./manual-img/yellow-06-cry-review.png','./manual-img/yellow-06-review.png','./manual-img/yellow-07-cry-reopened.png','./manual-img/yellow-07-reopened.png');


CORE.push('./manual-img/yellow-grass-visual-01-paint-tools.png','./manual-img/yellow-grass-visual-02-sample-left-edge.png','./manual-img/yellow-grass-visual-03-paint-left-edge.png','./manual-img/yellow-grass-visual-04-paint-right-edge.png','./manual-img/yellow-grass-visual-05-sample-grass.png','./manual-img/yellow-grass-visual-06-finished-grass-path.png','./manual-img/yellow-grass-visual-07-review-grass-export.png');

CORE.push('./manual-img/yellow-grass-visual-08-encounter-rule.png','./manual-img/yellow-grass-visual-09-rule-overlay.png');

CORE.push('./manual-img/yellow-scene-09-cutscene-sequence.png','./manual-img/yellow-scene-10-character-group.png','./manual-img/yellow-scene-10b-file-import.png','./manual-img/yellow-scene-11-import-exact-sheet.png','./manual-img/yellow-scene-12-oak-back-frames.png','./manual-img/yellow-scene-13-cutscene-timing.png','./manual-img/yellow-scene-14-stand-back-dialogue.png','./manual-img/yellow-scene-15-left-preview.png','./manual-img/yellow-scene-16-right-preview.png','./manual-img/yellow-scene-17-catch-frame-order.png','./manual-img/yellow-scene-18-catch-queued.png','./manual-img/yellow-scene-21-final-review.png','./manual-img/yellow-scene-dialogue.png','./manual-img/yellow-scene-native-caught.png','./manual-img/yellow-scene-native-exclamation.png','./manual-img/yellow-scene-native-pikachu.png','./manual-img/yellow-scene-native-shield.png','./manual-img/yellow-scene-native-sleep.png','./manual-img/yellow-scene-native-warning.png');

CORE.push('./manual-img/yellow-scene-19-lab-sequence.png','./manual-img/yellow-scene-20-lab-queued.png','./manual-img/yellow-scene-25-pallet-encounter-map.png','./manual-img/yellow-scene-26-rare-pikachu-setup.png','./manual-img/yellow-scene-27-rare-pikachu-queued.png','./manual-img/yellow-scene-28-rare-pikachu-review.png');

CORE.push('./manual-img/yellow-scene-native-cutscene.gif','./manual-img/yellow-scene-native-eevee-interception.gif','./manual-img/yellow-scene-native-pikachu-gift.gif','./manual-img/yellow-scene-native-lab-ready.png','./manual-img/yellow-scene-native-cold-lab.png','./manual-img/yellow-scene-native-eevee-first-battle.png','./manual-img/yellow-scene-native-save-complete.png','./manual-img/yellow-scene-native-intro.png');

CORE.push('./manual-img/opening-8bpp-practice-queued.png','./manual-img/title-8bpp-practice-queued.png','./manual-img/side-warp-practice-select.png','./manual-img/side-warp-practice-queued.png','./manual-img/side-warp-practice-review.png');

CORE.push('./manual-img/source-native-ground-mat-practice-01-mat.png','./manual-img/source-native-ground-mat-practice-02-ground.png');

CORE.push('./manual-img/dialogue-layout-practice-01-warning.png','./manual-img/dialogue-layout-practice-02-fitted.png');

CORE.push('./dialogue-mugshot.js');

CORE.push('./manual-img/dialogue-mugshot-practice-01-preview.png','./manual-img/dialogue-mugshot-practice-02-play.png','./manual-img/source-native-mugshot-practice.png','./manual-img/community-mugshot-practice-source.png','./manual-img/source-authored-npc-practice.png');

CORE.push('./manual-img/palette-status-practice-pending.png');

CORE.push('./manual-img/title-controls-practice-queued.png');

CORE.push('./manual-img/distinct-cues-practice-queued.png');

CORE.push('./manual-img/berry-garden-practice-queued.png');

CORE.push('./movement-overlay.js');

CORE.push('./manual-img/movement-overlay-practice-colours.png');

CORE.push('./palette-optimiser.js');

CORE.push('./manual-img/palette-bank-practice-lossless.png','./manual-img/palette-bank-practice-near.png');

CORE.push('./native-blackout-money.js');

CORE.push('./blackout-control.js');
CORE.push('./economy-rules.js');

CORE.push('./manual-img/blackout-money-practice-4.84.0.png');
CORE.push('./manual-img/blackout-money-game-rules-4.91.0.png');

CORE.push('./manual-img/blackout-money-practice-source-4.84.0.png');
CORE.push('./hidden-item-codec.js');

CORE.push('./manual-img/hidden-packed-practice-4.84.0.png');

CORE.push('./source-native-item-events.js','./source-native-item-events-ui.js','./rom-native-item-events.js');
CORE.push('./manual-img/native-item-visible-practice-4.85.0.png','./manual-img/native-item-hidden-practice-4.85.0.png','./manual-img/native-item-installed-practice-4.85.0.png');

CORE.push('./manual-img/startup-update-practice-mobile.png');

CORE.push('./source-trainer-teams.js','./source-trainer-teams-ui.js','./source-trainer-placement.js','./source-trainer-placement-ui.js','./source-trainer-placement-draft.js');
CORE.push('./pokemon-move-metadata.js','./pokemon-move-picker.css');
CORE.push('./item-picker-order.js');
CORE.push('./source-trainer-policy.js','./source-trainer-policy-ui.js','./source-trainer-class.js','./source-trainer-learn-methods.js','./source-trainer-party-ui.js','./pokemon-stat-panel.js','./pokemon-stat-panel.css','./manual-img/trainer-stats-practice-4.90.0-dev.png','./manual-img/trainer-stats-practice-fields-4.90.0-dev.png');
CORE.push('./manual-img/trainer-move-methods-4.85.0-draft.png');

CORE.push('./manual-img/source-trainer-placement-map-4.85.0-trainer-draft.png','./manual-img/source-trainer-placement-team-4.85.0-trainer-draft.png','./manual-img/source-trainer-placement-queued-4.85.0-trainer-draft.png');

CORE.push('./rom-native-trainer-profile.js','./rom-native-trainer-placement.js','./rom-native-trainer-ui.js');

CORE.push('./manual-img/strength-native-controls-4.85.0.png');

CORE.push('./manual-img/trainer-battle-artwork-front-4.85.0.png','./manual-img/trainer-battle-artwork-back-4.85.0.png','./source-trainer-artwork.js','./source-trainer-artwork-ui.js','./manual-img/native-rematch-config-4.85.0.png','./manual-img/native-rematch-reattached-4.85.0.png','./source-rematch-catalog.js','./source-rematch-runtime.js','./source-native-rematches.js','./source-native-rematch-ui.js');

CORE.push('./asset-set.js','./asset-template-native.js','./asset-set-guide.html','./manual-img/asset-workshop-copy-4.86.0-draft.png','./manual-img/asset-workshop-map-copy-4.86.0-draft.png','./manual-img/raw-artwork-library-4.87.0-draft.png');

CORE.push('./pokemart-stock-guide.html','./manual-img/source-pokemart-stock-4.86.0-draft.png','./source-marts.js','./source-marts-ui.js','./startup-boot.js','./startup-intro.js','./startup-intro.css','./startup-intro-guide.html','./manual-img/startup-intro-preview-classic.png','./manual-img/startup-intro-preview-great.png','./manual-img/startup-intro-preview-ultra.png','./trainer-class-presets.js','./manual-img/trainer-preset-practice-4.86.0.png','./manual-img/custom-animation-practice-setup-4.86.0.png','./manual-img/custom-animation-practice-import-4.86.0.png');

CORE.push('./source-trainer-preview.js');

CORE.push('./assets/startup-groudon.pcm','./manual-img/startup-theme-master-4.90.0-draft.png','./manual-img/startup-theme-premier-4.90.0-draft.png','./manual-img/startup-theme-luxury-4.90.0-draft.png','./manual-img/startup-theme-dusk-ball-4.90.0-draft.png','./manual-img/startup-theme-groudon-4.90.0-draft.png');

CORE.push('./manual-img/startup-theme-quick-4.90.0-draft.png','./manual-img/startup-theme-moon-4.90.0-draft.png','./manual-img/startup-theme-beast-4.90.0-draft.png','./manual-img/startup-theme-heavy-4.90.0-draft.png');

CORE.push('./manual-img/startup-theme-repeat-4.90.0-draft.png','./manual-img/startup-theme-groudon-opening-4.90.0-draft.png');
CORE.push('./assets/startup-snorlax-yawn.pcm','./manual-img/startup-theme-snorlax-closed-4.91.0-draft.png','./manual-img/startup-theme-snorlax-yawn-4.91.0-draft.png','./manual-img/startup-theme-snorlax-reveal-4.91.0-draft.png','./manual-img/startup-theme-snorlax-yawn-4.91.0-draft.gif');
CORE.push('./portable-pickup.js','./portable-pickup-ui.js','./portable-pickup-source.js','./manual-img/offline-pickup-sequence-4.90.0-draft.png');

CORE.push("./manual-img/progression-access-practice-01-current-map-4.91.0-draft.png","./manual-img/progression-access-practice-02-condition-4.91.0-draft.png","./manual-img/progression-access-practice-04-gate-4.91.0-draft.png","./manual-img/progression-access-practice-05-blocked-4.91.0-draft.png","./manual-img/progression-access-practice-06-allowed-4.91.0-draft.png","./manual-img/progression-access-practice-07-review-4.91.0-draft.png");

CORE.push("./manual-img/yellow-progression-01-current-map-4.91.0-draft.png","./manual-img/yellow-progression-02-condition-4.91.0-draft.png","./manual-img/yellow-progression-03-group-4.91.0-draft.png","./manual-img/yellow-progression-05-blocked-4.91.0-draft.png","./manual-img/yellow-progression-06-allowed-4.91.0-draft.png","./manual-img/yellow-progression-07-pallet-blocked-4.91.0-draft.png","./manual-img/yellow-progression-08-pallet-allowed-4.91.0-draft.png");

CORE.push('./source-native-room-transfer.js','./source-native-room-transfer-ui.js','./source-map-states.js','./source-map-states-ui.js','./map-states-guide.html','./source-canvas-map.js','./manual-img/yellow-grass-canvas-4.91-01.png','./manual-img/yellow-grass-canvas-4.91-02.png','./manual-img/yellow-grass-canvas-4.91-03.png','./manual-img/yellow-grass-canvas-4.91-04.png','./manual-img/yellow-grass-canvas-4.91-05.png','./manual-img/yellow-grass-canvas-4.91-06.png','./manual-img/yellow-grass-canvas-4.91-07.png');

CORE.push("./manual-img/yellow-state-01-before-4.91.0-draft.png","./manual-img/yellow-state-02-condition-4.91.0-draft.png","./manual-img/yellow-state-03-choose-after-4.91.0-draft.png","./manual-img/yellow-state-05-paint-rug-4.91.0-draft.png","./manual-img/yellow-state-06-queued-4.91.0-draft.png","./manual-img/yellow-state-07-before-4.91.0-draft.png","./manual-img/yellow-state-08-after-4.91.0-draft.png");
CORE.push('./source-canvas-map.js','./source-portal-workshop.js','./manual-img/yellow-lab-pasture-portal-origin.png','./manual-img/yellow-lab-pasture-portal-selection.png','./manual-img/yellow-lab-pasture-portal-review.png');
CORE.push("./native-npc-events-guide.html","./manual-img/native-map-sprites.png","./manual-img/native-map-pins.png","./manual-img/native-charmander.png","./manual-img/native-event-moved.png","./manual-img/native-fat-man.png","./manual-img/native-dialogue-original.png","./manual-img/native-dialogue-preview.png","./manual-img/native-dialogue-saved.png");

CORE.push('./manual-img/yellow-independent-house-01-4.91.0-draft.png','./manual-img/yellow-independent-house-03-4.91.0-draft.png');

CORE.push("./native-npc-events-guide.html","./manual-img/native-map-sprites.png","./manual-img/native-map-pins.png","./manual-img/native-charmander.png","./manual-img/native-event-moved.png","./manual-img/native-fat-man.png","./manual-img/native-dialogue-original.png","./manual-img/native-dialogue-preview.png","./manual-img/native-dialogue-saved.png");

CORE.push('./native-object-actions-format.js','./native-object-actions.js','./native-object-actions-ui.js');

CORE.push('./native-trainer-dialogue-ui.js');

CORE.push("./native-object-movement.js","./native-object-movement-ui.js","./manual-img/native-actions-compact.png","./manual-img/native-actions-composer.png","./manual-img/native-actions-reordered.png","./manual-img/native-actions-cold.png");

CORE.push("./manual-img/native-movement-current.png","./manual-img/native-movement-blocked.png","./manual-img/native-movement-clear.png","./manual-img/native-movement-cold.png");

CORE.push('./event-placement-priority.js');

CORE.push('./manual-img/native-trainer-dialogue-width.png');

CORE.push('./manual-img/native-trainer-dialogue-auto-fit-enter.png','./manual-img/native-npc-dialogue-auto-fit-enter.png');

CORE.push("./yellow-cerulean-house-guide.html","./manual-img/yellow-cerulean-later-link-review-4.91.0-draft.png","./manual-img/yellow-cerulean-link-review-4.91.0-draft.png","./manual-img/yellow-cerulean-bulbasaur-room-4.91.0-draft.png","./manual-img/yellow-celadon-early-room-4.91.0-draft.png","./manual-img/yellow-cerulean-later-after-transfer-4.91.0-draft.png","./manual-img/yellow-cerulean-after-transfer-4.91.0-draft.png","./manual-img/yellow-cerulean-new-room-4.91.0-draft.png","./manual-img/yellow-cerulean-source-review-4.91.0-draft.png","./manual-img/yellow-cerulean-later-spare-house-4.91.0-draft.png","./manual-img/yellow-celadon-early-door-overview-4.91.0-draft.png","./manual-img/yellow-cerulean-paint-save-4.91.0-draft.png","./manual-img/yellow-cerulean-link-selection-4.91.0-draft.png","./manual-img/yellow-cerulean-transfer-selection-4.91.0-draft.png","./manual-img/yellow-cerulean-early-spare-house-4.91.0-draft.png");

CORE.push('./source-hns-economy.js');

CORE.push("./manual-img/yellow-source-economy-01-4.91.0-draft.png","./manual-img/yellow-source-economy-02-4.91.0-draft.png","./manual-img/yellow-source-economy-03-4.91.0-draft.png","./manual-img/yellow-source-economy-04-4.91.0-draft.png");

CORE.push('./native-patrol-format.js','./native-patrol-runtime.js','./native-patrol.js','./native-patrol-ui.js','./manual-img/native-patrol-L.png','./manual-img/native-patrol-blocked.png','./manual-img/native-patrol-square.png');
