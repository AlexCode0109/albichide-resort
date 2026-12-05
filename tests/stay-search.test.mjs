import test from 'node:test';
import assert from 'node:assert/strict';
import { validateStaySearch, roomChoices, defaultStaySearch, normalizeStaySearch, roomCardState, roomCollection, ROOM_STYLES, renderResort } from '../public/js/editorial.js';
import { seedState } from '../public/js/store.js';
import { today, shiftDate } from '../public/js/domain.js';
const search = (overrides={}) => ({arrival:today(), departure:shiftDate(today(),2),guests:1,category:'Air-conditioned',...overrides});
const allIds = rooms => rooms.map(r=>r.id);
const card = (rooms,type,criteria=search(),ids=allIds(rooms),checked=true) => roomCardState(rooms,ROOM_STYLES.find(s=>s.type===type),criteria,ids,checked);

test('availability rejects past dates, same-day departures, invalid capacity and unknown comfort',()=>{
 const errors=validateStaySearch({arrival:'2026-12-03',departure:'2026-12-03',guests:13,category:'Unknown'},'2026-12-04');
 assert.deepEqual(Object.keys(errors),['arrival','departure','guests','category']);
 assert.deepEqual(validateStaySearch(search()),{});
 for (const guests of [0,13,1.5,NaN]) assert.ok(validateStaySearch(search({guests})).guests);
});
test('a fresh visit defaults to one guest and air-conditioned rooms',()=>{
 const preset=defaultStaySearch();assert.equal(preset.guests,1);assert.equal(preset.category,'Air-conditioned');assert.equal(preset.departure,shiftDate(preset.arrival,1));
});
test('availability summary shows the room count and category without a party-size label',()=>{
 const rooms=seedState().rooms;
 const html=roomCollection({rooms,search:search({guests:2}),availableIds:allIds(rooms),checked:true});
 assert.match(html, /id="availability-status"[^>]*>6 rooms available · air-conditioned<\/p>/);
});
test('legacy saved searches retain dates and guest count with an explicit comfort preset',()=>{
 const saved=normalizeStaySearch({arrival:today(),departure:shiftDate(today(),3),guests:5});
 assert.equal(saved.guests,5);assert.equal(saved.category,'Air-conditioned');
 assert.equal(normalizeStaySearch({...saved,category:'Non air-conditioned'}).category,'Non air-conditioned');
});
test('room selection respects comfort, server availability, capacity, and maintenance',()=>{
 const rooms=seedState().rooms;rooms.find(r=>r.id==='401').condition='Maintenance';
 assert.deepEqual(roomChoices(rooms,search({guests:6}),['201','301','401','402','403']).map(r=>r.id),['403']);
 assert.deepEqual(roomChoices(rooms,search({guests:6,category:'Non air-conditioned'}),['401','402','403']).map(r=>r.id),['402']);
 assert.deepEqual(roomChoices(rooms,search(),[]),[]);
});
test('single stays visible for a two-person search and explicitly offers a one-person reservation',()=>{
 const rooms=seedState().rooms;const criteria=search({guests:2});
 assert.equal(card(rooms,'Single',criteria).status,'capacity');
 const html=roomCollection({rooms,search:criteria,availableIds:allIds(rooms),checked:true});
 assert.equal((html.match(/data-room-type=/g)||[]).length,4);
 assert.ok(html.includes('Reserve for 1 guest'));assert.ok(html.includes('your search has 2'));assert.ok(html.includes('data-action="reserve-with-guests"'));
});
test('displayed nightly rates and chosen inventory use the selected comfort category',()=>{
 const rooms=seedState().rooms;
 assert.equal(card(rooms,'Single').room.rate,1800);assert.equal(card(rooms,'Double / Couple').room.rate,2800);
 assert.equal(card(rooms,'Single',search({category:'Non air-conditioned'})).room.rate,1100);
});
test('available rooms reserve directly without a forced details step',()=>{
 const rooms=seedState().rooms;const html=roomCollection({rooms,search:search(),availableIds:allIds(rooms),checked:true});
 assert.equal((html.match(/data-action="reserve-room"/g)||[]).length,4);
 assert.equal(html.includes('data-action="room-details"'),false);
});
test('sold-out rooms remain visible and offer the other comfort category when it is available',()=>{
 const rooms=seedState().rooms;const result=card(rooms,'Single',search(),['102']);
 assert.equal(result.status,'unavailable');assert.equal(result.alternative,'Non air-conditioned');
 const html=roomCollection({rooms,search:search(),availableIds:['102'],checked:true});
 assert.ok(html.includes('Try non air-conditioned'));assert.equal((html.match(/data-room-type=/g)||[]).length,4);
});
test('when all rooms are sold out the four room styles stay visible with date recovery actions',()=>{
 const rooms=seedState().rooms;const html=roomCollection({rooms,search:search(),availableIds:[],checked:true});
 assert.equal((html.match(/data-room-type=/g)||[]).length,4);assert.ok(html.includes('No rooms match just yet'));assert.equal(html.includes('data-action="reserve-room"'),false);
});
test('maintenance rooms cannot be offered even if a stale server list includes their IDs',()=>{
 const rooms=seedState().rooms;rooms.find(r=>r.id==='101').condition='Maintenance';
 const result=card(rooms,'Single');assert.equal(result.status,'unavailable');assert.equal(result.alternative,'Non air-conditioned');
});
test('groups up to twelve get suitable group inventory and see smaller-room capacity clearly',()=>{
 const rooms=seedState().rooms;assert.equal(card(rooms,'Company',search({guests:12})).status,'available');
 assert.equal(card(rooms,'Family',search({guests:12})).status,'capacity');
 assert.equal(card(rooms,'Single',search({guests:12})).room.capacity,1);
});
test('invalid dates never produce a Reserve action and keep every room style visible',()=>{
 const rooms=seedState().rooms;const criteria=search({departure:today()});
 assert.equal(card(rooms,'Single',criteria).status,'dates');
 const html=roomCollection({rooms,search:criteria,availableIds:allIds(rooms),checked:true});
 assert.equal((html.match(/data-room-type=/g)||[]).length,4);assert.equal(html.includes('data-action="reserve-room"'),false);assert.ok(html.includes('Choose dates'));
});
test('unknown availability offers retry rather than claiming a room is sold out',()=>{
 const rooms=seedState().rooms;assert.equal(card(rooms,'Single',search(),null,false).status,'unchecked');
 const html=roomCollection({rooms,search:search(),checked:false});assert.ok(html.includes('Check availability'));assert.equal(html.includes('unavailable for these dates'),false);
});
test('an empty catalogue does not invent inventory or prices or remove room styles',()=>{
 const html=roomCollection({rooms:[],search:search(),availableIds:[],checked:true});
 assert.equal((html.match(/data-room-type=/g)||[]).length,4);assert.equal(html.includes('NaN'),false);assert.equal(html.includes('data-action="reserve-room"'),false);assert.ok(html.includes('Please ask reception'));
});
test('the compact resort has one search action and no duplicate promotional booking sections',()=>{
 const html=renderResort({rooms:seedState().rooms,search:search(),availableIds:allIds(seedState().rooms),checked:true,themeButton:''});
 assert.equal((html.match(/Find rooms/g)||[]).length,1);assert.equal(html.includes('Reserve a stay'),false);assert.equal(html.includes('pool-story'),false);assert.equal(html.includes('closing-invitation'),false);assert.equal(html.includes('editorial-introduction'),false);
});
