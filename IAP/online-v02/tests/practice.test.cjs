const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../scripts/combat.js'), 'utf8');
const { createDuelEngine, DUEL_MOVES, DUEL_HZ, duelOther, validateDuelSnapshot } =
  vm.runInNewContext(source + '\n;({ createDuelEngine, DUEL_MOVES, DUEL_HZ, duelOther, validateDuelSnapshot })');

const tick = (engine, count) => { for (let i = 0; i < count; i++) engine.step(); };
const approach = (e, own) => {
  e.setInput(own,{x:own==='iap'?1:-1});tick(e,50);e.setInput(own,null);tick(e,15);
};
const fight = engine => { tick(engine, 3 * DUEL_HZ); assert.equal(engine.state.phase, 'fight'); };
for (const own of ['iap', 'graft']) {
  const target = duelOther(own);
  for (const [move, spec] of Object.entries(DUEL_MOVES[own])) {
    test(own + ' / ' + move + ' damages a stationary opponent once', () => {
      const e = createDuelEngine({practiceFighter: own});
      fight(e);
      const t = e.state.players[target], p = e.state.players[own];
      const anchor = [t.x, t.z];
      approach(e,own);
      e.setInput(target, {x: 1, z: 1, guard: true});
      assert.equal(e.attack(target, Object.keys(DUEL_MOVES[target])[0]), false);
      assert.equal(e.attack(own, move), true);
      tick(e, Math.ceil(spec.duration * DUEL_HZ) + 20);
      assert.equal(t.hp, 100-spec.damage);
      assert.equal(p.hp, 100);
      assert.equal(t.guard, false);
      assert.equal(t.move, null);
      assert.deepEqual([t.x, t.z], anchor);
      const hits = e.state.events.filter(x => x.type === 'hit');
      assert.equal(hits.length, 1);
      assert.equal(hits[0].attacker, own);
      assert.equal(hits[0].defender, target);
      assert.equal(hits[0].blocked, false);
      assert.equal(validateDuelSnapshot(e.snapshot()), true);
    });
  }
  test(own + ' / moving, whiffing, K.O. and reset', () => {
    const e = createDuelEngine({practiceFighter: own});
    fight(e);
    const t = e.state.players[target], p = e.state.players[own];
    const anchor = [t.x, t.z];
    // Moving away produces a genuine whiff, not automatic health loss.
    const dir = own === 'iap' ? -1 : 1;
    e.setInput(own, {x: dir, z: 1});
    tick(e, 180);
    e.setInput(own, null);
    const shortMove = own === 'iap' ? 'kick' : 'twig';
    assert.equal(e.attack(own, shortMove), true);
    tick(e, Math.ceil(DUEL_MOVES[own][shortMove].duration * DUEL_HZ) + 30);
    assert.equal(t.hp, 100);
    assert.deepEqual([t.x, t.z], anchor);
    assert.equal(e.state.remaining, 90 * DUEL_HZ);
    // Reset restores the new wider starting positions. No timer ends training.
    e.newRound();
    fight(e);
    tick(e, 100 * DUEL_HZ);
    assert.equal(e.state.phase, 'fight');
    assert.equal(e.state.players[target].hp, 100);
    approach(e,own);
    for (let i = 0; i < 20 && e.state.phase === 'fight'; i++) {
      assert.equal(e.attack(own, shortMove), true);
      tick(e, Math.ceil(DUEL_MOVES[own][shortMove].duration * DUEL_HZ) + 30);
    }
    assert.equal(e.state.phase, 'knockout');
    assert.equal(e.attack(own, shortMove), false);
    tick(e, 10 * DUEL_HZ);
    assert.equal(e.state.phase, 'over');
    assert.equal(e.state.winner, own);
    assert.equal(e.state.players[target].hp, 0);
    assert.equal(e.state.players[own].hp, 100);
    assert.deepEqual([e.state.players[target].x, e.state.players[target].z], anchor);
    e.newRound();
    assert.equal(e.state.players[target].hp, 100);
    assert.equal(e.state.phase, 'countdown');
  });
}
test('normal versus still permits both players and decrements its timer', () => {
  const e = createDuelEngine();
  fight(e);
  assert.equal(e.state.players.iap.x, -1.47);
  assert.equal(e.state.players.graft.x, 1.47);
  assert.equal(e.attack('iap', 'beam'), true);
  assert.equal(e.attack('graft', 'thorn'), true);
  tick(e, 1);
  assert.equal(e.state.players.iap.move, 'beam');
  assert.equal(e.state.players.graft.move, 'thorn');
  assert.equal(e.state.remaining, 90 * DUEL_HZ - 1);
});

