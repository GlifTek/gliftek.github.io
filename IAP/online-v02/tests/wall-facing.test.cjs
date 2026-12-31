const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../scripts/dojo.js'), 'utf8');
const declarations = source.match(/const DOJO_WALL_INNER_EDGE=[^\n]+\nfunction dojoWallVisible\([^\n]+\n/)[0];
const visible = vm.runInNewContext(declarations + '\n;dojoWallVisible');
const normals = [[0,1],[1,0],[0,-1],[-1,0]];
const walls = (x,z) => normals.map(([nx,nz]) => visible(x,z,nx,nz));

test('all walls are visible from inside the dojo', () => {
  assert.deepEqual(walls(0,0), [true,true,true,true]);
  assert.deepEqual(walls(4.9,-4.9), [true,true,true,true]);
});
test('each wall is hidden independently from its outside', () => {
  assert.deepEqual(walls(0,-6), [false,true,true,true]);
  assert.deepEqual(walls(-6,0), [true,false,true,true]);
  assert.deepEqual(walls(0,6), [true,true,false,true]);
  assert.deepEqual(walls(6,0), [true,true,true,false]);
});
test('two walls disappear together when the camera crosses an outside corner', () => {
  assert.deepEqual(walls(-6,-6), [false,false,true,true]);
  assert.deepEqual(walls(6,6), [true,true,false,false]);
});
test('wall disappears before crossing projecting wood trim and returns when inside', () => {
  assert.equal(visible(0,-5.24,0,1), true);
  assert.equal(visible(0,-5.25,0,1), false);
  assert.equal(visible(0,-5.26,0,1), false);
  assert.equal(visible(0,-5.24,0,1), true);
});
