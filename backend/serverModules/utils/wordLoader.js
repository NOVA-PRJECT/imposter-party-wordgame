const fs = require('fs');
const path = require('path');
let wordsCache;
function loadWords() {
  if (!wordsCache) wordsCache = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'words.json'), 'utf8'));
  return wordsCache;
}
function getCategories() {
  return loadWords().categories.map(({ id, label }) => ({ id, label }));
}

function getRandomWord(categoryParam = [], customWords = [], roomState = {}) {
  const data = loadWords();
  // An empty selection means every built-in pack; ['general'] means just that pack.
  const ids = Array.isArray(categoryParam) ? categoryParam : [categoryParam];
  const categories = data.categories.filter(c => !ids.length || ids.includes(c.id))
    .map(c => ({ id: c.id, words: c.words }));
  if (ids.includes('custom_only') && customWords.length) categories.push({ id: 'custom_only', words: customWords });
  if (!categories.length) throw new Error('Add custom words or select a word category before starting');
  let candidates = categories.filter(c => c.id !== roomState.lastCategory);
  if (!candidates.length) candidates = categories;
  const category = candidates[Math.floor(Math.random() * candidates.length)];
  const history = roomState.usedWords || new Set();
  let pool = category.words.filter(w => w.word !== roomState.lastWord && !history.has(w.word));
  if (!pool.length) pool = category.words.filter(w => w.word !== roomState.lastWord);
  if (!pool.length) pool = category.words;
  if (!pool.length) throw new Error('The selected word pack is empty');
  const selected = pool[Math.floor(Math.random() * pool.length)];
  roomState.lastCategory = category.id;
  roomState.lastWord = selected.word;
  if (history.size >= 50) history.clear();
  history.add(selected.word);
  roomState.usedWords = history;
  return selected;
}
module.exports = { loadWords, getCategories, getRandomWord };
