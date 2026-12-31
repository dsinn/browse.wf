/**
 Riven stat maths, as documented on the Warframe Wiki's "Riven Mods" page:

 v = b × 10 × (rank + 1) × D × L × W

 b  the stat's base coefficient (signed)
 D  the disposition multiplier; dispositions were retired in Hotfix 44.1.3, so it is always 1.2
 L  the multiplier for the Riven's trait layout (positive/negative trait counts)
 W  the stat's random roll, 0.9 to 1.1

 Everything here is pure so that it can be unit-tested without a DOM.
 */
export const DISPOSITION = 1.2;
export const MAX_RANK = 8;
export const MIN_ROLL_FACTOR = 0.9;
export const MAX_ROLL_FACTOR = 1.1;
export const MIN_BUFFS = 2;
export const MAX_BUFFS = 3;
export const MAX_CURSES = 1;
/**
L for each trait layout. A layout with no negative trait has no curse multiplier.
*/
const LAYOUT_MULTIPLIERS = {
    '2/0': { buff: 0.99, curse: 0 },
    '2/1': { buff: 1.2375, curse: -0.495 },
    '3/0': { buff: 0.75, curse: 0 },
    '3/1': { buff: 0.9375, curse: -0.75 },
};
/**
Clamps arbitrary trait counts to a layout that a Riven can actually have.
*/
export function normalizeLayout(buffs, curses) {
    return {
        buffs: Number.isFinite(buffs) ? Math.min(Math.max(Math.trunc(buffs), MIN_BUFFS), MAX_BUFFS) : MAX_BUFFS,
        curses: Number.isFinite(curses) ? Math.min(Math.max(Math.trunc(curses), 0), MAX_CURSES) : MAX_CURSES,
    };
}
export function clampRank(rank) {
    return Number.isFinite(rank) ? Math.min(Math.max(Math.trunc(rank), 0), MAX_RANK) : MAX_RANK;
}
/**
L for the given layout; curse multipliers are negative, so they flip the sign of a positive base value.
*/
export function getLayoutMultiplier(layout, kind) {
    return LAYOUT_MULTIPLIERS[`${layout.buffs}/${layout.curses}`][kind];
}
/**
The stat's value (as the game stores it, before display rounding) for a roll between 0 (lowest) and 1 (highest).
*/
export function computeValue(stat, trait, roll) {
    return stat.baseValue * 10 * (trait.rank + 1) * DISPOSITION * getLayoutMultiplier(trait.layout, trait.kind)
        * rollToFactor(roll);
}
function getDisplayScale(stat) {
    return stat.displayKind === 'multiplier' ? 100 : 10;
}
// One unit here is one display step. Math.round rounds at half-unit boundaries.
function toDisplayUnits(stat, value) {
    const signed = stat.reverseDisplay ? -value : value;
    const scale = stat.displayKind === 'percent' ? 1000 : 10;
    return stat.displayKind === 'multiplier' ? (1 + signed) * 100 : signed * scale;
}
/**
 Rounds a value to the number shown in game, flipping the sign for stats whose display is reversed. A multiplier is
 shown as a total, so a bonus of 0.45 reads x1.45 and a penalty of 0.3 reads x0.7.
 */
export function toDisplayValue(stat, value) {
    const rounded = Math.round(toDisplayUnits(stat, value)) / getDisplayScale(stat);
    // Avoid displaying "-0"
    return rounded === 0 ? 0 : rounded;
}
/**
The smallest difference between two displayed values: the precision {@link toDisplayValue} rounds to.
*/
export function getDisplayStep(stat) {
    return 1 / getDisplayScale(stat);
}
/**
Inverse of {@link toDisplayValue} (ignoring rounding).
*/
export function fromDisplayValue(stat, displayValue) {
    let unscaled = displayValue;
    if (stat.displayKind === 'percent') {
        unscaled = displayValue / 100;
    }
    else if (stat.displayKind === 'multiplier') {
        unscaled = displayValue - 1;
    }
    return stat.reverseDisplay ? -unscaled : unscaled;
}
/**
Returns the displayed values at roll 0 (`min`) and roll 1 (`max`).
For a trait whose displayed value decreases as the roll increases, `min` can be greater than `max`.
*/
export function getDisplayRange(stat, trait) {
    return {
        min: toDisplayValue(stat, computeValue(stat, trait, 0)),
        max: toDisplayValue(stat, computeValue(stat, trait, 1)),
    };
}
/**
The roll as a 0.9 to 1.1 multiplier, as shown to the user.
*/
export function rollToFactor(roll) {
    return MIN_ROLL_FACTOR + ((MAX_ROLL_FACTOR - MIN_ROLL_FACTOR) * roll);
}
/**
The lowest score (see {@link gradeRoll}) that earns each grade, best first. Below the last one is an "F".
*/
const GRADE_THRESHOLDS = [
    [9.5, 'S'],
    [7.5, 'A+'],
    [5.5, 'A'],
    [3.5, 'A-'],
    [1.5, 'B+'],
    [-1.5, 'B'],
    [-3.5, 'B-'],
    [-5.5, 'C+'],
    [-7.5, 'C'],
    [-9.5, 'C-'],
];
/**
Letter grade for a roll where 1 is the best possible. Anything outside the possible rolls is "X".
*/
export function gradeRoll(roll) {
    if (!Number.isFinite(roll) || roll < 0 || roll > 1) {
        return 'X';
    }
    const score = -10 + (20 * roll);
    for (const [threshold, grade] of GRADE_THRESHOLDS) {
        if (score >= threshold) {
            return grade;
        }
    }
    return 'F';
}
/**
Grades a trait roll and reports its multiplier.
A negative trait is better the weaker it is, so invert its roll when grading.
*/
export function gradeTraitRoll(roll, kind) {
    return {
        roll,
        factor: rollToFactor(roll),
        grade: gradeRoll(kind === 'curse' ? 1 - roll : roll),
    };
}
export function gradeDisplayValue(stat, trait, displayValue) {
    const atRollZero = computeValue(stat, trait, 0);
    const atRollOne = computeValue(stat, trait, 1);
    const start = toDisplayUnits(stat, atRollZero);
    const end = toDisplayUnits(stat, atRollOne);
    const firstDisplayed = Math.round(start);
    const lastDisplayed = Math.round(end);
    const scale = getDisplayScale(stat);
    const scaledValue = Math.round(displayValue * scale);
    if (scaledValue / scale !== displayValue
        || scaledValue < Math.min(firstDisplayed, lastDisplayed)
        || scaledValue > Math.max(firstDisplayed, lastDisplayed)) {
        const unroundedRoll = (fromDisplayValue(stat, displayValue) - atRollZero) / (atRollOne - atRollZero);
        return { ...gradeTraitRoll(unroundedRoll, trait.kind), grade: 'X' };
    }
    if (firstDisplayed === lastDisplayed) {
        return { grades: ['F', 'S'] };
    }
    const lower = scaledValue - 0.5;
    const upper = scaledValue + 0.5;
    const isBetterAtHigherValue = (end > start) !== (trait.kind === 'curse');
    let worstGrade = 'F';
    let bestGrade = 'F';
    for (const [score, grade] of GRADE_THRESHOLDS) {
        const quality = (score + 10) / 20;
        const roll = trait.kind === 'curse' ? 1 - quality : quality;
        const cutoff = toDisplayUnits(stat, computeValue(stat, trait, roll));
        // The lower display bound is inclusive, while the upper bound rounds to the next value.
        if (bestGrade === 'F' && (isBetterAtHigherValue ? cutoff < upper : cutoff >= lower)) {
            bestGrade = grade;
        }
        if (isBetterAtHigherValue ? cutoff <= lower : cutoff >= upper) {
            worstGrade = grade;
            break;
        }
    }
    if (worstGrade !== bestGrade) {
        return { grades: [worstGrade, bestGrade] };
    }
    const rollAtLower = (lower - start) / (end - start);
    const rollAtUpper = (upper - start) / (end - start);
    const low = Math.max(0, Math.min(rollAtLower, rollAtUpper));
    const high = Math.min(1, Math.max(rollAtLower, rollAtUpper));
    return { ...gradeTraitRoll((low + high) / 2, trait.kind), grade: worstGrade };
}
//# sourceMappingURL=formula.js.map