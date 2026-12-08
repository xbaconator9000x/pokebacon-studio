import test from "node:test";
import assert from "node:assert/strict";
import { GAME_SCREENS, SCENE_NAMES, STAND_IN_FONT, gameScreen, paintScene, projectGame, textWidth } from "../dist/ui-gba.js";
import { UI_TEMPLATES, newUITheme, validateUITheme } from "../dist/ui-theme.js";
import { glyphPixels } from "../dist/ui-game-assets.js";
import { backdropKind } from "../dist/ui-captures.js";

test("every game screen is a valid theme screen for every game", () => {
  const scenes = new Set(SCENE_NAMES.map(([id]) => id));
  for (const [kind] of GAME_SCREENS)
    for (const game of ["frlg", "rse", "rocket"]) {
      const screen = UI_TEMPLATES[kind](game), theme = { ...newUITheme(), screens: [screen] };
      assert.doesNotThrow(() => validateUITheme(theme), `${kind} ${game}`);
      assert.ok(screen.elements.length > 4 && screen.elements.length <= 64);
      assert.ok(scenes.has(screen.scene), screen.scene);
      assert.ok(backdropKind(screen), screen.name);
      // No text is cut off by its own box.
      for (const e of screen.elements.filter((e) => e.type === "text"))
        assert.ok(textWidth(e.text) <= e.width, `${kind} ${game} ${e.text}`);
    }
});

test("window frames sit on the 8 px tile grid and cursors point at the first row", () => {
  for (const [kind] of GAME_SCREENS)
    for (const game of ["frlg", "rse", "rocket"])
      for (const e of gameScreen(kind, game, (type, x, y, width, height, text) => ({ type, x, y, width, height, text })).elements) {
        if (e.type === "window") assert.deepEqual([e.x % 8, e.y % 8, e.width % 8, e.height % 8], [0, 0, 0, 0], kind);
      }
  const menu = UI_TEMPLATES.menu("rse").elements, cursor = menu.find((e) => e.text === "▶"), first = menu.find((e) => e.text === "POKéDEX");
  assert.deepEqual([cursor.x + 8, cursor.y], [first.x, first.y]);
});

test("the stand-in font has every character the templates use", () => {
  for (const [kind] of GAME_SCREENS)
    for (const game of ["frlg", "rse", "rocket"])
      for (const e of UI_TEMPLATES[kind](game).elements)
        for (const char of e.text || "") assert.ok(STAND_IN_FONT.charmap.has(char), char);
  assert.ok(glyphPixels(STAND_IN_FONT, "A").some(([, , index]) => index === 2), "has a shadow");
  assert.equal(textWidth("AB"), 12);
});

test("backgrounds are optional and the base game follows the project", () => {
  assert.equal(paintScene({}, undefined), false);
  assert.equal(paintScene({}, "nope"), false);
  assert.equal(projectGame({}), "frlg");
  assert.equal(projectGame({ maps: [{ rom: { engine: "rse" } }] }), "rse");
  assert.equal(projectGame({ sourceEngine: { engine: "pokeemerald" } }), "rse");
  assert.equal(projectGame({ sourceEngine: { engine: "cfru" }, maps: [] }), "frlg");
});

test("measured Emerald positions: menu rows, bag columns and battle actions", () => {
  const row = (kind, game, text) => UI_TEMPLATES[kind](game).elements.find((e) => e.text === text);
  for (const game of ["rse", "rocket"]) {
    assert.deepEqual([UI_TEMPLATES.menu(game).elements[1].x, UI_TEMPLATES.menu(game).elements[1].y], [184, 17]);
    assert.equal(row("bag", game, "×").x, 209);
    const [first] = UI_TEMPLATES.battlemenu(game).elements.filter((e) => e.text === "▶");
    assert.deepEqual([first.x, first.y], [128, 121]);
  }
  assert.equal(row("trainer", "rocket", "ROCKET IDENT.").x, 22);
  assert.equal(row("battlemenu", "frlg", "BULBASAUR").x, 134);
});

test("measured FireRed and Emerald positions: cards, help bar and options", () => {
  const find = (kind, game, text) => UI_TEMPLATES[kind](game).elements.find((e) => e.text === text);
  const at = (kind, game, text) => [find(kind, game, text).x, find(kind, game, text).y];
  assert.deepEqual(at("trainer", "frlg", "MONEY"), [28, 64]);
  assert.deepEqual(at("trainer", "rse", "MONEY"), [24, 65]);
  const right = (e) => e.x + textWidth(e.text);
  assert.equal(right(find("trainer", "frlg", "₽3000")), 143);
  assert.equal(right(find("trainer", "rse", "₽3000")), 135);
  assert.ok(UI_TEMPLATES.menu("frlg").elements.some((e) => e.y === 125));
  assert.ok(!UI_TEMPLATES.menu("rse").elements.some((e) => e.y >= 120 && e.x < 100));
  assert.deepEqual(at("options", "rse", "TYPE"), [120, 121]);
  assert.deepEqual(at("options", "frlg", "TYPE 1"), [146, 123]);
});
