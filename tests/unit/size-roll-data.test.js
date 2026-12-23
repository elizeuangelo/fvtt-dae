import assert from "node:assert/strict";
import test from "node:test";

import { addSizeRollData, applySizeAdjustment, restoreSizeAdjustment } from "../../module/Systems/size-roll-data.js";

test("characters and NPCs use the six dnd5e size categories in order", () => {
    for (const type of ["character", "npc"]) {
        const scales = ["tiny", "sm", "med", "lg", "huge", "grg"].map(size =>
            addSizeRollData(type, { traits: { size } }).size.scale
        );
        assert.deepEqual(scales, [1, 2, 3, 4, 5, 6]);
    }
});

test("size changes are reflected on the next roll without mutating existing data", () => {
    const rollData = { traits: { size: "med" }, size: { label: "Size" } };
    const first = addSizeRollData("character", rollData);
    rollData.traits.size = "lg";
    const second = addSizeRollData("character", rollData);

    assert.deepEqual(first.size, { label: "Size", scale: 3 });
    assert.deepEqual(second.size, { label: "Size", scale: 4 });
    assert.deepEqual(rollData.size, { label: "Size" });
    assert.equal(second.traits.size, "lg");
});

test("missing or unknown sizes and unsupported actors leave roll data unchanged", () => {
    for (const data of [{}, { traits: {} }, { traits: { size: "custom" } }])
        assert.equal(addSizeRollData("npc", data), data);

    const vehicle = { traits: { size: "huge" } };
    assert.equal(addSizeRollData("vehicle", vehicle), vehicle);
});

function actorWithAdjustment(size, adjustment) {
    return {
        _source: { system: { traits: { size } }, flags: {} },
        system: { traits: { size } },
        flags: { dae: { sizeAdjustment: adjustment } },
        overrides: { flags: { dae: { sizeAdjustment: adjustment } } }
    };
}

test("relative changes move whole categories and clamp at Tiny and Gargantuan", () => {
    for (const [size, adjustment, expected] of [
        ["med", "+1", "lg"], ["med", "-1", "sm"], ["sm", 2, "lg"],
        ["sm", -5, "tiny"], ["huge", 3, "grg"], ["grg", -2, "lg"]
    ]) {
        const actor = actorWithAdjustment(size, adjustment);
        applySizeAdjustment(actor);
        assert.equal(actor.system.traits.size, expected);
        assert.equal(actor.overrides.system.traits.size, expected);
        assert.equal(actor._source.system.traits.size, size);
    }
});

test("the combined adjustment uses a fixed size override and updates roll data", () => {
    const actor = actorWithAdjustment("med", 1);
    actor.system.traits.size = "lg";
    actor.overrides.system = { traits: { size: "lg", other: true } };
    applySizeAdjustment(actor);
    assert.deepEqual(actor.overrides.system.traits, { size: "huge", other: true });
    assert.equal(addSizeRollData("npc", actor.system).size.scale, 5);

    restoreSizeAdjustment(actor);
    assert.equal(actor.system.traits.size, "med");
    assert.equal(actor.flags.dae.sizeAdjustment, undefined);
    assert.equal(addSizeRollData("npc", actor.system).size.scale, 3);
});

test("no adjustment, invalid values, and unknown size codes leave size alone", () => {
    for (const [size, adjustment] of [["med", 0], ["med", undefined], ["med", 0.5],
        ["med", "invalid"], ["custom", 1], ["tiny", -1], ["grg", 1]]) {
        const actor = actorWithAdjustment(size, adjustment);
        applySizeAdjustment(actor);
        assert.equal(actor.system.traits.size, size);
        assert.equal(actor.overrides.system, undefined);
    }
});

test("repeated preparation restores the stored size and flag before applying effects", () => {
    const actor = actorWithAdjustment("sm", 2);
    actor._source.flags.dae = { sizeAdjustment: 1 };
    applySizeAdjustment(actor);
    restoreSizeAdjustment(actor);
    assert.equal(actor.flags.dae.sizeAdjustment, 1);
    assert.equal(actor.system.traits.size, "sm");
    actor.flags.dae.sizeAdjustment += 1;
    actor.overrides = { flags: { dae: { sizeAdjustment: actor.flags.dae.sizeAdjustment } } };
    applySizeAdjustment(actor);
    assert.equal(actor.system.traits.size, "lg");
});
