const sizes = ["tiny", "sm", "med", "lg", "huge", "grg"];

/** Expose the current dnd5e size category as a number in roll formulas. */
export function addSizeRollData(actorType, rollData) {
    if (!["character", "npc"].includes(actorType))
        return rollData;

    const scale = sizes.indexOf(rollData.traits?.size) + 1;
    if (!scale)
        return rollData;

    return { ...rollData, size: { ...rollData.size, scale } };
}

/** Apply the combined ADD value once, after any fixed size override. */
export function applySizeAdjustment(actor) {
    const adjustment = Number(actor.overrides?.flags?.dae?.sizeAdjustment);
    const index = sizes.indexOf(actor.system.traits?.size);
    if (!Number.isInteger(adjustment) || !adjustment || index < 0)
        return;

    const size = sizes[Math.max(0, Math.min(sizes.length - 1, index + adjustment))];
    if (size === actor.system.traits.size)
        return;

    actor.system.traits.size = size;
    actor.overrides.system ??= {};
    actor.overrides.system.traits ??= {};
    actor.overrides.system.traits.size = size;
}

/** A direct prepareData call can reuse values from the previous preparation. */
export function restoreSizeAdjustment(actor) {
    if (actor.overrides?.flags?.dae?.sizeAdjustment === undefined)
        return;

    const source = actor._source;
    if (actor.overrides.system?.traits?.size !== undefined && source.system?.traits?.size)
        actor.system.traits.size = source.system.traits.size;
    if (actor.flags.dae) {
        if (source.flags?.dae?.sizeAdjustment === undefined)
            delete actor.flags.dae.sizeAdjustment;
        else
            actor.flags.dae.sizeAdjustment = source.flags.dae.sizeAdjustment;
    }
}
