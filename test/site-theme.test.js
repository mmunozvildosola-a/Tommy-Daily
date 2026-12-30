import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {themeKey,normalizeTheme,themeInitScript} from '../lib/site-theme.js';
test('dark is the default, including invalid or blocked preferences',()=>{
  for(const value of [null,undefined,'dark','system','invalid']){
    const document={documentElement:{dataset:{}}};
    runInNewContext(themeInitScript,{document,localStorage:{getItem:key=>{assert.equal(key,themeKey);return value}}});
    assert.equal(document.documentElement.dataset.theme,'dark');
    assert.equal(normalizeTheme(value),'dark');
  }
  const document={documentElement:{dataset:{}}};
  runInNewContext(themeInitScript,{document,localStorage:{getItem(){throw Error('blocked')}}});
  assert.equal(document.documentElement.dataset.theme,'dark');
});
test('saved light preference is applied before React hydration',()=>{
  const document={documentElement:{dataset:{}}};
  runInNewContext(themeInitScript,{document,localStorage:{getItem:()=> 'light'}});
  assert.equal(document.documentElement.dataset.theme,'light');
  assert.equal(normalizeTheme('light'),'light');
});
