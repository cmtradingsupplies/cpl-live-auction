'use strict';
// Thresholds are reachable even when the player starts at an unusual base price.
function nextPrice(price,round){
 if(round.lakhBidLadder)return price+(price<100000?round.step:price<500000?round.middleStep:round.upperStep);
 if(price<100)return Math.min(100,price+round.step);
 if(price<500)return Math.min(500,price+(round.middleStep??20));
 return price+(round.upperStep??25)
}
function onLadder(minimum,amount,round){
 if(amount<minimum)return false;
 if(round.lakhBidLadder){
  let start=minimum;
  for(const [ceiling,step] of [[100000,round.step],[500000,round.middleStep],[Infinity,round.upperStep]]){
   if(start>=ceiling)continue;
   const boundary=start+Math.ceil((ceiling-start)/step)*step;
   if(amount<boundary)return amount>=start&&(amount-start)%step===0;
   start=boundary;
  }
  return false;
 }
 let start=minimum;
 for(const [ceiling,step] of [[100,round.step],[500,round.middleStep??20],[Infinity,round.upperStep??25]]){
  if(start>=ceiling)continue;
  if(amount<ceiling)return (amount-start)%step===0;
  start=ceiling
 }
 return false
}
if(typeof module!=='undefined')module.exports={nextPrice,onLadder};
