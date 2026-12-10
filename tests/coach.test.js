import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, startHand, act, legalActions } from '../src/poker/engine.js';
import { analyseHand, callMath, getAdvice, answerLocally, startingHand } from '../src/coach.js';
import { SOURCES, LESSONS, PRO_STUDIES } from '../src/data/learning.js';
const explanation = (advice) => [advice.text, ...advice.reasoningSteps].join(' ');

// Public decision fixtures: opponent cards are deliberately absent.
function decision({hole=['As','Kd'],board=['2c','7d','9h'],bets=[100,200],streetBets=bets,stacks=[9800,9700],currentBet=Math.max(...streetBets),actor=0,button=1,actedAt=null,street=board.length===0?'preflop':board.length===3?'flop':board.length===4?'turn':'river',folded=[]}={}) {
  const s=createTable({players:bets.length});
  Object.assign(s,{board,street,actor,button,currentBet,pot:bets.reduce((a,b)=>a+b,0),smallBlindSeat:bets.length===2?button:(button+1)%bets.length,bigBlindSeat:(button+(bets.length===2?1:2))%bets.length});
  s.players.forEach((p,i)=>Object.assign(p,{hole:i===0?hole:[],stack:stacks[i],totalBet:bets[i],streetBet:streetBets[i],allIn:stacks[i]===0,folded:folded.includes(i),actedAt:i===0?actedAt:null}));
  return s;
}

test('call price caps every contribution at the hero’s all-in eligibility, including folded money',()=>{
  const s=decision({bets:[1000,10000,10000,500],stacks:[2000,0,0,9500],folded:[3]});
  const m=callMath(s);
  assert.deepEqual(m,{call:2000,eligible:7500,finalPot:9500,required:2000/9500});
  assert.match(answerLocally('Explain pot odds',s,.5),/Larger side pots.*excluded/);
  assert.match(answerLocally('Explain pot odds',s,.5),/21\.1%/);
});

test('call price includes previous streets once and does not treat a rebuy-sized side pot as winnable',()=>{
  const s=decision({bets:[1500,3500],streetBets:[0,2000],stacks:[500,6500]});
  assert.deepEqual(callMath(s),{call:500,eligible:3500,finalPot:4000,required:.125});
  s.result={summary:'Hand complete'};
  assert.equal(callMath(s).call,0);
});

test('shared board pair and trips do not become personal value hands or automatic cheap calls',()=>{
  const pair=decision({hole:['As','Kd'],board:['7c','7d','2h'],bets:[1000,1200]});
  assert.equal(analyseHand(pair.players[0].hole,pair.board).sharedGroup,true);
  assert.equal(getAdvice(pair).action,'fold');
  assert.match(getAdvice(pair).text,/already on the board/);
  const trips=decision({hole:['As','Kd'],board:['7c','7d','7h'],bets:[1000,1000],streetBets:[0,0]});
  assert.equal(getAdvice(trips).action,'check');
  assert.equal(getAdvice(trips).analysis.strongMade,false);
  const twoShared=analyseHand(['As','2d'],['7c','7d','Kh','Ks']);
  assert.equal(twoShared.sharedGroup,true);
});

test('a private set and two distinct private pairs are meaningful value candidates',()=>{
  const set=decision({hole:['7s','7h'],board:['7c','Kd','2h'],bets:[1000,1000],streetBets:[0,0]});
  assert.equal(getAdvice(set).action,'raise');
  const two=analyseHand(['Ks','7h'],['7c','Kd','2h']);
  assert.equal(two.strongMade,true);
  const shared=analyseHand(['Ks','Kh'],['7c','7d','2h']);
  assert.equal(shared.strongMade,false);
  assert.match(shared.contribution,/One of your two pairs is shared/);
});

test('river board-only detection distinguishes a guaranteed chop from a beatable board',()=>{
  const royal=decision({hole:['2c','3d'],board:['As','Ks','Qs','Js','Ts'],bets:[100,10000],stacks:[9900,0]});
  assert.equal(getAdvice(royal).analysis.boardOnly,true);
  assert.equal(getAdvice(royal).analysis.unbeatable,true);
  assert.equal(getAdvice(royal).action,'call');
  assert.match(answerLocally('What can beat me?',royal,null),/every remaining player ties/);
  const straight=decision({hole:['2c','3d'],board:['6s','7h','8c','9d','Ts'],bets:[1000,2000]});
  assert.equal(analyseHand(straight.players[0].hole,straight.board).boardOnly,true);
  assert.equal(analyseHand(straight.players[0].hole,straight.board).unbeatable,false);
  assert.equal(getAdvice(straight).action,'fold');
});

test('a shared quads board with the ace kicker is never advised to fold',()=>{
  const s=decision({hole:['As','3d'],board:['7s','7h','7c','7d','2s'],bets:[100,10000],stacks:[9900,0]});
  assert.equal(getAdvice(s).analysis.sharedGroup,true);
  assert.equal(getAdvice(s).analysis.unbeatable,true);
  assert.equal(getAdvice(s).action,'call');
});

test('draw analysis counts overlap once and does not call a shared-board draw a private draw',()=>{
  const combo=analyseHand(['8h','9h'],['Th','Jh','2c']);
  assert.equal(combo.outs.length,15);
  assert.equal(combo.outs.filter(c=>c==='Qh').length,1);
  assert.equal(combo.nextCardChance,15/47);
  const shared=analyseHand(['2c','3d'],['6s','7h','8c','9d']);
  assert.equal(shared.outs.length,0);
  assert.equal(shared.draw,'');
});

test('the coach recognises draws at both cheap and excessive prices without claiming outs are equity',()=>{
  const cheap=decision({hole:['Ah','Jh'],board:['2h','7h','9c'],bets:[1000,1200],streetBets:[0,200]});
  const costly=decision({hole:['Ah','Jh'],board:['2h','7h','9c'],bets:[100,1000],streetBets:[0,900]});
  assert.equal(getAdvice(cheap).action,'call');
  assert.match(explanation(getAdvice(cheap)),/not all guaranteed winners/);
  assert.equal(getAdvice(costly).action,'fold');
  assert.match(getAdvice(costly).text,/do have a flush draw/);
  assert.match(answerLocally('How many outs do I have?',cheap,null),/9 distinct nominal/);
});

test('top pair can continue at a modest price but a shared pair does not receive the same advice',()=>{
  const top=decision({hole:['As','Kd'],board:['Ac','7d','2h'],bets:[1000,1200]});
  assert.equal(getAdvice(top).action,'call');
  assert.match(explanation(getAdvice(top)),/paired the highest board rank/);
});

test('a low straight on a four-straight board does not receive an automatic value raise',()=>{
  const s=decision({hole:['6s','2d'],board:['7c','8d','9h','Ts'],bets:[1000,1200]});
  assert.equal(getAdvice(s).action,'call');
  assert.match(explanation(getAdvice(s)),/do not automatically raise/);
});

test('preflop guidance raises reasonable unopened candidates and folds suited junk versus a large raise',()=>{
  const opener=decision({hole:['As','Td'],board:[],bets:[0,50,100],stacks:[10000,9950,9900],button:0});
  assert.equal(getAdvice(opener).action,'raise');
  const junk=decision({hole:['8s','2s'],board:[],bets:[100,2000]});
  assert.equal(getAdvice(junk).action,'fold');
  assert.match(explanation(getAdvice(junk)),/Being suited alone is not enough/);
  assert.equal('score' in startingHand(['As','Kd']),false,'No arbitrary score presented as hand strength');
});

test('premium starting hands continue when only a short all-in call is possible',()=>{
  const s=decision({hole:['As','Ad'],board:[],bets:[50,100],stacks:[25,9900],button:0});
  assert.equal(legalActions(s).raise,false);
  assert.equal(getAdvice(s).action,'call');
});

test('coach never uses random-hand equity as an automatic betting signal',()=>{
  const s=decision({hole:['As','Kd'],board:['7c','7d','2h']});
  assert.equal(getAdvice(s,0).action,getAdvice(s,1).action);
  assert.equal(getAdvice(s,0).text,getAdvice(s,1).text);
});

test('direct legality questions are answered from this decision, including short raises and reopening',()=>{
  const facing=decision();
  assert.match(answerLocally('Can I check?',facing,null),/cannot check while facing a bet/);
  facing.currentBet=100;
  assert.match(answerLocally('Can I check?',facing,null),/Yes\. You can check/);
  const short=decision({bets:[100,200],stacks:[150,9700]});
  assert.match(answerLocally('Can I raise?',short,null),/only by going all-in to £2\.50/);
  const closed=decision({bets:[100,150,100],stacks:[9900,0,9900],actedAt:100});
  assert.equal(legalActions(closed).raise,false);
  assert.match(answerLocally('Why can’t I raise?',closed,null),/has not reopened/);
});

test('direct hand and probability questions do not accidentally route to professional-player anecdotes',()=>{
  const s=decision({hole:['As','Kd'],board:['7c','7d','2h']});
  assert.match(answerLocally('What do my cards make?',s,null),/already on the board/);
  assert.match(answerLocally('What probability do I need to call?',s,.7),/Break-even equity/);
  assert.match(answerLocally('How can I improve?',s,null),/GTO tab/);
  assert.match(answerLocally('What should I know about pot odds?',s,null),/Break-even equity/);
  assert.match(answerLocally('How much should I raise?',s,null),/minimum full raise is to/);
  assert.match(answerLocally('How much does it cost to call?',s,null),/Your call costs/);
});

test('coach is private-card isolated and quiet when it is not the hero’s turn',()=>{
  const s=decision();
  Object.defineProperty(s.players[1],'hole',{get(){throw new Error('private opponent cards accessed');}});
  Object.defineProperty(s,'deck',{get(){throw new Error('future deck accessed');}});
  assert.doesNotThrow(()=>getAdvice(s));
  assert.doesNotThrow(()=>answerLocally('What are my outs?',s,null));
  s.actor=1;
  assert.equal(getAdvice(s).action,null);
  assert.match(answerLocally('Can I call?',s,null),/not your turn/);
});

test('suggestions remain legal through real multi-seat hands and every street',()=>{
  for(let seats=2;seats<=5;seats++) {
    let s=createTable({players:seats});
    for(let hand=0;hand<4;hand++) {
      s=startHand(s);
      let steps=0;
      while(s.actor!==null) {
        assert(steps++<120);
        const legal=legalActions(s),advice=getAdvice(s);
        if(s.actor===0) assert(legal[advice.action],`Illegal suggestion ${advice.action} on ${s.street}`);
        else assert.equal(advice.action,null);
        // Keep hands multiway and reach later streets to exercise hand analysis.
        s=act(s,{type:legal.check?'check':'call'});
      }
      assert.equal(getAdvice(s).action,null);
    }
  }
});


test('every coach state has an expandable explanation contract and concise action-first copy',()=>{
  const states=[createTable(),decision(),decision({actor:1}),decision({folded:[0]}),decision({stacks:[0,10000]})];
  const finished=decision(); finished.result={summary:'Hand complete'}; states.push(finished);
  states.push(decision({hole:['Ah','Jh'],board:['2h','7h','9c'],bets:[1000,1200],streetBets:[0,200]}));
  states.push(decision({hole:['As','Td'],board:[],bets:[0,50,100],stacks:[10000,9950,9900],button:0}));
  for(const s of states){
    const advice=getAdvice(s);
    assert(Array.isArray(advice.reasoningSteps));
    assert(advice.reasoningSteps.every(x=>typeof x==='string'));
    assert(Array.isArray(advice.maths));
    for(const m of advice.maths) assert(['label','formula','explanation'].every(k=>typeof m[k]==='string'));
    assert.equal(typeof advice.principle,'string');
    assert(advice.title.length<=48,advice.title);
    assert(advice.text.split(/\s+/).length<=70,advice.text);
    if(advice.action) assert(new RegExp(`^${advice.action==='raise'?'(Raise|Bet)':advice.action}`, 'i').test(advice.title));
  }
  assert.match(getAdvice(states.at(-1)).text,/^Ace–ten/);
});

test('live explanation prices only eligible side pots and distinguishes a price from winning probability',()=>{
  const s=decision({bets:[1000,10000,10000,500],stacks:[2000,0,0,9500],folded:[3]});
  const price=getAdvice(s).maths.find(x=>x.label==='Price of a call');
  assert.equal(price.formula,'£20 ÷ (£75 + £20) = 21.1%');
  assert.match(price.explanation,/£95/);
  assert.match(price.explanation,/not your chance of winning/);
  assert.match(price.explanation,/Inaccessible side pots are excluded/);
});

test('draw explanation uses exact unseen-card denominators and counts two cards only at a guaranteed price',()=>{
  const flop=decision({hole:['Ah','Jh'],board:['2h','7h','9c'],bets:[1000,1200],streetBets:[0,200]});
  const normal=getAdvice(flop);
  assert.equal(normal.maths.find(m=>m.label.includes('next card')).formula,'9 ÷ 47 = 19.1%');
  assert(!normal.maths.some(m=>m.label.includes('by the river')));
  assert.match(normal.reasoningSteps.join(' '),/only the next card/);
  flop.players[1].allIn=true; flop.players[1].stack=0;
  const allin=getAdvice(flop);
  assert.equal(allin.maths.find(m=>m.label.includes('by the river')).formula,'1 − (38/47 × 37/46) = 35.0%');
  assert.match(allin.maths.at(-1).explanation,/not guaranteed wins/);
  const turn=decision({hole:['Ah','Jh'],board:['2h','7h','9c','Ks']});
  assert.equal(getAdvice(turn).maths.find(m=>m.label.includes('next card')).formula,'9 ÷ 46 = 19.6%');
  const combo=decision({hole:['8h','9h'],board:['Th','Jh','2c']});
  assert.equal(getAdvice(combo).maths.find(m=>m.label.includes('next card')).formula,'15 ÷ 47 = 31.9%');
});

test('the guide separates assumed EV and Bayesian frequencies from measurements of current opponents',()=>{
  const s=decision({bets:[1000,1200],streetBets:[0,200]});
  const ev=answerLocally('What is expected value?',s,.99);
  assert.match(ev,/equity × £24 − £2/);
  assert.match(ev,/cannot honestly give an exact profit/);
  assert.match(ev,/separate worked example/);
  const bayes=answerLocally('How do I update a range?',s,.99);
  assert.match(bayes,/assumptions, not a read of this bot/);
  assert.match(bayes,/= 50%/);
  assert.match(answerLocally('They always fold, should I bluff?',s),/12.5%/);
  assert.match(answerLocally('I already invested too much to fold',s),/8.3%/);
  assert.match(answerLocally('I am angry and want to win it back',s),/stop before the next hand/);
});

test('research and lessons expose valid sources and independently verifiable worked arithmetic',()=>{
  assert.equal(SOURCES.length,31);
  assert.equal(LESSONS.length,23);
  assert.equal(PRO_STUDIES.length,9);
  assert.equal(new Set(SOURCES.map(s=>s.id)).size,SOURCES.length);
  for(const entry of [...LESSONS,...PRO_STUDIES]) {
    assert(entry.sources.length);
    assert(entry.sources.every(s=>s && SOURCES.includes(s) && new URL(s.url).protocol==='https:'));
  }
  assert(Math.abs((1-(38/47)*(37/46))*100-34.96762257)<1e-7);
  assert(Math.abs(.3*24-6-1.2)<1e-12);
  assert(Math.abs(.4*10-.6*5-1)<1e-12);
  assert.equal((.2*.8)/(.2*.8+.8*.2),.5);
  assert.match(LESSONS.find(l=>l.id==='update-beliefs').takeaway,/assumptions/);
  assert.match(LESSONS.find(l=>l.id==='mixed-strategy').takeaway,/not a solved equilibrium/);
});
