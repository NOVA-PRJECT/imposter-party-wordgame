const { getCategories } = require('./wordLoader');
const { getMaxImposters } = require('./imposterRules');

function integer(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${label} must be a whole number between ${min} and ${max}`);
  }
  return value;
}

function validateSettings(room, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid settings');
  const patch = {};
  if ('maxPlayers' in input) patch.maxPlayers = integer(input.maxPlayers, Math.max(3, room.players.length), 20, 'Max players');
  if ('imposterCount' in input) {
    patch.imposterCount = integer(input.imposterCount, 1,
      getMaxImposters(room.players.filter(p => !p.disconnected).length), 'Imposter count');
  }
  if ('votingTimerSeconds' in input) {
    const value = input.votingTimerSeconds;
    patch.votingTimerSeconds = value === 0 ? 0 : integer(value, 5, 30, 'Voting timer');
  }
  for (const key of ['hintMode', 'meaningMode']) {
    if (key in input) {
      if (typeof input[key] !== 'boolean') throw new Error(`${key} must be true or false`);
      patch[key] = input[key];
    }
  }
  const ids = new Set([...getCategories().map(c => c.id), 'custom_only']);
  if ('wordCategory' in input) {
    if (!ids.has(input.wordCategory)) throw new Error('Unknown word category');
    patch.wordCategory = input.wordCategory;
  }
  if ('selectedCategories' in input) {
    if (!Array.isArray(input.selectedCategories) || input.selectedCategories.some(id => !ids.has(id))) {
      throw new Error('Unknown word category');
    }
    patch.selectedCategories = [...new Set(input.selectedCategories)];
  }
  return patch;
}

module.exports = { validateSettings };
