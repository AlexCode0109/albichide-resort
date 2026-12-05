import test from 'node:test';
import assert from 'node:assert/strict';
import { resortSectionForHash, sectionAtScroll } from '../public/js/navigation.js';
import { guestHeader, renderResort, defaultStaySearch } from '../public/js/editorial.js';
import { seedState } from '../public/js/store.js';
const activeSections = html => (html.match(/<a\b[^>]*>/g) || []).filter(tag => tag.includes('aria-current="location"')).map(tag => /data-resort-section="([^"]+)"/.exec(tag)?.[1]);

test('public fragments map to the matching section, including the booking shortcut',()=>{
 assert.equal(resortSectionForHash('#resort'),'resort');
 assert.equal(resortSectionForHash('resort-rooms'),'resort-rooms');
 assert.equal(resortSectionForHash('#resort-contact'),'resort-contact');
 assert.equal(resortSectionForHash('#resort-book'),'resort-rooms');
});
test('private routes never claim to be a public resort section',()=>{
 for(const hash of ['#payments','#reservations','#dashboard','#team','#signin','#resort-unknown','']) assert.equal(resortSectionForHash(hash),null);
});
test('each public section gets exactly one matching active navigation link',()=>{
 for(const active of ['resort','resort-rooms','resort-contact']) {
  const html=guestHeader({themeButton:'',active});
  assert.equal((html.match(/aria-current=/g)||[]).length,1);
  assert.deepEqual(activeSections(html), [active]);
 }
});
test('direct contact and room URLs render the matching underline before any scrolling',()=>{
 for(const active of ['resort-contact','resort-rooms']) {
  const html=renderResort({rooms:seedState().rooms,search:defaultStaySearch(),themeButton:'',active});
  assert.deepEqual(activeSections(html), [active]);

 }
});
test('guest account tabs stay active without also selecting The resort',()=>{
 for(const active of ['payments','reservations']) {
  const html=guestHeader({user:{name:'Guest Account',role:'Guest'},themeButton:'',active});
  assert.equal((html.match(/aria-current=/g)||[]).length,1);
  assert.ok(html.includes(`href="#${active}" aria-current="page"`));
 }
});
const geometry={scrollY:300,maxScroll:900,roomsTop:180,contactTop:1100,stickyBottom:160,viewportHeight:800};
test('manual scroll selects rooms once they reach the sticky navigation area',()=>{
 assert.equal(sectionAtScroll(geometry),'resort-rooms');
});
test('manual scroll at the top keeps The resort active even on a short page',()=>{
 assert.equal(sectionAtScroll({...geometry,scrollY:0,maxScroll:0,contactTop:600}),'resort');
});
test('manual scroll to the bottom selects the contact section',()=>{
 assert.equal(sectionAtScroll({...geometry,scrollY:900,contactTop:720}),'resort-contact');
});
test('contact is selected when it crosses the sticky header, without requiring an exact bottom match',()=>{
 assert.equal(sectionAtScroll({...geometry,contactTop:175}),'resort-contact');
});
test('seeing the footer somewhere below the rooms does not prematurely select contact',()=>{
 assert.equal(sectionAtScroll({...geometry,contactTop:700}),'resort-rooms');
});
