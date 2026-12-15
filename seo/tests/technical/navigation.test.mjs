import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse} from 'parse5';
import {navigation} from '../../scripts/monitoring/navigation.mjs';

test('monitor reports index aliases while comparing distinct directory targets',()=>{
  const url='https://example.test/guides/';
  const current=navigation(parse('<a href="./a/"></a><a href="/guides/b/#notes"></a>'),url);
  const previous=navigation(parse(`
    <a href="../guides/a/index.html?source=nav#heading"></a>
    <a href="/guides/a/index.html"></a>
    <a href="https://example.test/guides/b/index.html"></a>
    <a href="//another.test/guides/c/index.html"></a>
    <a href="#heading"></a><a href="mailto:hello@example.test"></a>
    <a href="../index.html#tool"></a>`),url);
  assert.deepEqual(current.indexLinks,[]);
  assert.deepEqual(previous.indexLinks,['/guides/a/index.html','/guides/b/index.html','/index.html']);
  assert.deepEqual(previous.guideTargets,current.guideTargets);
  assert.deepEqual(current.guideTargets,['/guides/a/','/guides/b/']);
  assert.notDeepEqual(navigation(parse('<a href="./a/"></a>'),url).guideTargets,current.guideTargets);
});
