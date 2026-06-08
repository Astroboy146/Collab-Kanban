// Fractional positioning: to place an item between two neighbours we take the
// average of their positions. This avoids reindexing the whole list on every
// move — O(1) writes instead of O(n).
//
//   before  after   ->  result
//   1.0     2.0     ->  1.5
//   null    2.0     ->  1.0   (insert at start)
//   1.0     null    ->  2.0   (insert at end)
//   null    null    ->  1.0   (first item)

const STEP = 1;

export function positionBetween(before, after) {
  if (before == null && after == null) return STEP;
  if (before == null) return after - STEP;
  if (after == null) return before + STEP;
  return (before + after) / 2;
}
