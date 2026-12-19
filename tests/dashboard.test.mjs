import test from "node:test";
import assert from "node:assert/strict";
import {overview, greeting, arrivalTime} from "../public/js/dashboard.js";

const day = "2026-12-19";
const state = {
  rooms:["101","102","201"].map(id=>({id,condition:"Ready"})),
  reservations:[
    {roomId:"101",status:"Checked in",arrival:"2026-12-17",departure:"2026-12-18",payments:[]},
    {roomId:"102",status:"Confirmed",arrival:day,departure:"2026-12-22",accommodation:3000,
      payments:[{date:day,amount:1500},{date:"2026-12-12",amount:400}], refunds:[{date:day,amount:100}]}
  ]
};
test("overview distinguishes overdue departures and today's confirmed arrivals",()=>{
  const data=overview(state,day,true);
  assert.deepEqual(data.lists.map(l=>l.length),[1,1,0]);
  assert.equal(data.ready,2);
  assert.equal(data.occupancy,33);
  assert.equal(data.rooms[0].status,"Occupied");
  assert.equal(state.rooms[0].condition,"Ready");
});
test("role totals and seven-day payments handle refunds and exclude older payments",()=>{
  assert.equal(overview(state,day,true).amount,1400);
  assert.equal(overview(state,day,false).amount,1500);
  assert.equal(overview(state,day,true).week.collected,1500);
});
test("no rooms and no bookings yield an unknown occupancy and empty activity",()=>{
  const data=overview({rooms:[],reservations:[]},day,false);
  assert.equal(data.occupancy,null);
  assert.equal(data.amount,0);
  assert.equal(data.lists.flat().length,0);
});
test("greeting uses Manila time and arrival estimates require a valid time",()=>{
  assert.equal(greeting("Alex Cruz",new Date("2026-12-19T04:00:00Z")),"Good afternoon, Alex");
  assert.equal(arrivalTime("15:30"),"3:30 PM");
  assert.equal(arrivalTime("00:00"),"12:00 AM");
  assert.equal(arrivalTime(undefined),"");
  assert.equal(arrivalTime("26:10"),"");
});
