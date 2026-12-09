// LABELLED MOCK: rule-based planner, no external AI API is called.
// To use a real LLM later, replace ONLY buildPlan() and keep the key in process.env.LLM_API_KEY (server side).
const INTEREST_TO_CATEGORIES = {
  Heritage: ['Heritage', 'Museum'],
  Spiritual: ['Temple', 'Heritage', 'Ghat'],
  Food: ['Market', 'Food'],
  Nature: ['Nature', 'Ghat'],
};
const TIME_TO_COUNT = { '2h': 3, 'half day': 3, 'full day': 4 };

function buildPlan(places, interest, time) {
  const wanted = INTEREST_TO_CATEGORIES[interest] || INTEREST_TO_CATEGORIES.Heritage;
  const count = TIME_TO_COUNT[time] || 3;
  const matches = places.filter((p) => wanted.includes(p.category));
  const byArea = new Map();
  for (const p of matches) byArea.set(p.area, [...(byArea.get(p.area) || []), p]);
  const ordered = [...byArea.values()].sort((a, b) => b.length - a.length).flat().slice(0, count);
  return ordered.map((p, i) => ({
    order: i + 1,
    place_id: p.id,
    name: p.name,
    area: p.area,
    category: p.category,
    reason: `Matches your ${interest} interest and is in ${p.area}, so it fits into one trip.`,
  }));
}
module.exports = { buildPlan, INTEREST_TO_CATEGORIES, TIME_TO_COUNT };
