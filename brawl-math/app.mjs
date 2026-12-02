import * as M from './math.mjs';
import {brawlers as B,portrait} from './brawlers.mjs';
const $=s=>document.querySelector(s),app=$('#app');
const modules=[['team','✦','Team Builder','COMBINATION','Build a squad. Does its order matter?','#80dfba','#24483f'],['duel','⚔','Duel Arena','PERMUTATION','Three fighters. Every battle order counts.','#e8a1f3','#503052'],['draft','▧','Ranked Draft','COUNTING WITH RESTRICTIONS','Ban, pick and discover the valid teams.','#8bbdff','#243f62'],['showdown','♛','Showdown','PROBABILITY & RANKING','Ten players. Explore the odds of the podium.','#ffbf77','#533d30'],['knockout','⑂','Knockout','PROBABILITY TREES','First to two wins. Follow every possible path.','#ff94a8','#512d44']];
let state={page:'',mode:'explore',n:6,selected:[],teams:new Map(),orders:new Map(),reveal:false,answers:false,difficulty:'standard',animations:true,question:null,trial:0,success:0,points:[],event:0,p:60,busy:false,ranking:[],path:'',rule:'ban',size:3,banned:[0,1],required:0,pair:[1,5],position:0,categories:{Tank:1,Support:1,'Damage Dealer':1}};
const names=ids=>ids.map(id=>B[id].name).join(' · '),orderNames=ids=>ids.map(id=>B[id].name).join(' → '),btn=(id,text,cls='')=>`<button id="${id}" class="${cls}">${text}</button>`;
const notation=(n,r,type)=>`<math xmlns="http://www.w3.org/1998/Math/MathML"><msub><mi>${type}</mi><mrow><mn>${n}</mn><mo>,</mo><mn>${r}</mn></mrow></msub></math>`;
const classRoster = {
  Tank: ['El Primo','Bull','Frank','Rosa','Bibi'],
  'Damage Dealer': ['Shelly','Colt','Nita','Rico','Spike'],
  Support: ['Poco','Byron','Pam','Gus','Berry'],
  Controller: ['Jessie','Emz','Bo','Sandy','Lou'],
  Assassin: ['Mortis','Leon','Crow','Edgar','Fang'],
  Marksman: ['Brock','Piper','Bea','Belle','Nani']
};
const team3 = M.combination(30,3);
const team5 = M.combination(30,5);
const duel3 = M.permutation(30,3);
const lessons = [
  ['3v3','Your team',"How many teams of 3 can you pick from 30 different Brawlers?",team3,'Does switching two teammates change the team?','C(30,3) = (30 × 29 × 28) ÷ 3!'],
  ['3v3','Both teams',"From 30 Brawlers, how many 3v3 matchups allow the same pick on opposite sides only?",team3**2n,'After your team picks, how many Brawlers can the opposing team still choose from?','C(30,3) × C(30,3) = 4,060 × 4,060'],
  ['5v5','Both teams',"From 30 Brawlers, how many 5v5 matchups allow the same pick on opposite sides only?",team5**2n,'Count the choices for one five-player team first.','C(30,5) × C(30,5) = 142,506 × 142,506'],
  ['3v3','Three different classes',"With 5 Brawlers in each of 6 classes, how many teams of 3 use three different classes?",M.combination(6,3)*125n,'How many sets of three classes can you choose? Each chosen class gives you five choices.','C(6,3) × 5 × 5 × 5 = 20 × 125'],
  ['Duels','Both battle orders',"From 30 Brawlers, how many pairs of three-fighter orders allow matching picks on opposite sides only?",duel3**2n,'For one player, how many choices remain after the first and second picks?','P(30,3)² = (30 × 29 × 28)² = 24,360²'],
  ['Ranked','Reaching Diamond','You are 371 points short of Diamond. Each match is independent with a 50% chance of a win and a 50% chance of a loss. Can any finite number of matches guarantee promotion?',null,'Could you still lose every match in the number you propose?','For every finite number n, the probability of n straight losses is (1/2)ⁿ > 0. No finite number of matches guarantees promotion.']
];
function lessonCards() {
  return lessons.map(([mode,topic],i) => `<a class="button" href="#q${i+1}">${i+1}. ${mode} · ${topic}</a>`).join('');
}
function rankedTree() {
  const paths = ['', 'W','L','WW','WL','LW','LL','WWW','WWL','WLW','WLL','LWW','LWL','LLW','LLL'];
  const point = i => {
    const level = Math.floor(Math.log2(i+1));
    return [(i+1-2**level+0.5)*640/2**level, 24+level*78];
  };
  const branches = paths.slice(1).map((path,j) => {
    const [x,y] = point(j+1);
    const [a,b] = point(Math.floor(j/2));
    return `<line x1="${a}" y1="${b}" x2="${x}" y2="${y}"/>`;
  }).join('');
  const nodes = paths.map((path,i) => {
    const [x,y] = point(i);
    return `<g role="button" tabindex="0" aria-label="${path||'Start'}" data-ranked-path="${path}"><rect x="${x-30}" y="${y-18}" width="60" height="36"/><text x="${x}" y="${y+5}" text-anchor="middle">${path||'Start'}</text></g>`;
  }).join('');
  return `<section class="panel"><h2>First three matches</h2><p>Each branch has probability ½. W = win · L = loss.</p><svg class="tree" viewBox="0 0 640 286" aria-label="Ranked match results">${branches}${nodes}</svg><p id="rankedReadout" role="status">Choose a path.</p><button type="button" id="anotherLoss">Follow one more loss</button></section>`;
}
function bindRankedTree() {
  let selected = '';
  function inspect(path) {
    selected = path;
    document.querySelectorAll('[data-ranked-path]').forEach(node => node.classList.toggle('active',node.dataset.rankedPath === path));
    const chance = path.length <= 12 ? '1/' + (2 ** path.length) : '(½)^' + path.length;
    const label = path.length > 12 ? path.slice(0,12)+'… ('+path.length+' matches)' : path;
    $('#rankedReadout').textContent = path ? label + ' · Path probability ' + chance + '. ' + (path.includes('W') ? '' : 'Still below Diamond after these losses.') : 'Start · 371 points short of Diamond.';
  }
  document.querySelectorAll('[data-ranked-path]').forEach(node => {
    node.onclick = () => inspect(node.dataset.rankedPath);
    node.onkeydown = event => {
      if (['Enter',' '].includes(event.key)) { event.preventDefault(); node.onclick(); }
    };
  });
  $('#anotherLoss').onclick = () => inspect(selected+'L');
}
const lessonDrafts = new Map();
const classNames = Object.keys(classRoster);
const lessonRoster = Object.entries(classRoster).flatMap(([category, players], group) =>
  players.map(name => {
    const existing = B.find(b => b.name === name);
    return {name, category, color: existing?.color || ['#57a9ed','#ae74ea','#54cba4','#e9914c','#ff737d','#e993c3'][group]};
  })
);

const fullRosterQuestions = new Set();

function warmupPattern(question, n, r) {
  if (question === 3) return '2 × 2 × 2 = 8 teams. With all 30, choose three classes first, then pick one of five from each.';
  const factors = Array.from({length:r}, (_,i) => n-i).join(' × ');
  if (question === 4) return `${factors} = ${M.permutation(n,r)} orders for one side. With 30, start at 30 and count each side independently.`;
  const count = M.combination(n,r);
  const next = question === 0 ? 'With 30, start the product at 30.' : 'With 30, count one team first. Multiply by the choices for the other side.';
  return `(${factors}) ÷ ${r}! = ${count} teams. Each team appears in ${r}! orders. ${next}`;
}

function lessonPicker(container, question, practice) {
  const size = question === 2 ? 5 : 3;
  const ordered = question === 4;
  const distinctClasses = question === 3;
  const sides = !practice && [1,2,4].includes(question) ? ['Your side','Opposing side'] : ['Your team'];
  const poolSize = practice ? (size === 5 ? 10 : 6) : 30;
  const players = lessonRoster.map((b,id) => ({b,id})).filter(({id}) => {
    if (!practice) return true;
    if (distinctClasses) return id < 15 && id % 5 < 2;
    return (id % 5) * 6 + Math.floor(id / 5) < poolSize;
  });
  const key = `${question}-${poolSize}`;
  if (!lessonDrafts.has(key)) {
    lessonDrafts.set(key, {teams: sides.map(() => []), side: 0, group: -1, saved: new Map()});
  }
  const draft = lessonDrafts.get(key);
  function renderPicker() {
    const current = draft.teams[draft.side];
    const group = classNames[draft.group];
    const complete = draft.teams.every(team => team.length === size);
    const panels = sides.map((side,index) => {
      const team = draft.teams[index];
      const slots = Array.from({length:size},(_,slot) => {
        const b = lessonRoster[team[slot]];
        const position = ordered ? ['1st','2nd','3rd'][slot] : '';
        if (!b) return `<span class="pick-slot empty" aria-label="Empty slot">${position || '＋'}</span>`;
        return `<span class="pick-slot"><button data-cut="${index},${slot}" title="Remove ${b.name}" aria-label="Remove ${b.name} from ${side}">${portrait(b)}<small>${position} ${b.name}</small></button>
          ${ordered && slot>0 ? `<button class="shift" data-move="${index},${slot}" aria-label="Move ${b.name} earlier">←</button>` : ''}</span>`;
      }).join('');
      return `<div><button data-side="${index}" aria-pressed="${draft.side===index}" class="${draft.side===index?'primary':''}">${side} · ${team.length}/${size}</button><div class="pick-slots">${slots}</div></div>`;
    }).join('');
    const tabs = ['All classes', ...classNames].map((c,j) => `<option value="${j-1}" ${j-1===draft.group?'selected':''}>${c}</option>`).join('');
    const cards = players.map(({b,id}) => {
      if (group && b.category !== group) return '';
      const picked = current.includes(id);
      const blocked = !picked && (current.length === size || (distinctClasses && current.some(n => lessonRoster[n].category === b.category)));
      return `<button class="brawler" style="--color:${b.color}" data-player="${id}" aria-pressed="${picked}" ${blocked?'disabled':''}>${portrait(b)}<strong>${b.name}</strong>${distinctClasses ? `<small>${b.category}</small>` : ''}</button>`;
    }).join('');
    container.innerHTML = `<div class="${sides.length===2?'split':'row'}">${panels}</div>
      <div class="toolbar"><strong role="status">${complete?'✓ Lineup saved':(sides.length===1?'Pick a Brawler':sides[draft.side]+' · Pick a Brawler')}</strong>${practice ? '' : `<select aria-label="Filter by class" data-filter>${tabs}</select>`}</div>
      <div class="pool pick-grid">${cards}</div>
      <div class="row"><button data-clear>Clear picks</button>
      <details><summary>Saved (${draft.saved.size})</summary><ol>${Array.from(draft.saved.values(),v=>'<li>'+v+'</li>').join('')}</ol></details></div>`;
  }
  container.onchange = event => {
    if (!event.target.matches('[data-filter]')) return;
    draft.group = Number(event.target.value);
    renderPicker();
    container.querySelector('[data-filter]').focus();
  };
  container.onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const d = button.dataset;
    const team = draft.teams[draft.side];
    if ('side' in d) draft.side = Number(d.side);
    else if ('player' in d) {
      const id = Number(d.player);
      const slot = team.indexOf(id);
      if (slot >= 0) team.splice(slot,1);
      else {
        team.push(id);
        const next = draft.teams.findIndex(t => t.length < size);
        if (team.length === size && next >= 0) draft.side = next;
        if (distinctClasses) draft.group = -1;
      }
    } else if ('cut' in d || 'move' in d) {
      const [side,slot] = (d.cut ?? d.move).split(',').map(Number);
      const list = draft.teams[side];
      if ('cut' in d) {list.splice(slot,1); draft.side = side;}
      else [list[slot-1],list[slot]] = [list[slot],list[slot-1]];
    } else if ('clear' in d) {
      draft.teams = sides.map(() => []);
      draft.side = 0;
      draft.group = -1;
    } else return;
    if (draft.teams.every(t => t.length === size)) {
      const key = draft.teams.map(ordered ? M.orderKey : M.teamKey).join('/');
      draft.saved.set(key,draft.teams.map(t => t.map(id=>lessonRoster[id].name).join(ordered?' → ':' + ')).join(' vs '));
    }
    const attr = Object.keys(d)[0];
    const scroll = container.querySelector('.pick-grid').scrollTop;
    renderPicker();
    container.querySelector('.pick-grid').scrollTop = scroll;
    (container.querySelector(`[data-${attr}="${d[attr]}"]:not(:disabled)`) || container.querySelector('[data-side].primary')).focus({preventScroll:true});
  };
  renderPicker();
}
function showLesson(i) {
  const practice = i < 5 && !fullRosterQuestions.has(i);
  const warmSize = i === 2 ? 10 : 6;
  const pickSize = i === 2 ? 5 : 3;
  const [mode,topic,question,result,hint,solution] = lessons[i];
  document.title = mode + ' · Brawl Math';
  app.innerHTML = `<a href="#">← Back to Brawl Math</a><h1 class="page-title">${mode} · ${topic}</h1>
    <style>
.pick-slots{display:flex;gap:4px;margin:8px 0}.pick-slot{position:relative;display:grid;place-items:center;min-width:0;width:min(18%,78px);min-height:53px;border:1px solid #606c85;border-radius:8px;background:#151d32}.pick-slot.empty{border-style:dashed;color:#bcc6dc}.pick-slot button{width:100%;min-height:0;padding:2px;display:grid;border:0;background:transparent}.pick-slot img,.pick-slot svg{height:36px;width:100%;object-fit:contain}.pick-slot small{font-size:10px}.pick-slot button.shift{position:absolute;top:0;left:0;background:#293653;width:24px}.pick-grid{grid-template-columns:repeat(auto-fill,minmax(80px,1fr));max-height:32vh;overflow-y:auto;padding:4px;gap:6px;margin:8px 0}.pick-grid .brawler{padding:4px}.pick-grid .brawler img,.pick-grid .brawler svg{height:46px;object-fit:contain}.pick-grid strong{font-size:13px}#lessonPicker .toolbar{margin:8px 0}#lessonPicker .split{gap:8px}@media(max-width:800px){#lessonPicker .split{grid-template-columns:1fr 1fr}.pick-slot small{overflow-wrap:anywhere}.pick-slots{flex-wrap:wrap}.pick-slot{width:30%}}
</style><section class="panel"><small>Question ${i+1} of 6</small>
    
    ${i < 5 ? `<div class="row" aria-label="Question stage">${[true,false].map(small =>
      `<button data-practice="${small}" aria-pressed="${practice===small}" class="${practice===small?'primary':''}">${small?'Warm-up · '+warmSize+' Brawlers':'Final · 30 Brawlers'}</button>`).join('')}</div>` : ''}
    <h2>${practice ? (i===3 ? 'Pick one Brawler from each of three classes.' : i===4 ? 'Pick a battle order of 3 from 6 Brawlers.' : `Pick a team of ${pickSize} from ${warmSize} Brawlers.`) : question}</h2>
    ${i===5?rankedTree():'<div id="lessonPicker"></div>'}${practice ? `<details><summary>See the counting pattern</summary><p>${warmupPattern(i,warmSize,pickSize)}</p></details><button class="primary" data-final>Try the 30-Brawler question →</button>` : `<form id="lessonAnswer"><label>Your answer ${result===null?'<select required><option value="">Choose an answer</option><option>371 matches</option><option>742 matches</option><option>No finite guarantee</option></select>':'<input required inputmode="numeric" autocomplete="off">'}</label><button>Check answer</button></form>
    <p id="lessonFeedback" role="status"></p><details><summary>Hint</summary><p>${hint}</p></details>
    <details><summary>Show solution</summary><p class="formula">${solution}${result===null?'':' = '+result.toLocaleString('en-US')}</p></details>`}</section>
    <nav class="row">${i?'<a class="button" href="#q'+i+'">← Previous</a>':''}<a class="button" href="${i<5?'#q'+(i+2):'#'}">${i<5?'Next question →':'Return to Brawl Math'}</a></nav>`;
  if (i === 5) bindRankedTree();
  else {
    lessonPicker($('#lessonPicker'),i,practice);
    function switchStage(small) {
      if (small) fullRosterQuestions.delete(i);
      else fullRosterQuestions.add(i);
      showLesson(i);
      document.querySelector('[data-practice][aria-pressed="true"]').focus();
    }
    document.querySelectorAll('[data-practice]').forEach(button => {
      button.onclick = () => switchStage(button.dataset.practice === 'true');
    });
    if (practice) {
      $('[data-final]').onclick = () => switchStage(false);
      return;
    }
  }
  $('#lessonAnswer').onsubmit = event => {
    event.preventDefault();
    const raw = event.currentTarget.elements[0].value.trim();
    const digits = raw.replaceAll(',','');
    const correct = result === null ? raw === 'No finite guarantee' :
      /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw) && BigInt(digits) === result;
    $('#lessonFeedback').textContent = correct ? 'Correct!' : 'Try again, or open the hint.';
  };
}
function lobby(){app.innerHTML=`<section class="hero"><div><div class="eyebrow">Permutation · Combination · Probability</div><h1>Brawl Math</h1><a class="button primary" href="#q1">Start question 1 →</a></div><div class="hero-art" aria-hidden="true">${[0,4,3].map(i=>`<div class="mini">${portrait(B[i])}<strong>${B[i].name}</strong></div>`).join('')}</div></section><section class="panel"><h2>Class questions</h2><nav class="row">${lessonCards()}</nav></section><details><summary>Explore the practice arenas</summary><div class="section-title"><h2>Choose your arena</h2><span class="eyebrow">5 MODULES · EXPLORE FIRST</span></div><section class="grid">${modules.map(([id,icon,name,tag,desc,accent,tint])=>`<a class="module" href="#${id}" style="--accent:${accent};--tint:${tint}"><span class="icon" aria-hidden="true">${icon}</span><div class="tag">${tag}</div><h3>${name}</h3><p>${desc}</p></a>`).join('')}</section><section class="feature"><div><div class="eyebrow">THE BIG QUESTION</div><h2>Same Brawlers. Different possibilities.</h2><p>What changes when you swap two Brawlers?</p></div><a class="button" href="#compare">Compare both modes →</a></section></details>`;}
function render(){document.title=(state.page?state.page[0].toUpperCase()+state.page.slice(1)+' · ':'')+'Brawl Math';document.body.classList.toggle('no-animation',!state.animations);if(/^q[1-6]$/.test(state.page)){showLesson(Number(state.page[1])-1);return;}if(!state.page){lobby();return;}const title=modules.find(m=>m[0]===state.page)?.[2]||'Permutation vs Combination';app.innerHTML=`<a href="#">← Back to Brawl Math</a><h1 class="page-title">${title}</h1><div class="toolbar"><div class="modes" aria-label="Learning mode">${['explore','challenge','teacher'].map(m=>`<button data-mode="${m}" aria-pressed="${state.mode===m}">${m[0].toUpperCase()+m.slice(1)} Mode</button>`).join('')}</div><div class="row">${btn('reset','Reset activity')}${btn('fullscreen','⛶ Full screen')}</div></div>${state.mode==='teacher'?teacher():''}<div id="content"></div>${state.mode==='challenge'?challenge():''}<div id="message" role="status" aria-live="polite"></div>`;$('#content').innerHTML=['team','duel','compare'].includes(state.page)?builder():state.page==='draft'?draft():state.page==='showdown'?showdown():knockoutView();bind();}
function teacher(){return `<section class="panel teacher"><h2>Teacher controls</h2><div class="row">${['team','duel','compare','draft'].includes(state.page)?`<label>Available Brawlers <input id="poolSize" type="number" min="3" max="12" value="${state.n}"></label>`:''}<label>Question difficulty<select id="difficulty"><option value="standard" ${state.difficulty==='standard'?'selected':''}>Standard</option><option value="stretch" ${state.difficulty==='stretch'?'selected':''}>Stretch</option></select></label><label>Formulas<input id="formulaToggle" type="checkbox" ${state.reveal?'checked':''}></label><label>Answers<input id="answerToggle" type="checkbox" ${state.answers?'checked':''}></label><label>Animations<input id="animationToggle" type="checkbox" ${state.animations?'checked':''}></label></div></section>`;}
function pool(banned=[],required=[]){return `<div class="pool" aria-label="Brawler selection">${B.slice(0,state.n).map(b=>`<button class="brawler ${banned.includes(b.id)?'banned':''}" style="--color:${b.color}" data-pick="${b.id}" aria-pressed="${state.selected.includes(b.id)}" ${banned.includes(b.id)?'disabled':''}>${portrait(b)}<strong>${b.name}</strong><small>${b.category}</small>${banned.includes(b.id)?'<span class="flag">BANNED</span>':required.includes(b.id)?'<span class="flag">REQUIRED</span>':''}</button>`).join('')}</div>`;}
function slots(ordered=true){return `<div class="slots">${[0,1,2].map((_,i)=>`<div class="slot" data-slot="${i}" draggable="${state.selected[i]!==undefined}"><small>${ordered?['1st','2nd','3rd'][i]:'TEAM MEMBER'}</small>${state.selected[i]===undefined?'<p>Choose a Brawler</p>':`${portrait(B[state.selected[i]])}<strong>${B[state.selected[i]].name}</strong><div><button data-left="${i}" aria-label="Move ${B[state.selected[i]].name} to previous slot">↔ Swap</button><button data-remove="${i}" aria-label="Remove ${B[state.selected[i]].name}">×</button></div>`}</div>`).join('')}</div>`;}
function reveal(content){return `${btn('reveal',state.reveal?'Hide Explanation':'Reveal Explanation')}${state.reveal?`<section class="panel explanation">${content}</section>`:''}`;}
function discoveryList(duel, comparison) {
  const parts = [];
  if (!duel) {
    const teams = M.combinations(B.slice(0,state.n).map(b => b.id),3);
    const current = state.selected.length === 3;
    parts.push('<h3>' + state.teams.size + ' unique teams</h3>');
    if (current) parts.push('<p class="notice">Selected team · ' + (state.teams.has(M.teamKey(state.selected)) ? '✓ Saved' : 'Not saved yet') + '</p>');
    for (const saved of [false,true]) {
      const rows = teams.filter(team => state.teams.has(M.teamKey(team)) === saved);
      parts.push('<details><summary>' + (saved ? 'View saved teams' : 'Find an unsaved team') + '</summary><ul>' +
        rows.map(team => '<li>' + names(team) + '</li>').join('') + '</ul>' +
        (rows.length ? '' : saved ? 'No teams saved yet.' : 'Every team is saved.') + '</details>');
    }
  }
  if (duel || comparison) {
    parts.push('<h3>' + state.orders.size + ' unique battle orders</h3>');
    if (state.selected.length === 3) {
      const team = [...state.selected].sort((a,b)=>a-b);
      parts.push('<details><summary>Check orders for ' + names(team) + '</summary><ul>' +
        M.arrangements(team).map(order => '<li>' + orderNames(order) + ' · ' +
          (state.orders.has(M.orderKey(order)) ? '✓ Saved' : 'Not saved yet') + '</li>').join('') + '</ul></details>');
    }
  }
  return parts.join('');
}
function builder(){const comparison=state.page==='compare',duel=state.page==='duel';return `<section class="panel"><h2>Choose 3 different Brawlers <small>· ${state.n} available</small></h2><p class="muted">Click a card to select or remove it. Swap buttons, or drag one occupied slot onto another, to change the order.</p>${pool()}${comparison?'':slots(duel)}${comparison?`<div class="split"><section><h3>✦ Team Builder <small>Order does not matter</small></h3>${slots(false)}<div class="notice">Team identity: ${state.selected.length===3?names([...state.selected].sort((a,b)=>a-b)):'Choose three Brawlers'}</div></section><section><h3>⚔ Duel Arena <small>Order matters</small></h3>${slots()}<div class="notice">Battle order: ${state.selected.length===3?orderNames(state.selected):'Choose three Brawlers'}</div></section></div>`:''}<div class="row">${btn('save',comparison?'Save team & battle order':duel?'Save battle order':'Save team','primary')}${duel||comparison?btn('allOrders','Explore these 3 in all six orders'):''}${btn('clear','Clear selection')}</div></section><section class="panel"><h2>Your discoveries</h2>${discoveryList(duel,comparison)}<div id="allOrdersPanel"></div></section><p class="notice">${duel?'Keep the same three Brawlers. Which battle order can you save next?':comparison?'Swap the first two Brawlers. Did the team change? Did the battle order change?':'Swap two Brawlers. Have you made a new team?'}</p>${reveal(`<div class="formula">${notation(state.n,3,'C')} = ${state.n}! / [3!(${state.n} − 3)!] = ${M.combination(state.n,3)}<br>${notation(state.n,3,'P')} = ${state.n}! / (${state.n} − 3)!<br>= ${state.n} × ${state.n-1} × ${state.n-2} = ${M.permutation(state.n,3)}<br>${notation(state.n,3,'P')} = ${notation(state.n,3,'C')} × 3!<br>${M.permutation(state.n,3)} = ${M.combination(state.n,3)} × 6</div><p>The same three Brawlers have 3 × 2 × 1 = 6 battle orders. All six share one team identity. Choosing the first fighter leaves one fewer choice for the next slot.</p><div class="row">${[state.n,state.n-1,state.n-2].map((v,i)=>btn('choice'+i,`${['1st','2nd','3rd'][i]} slot: ${v} choices`)).join('')}</div><p id="choicesInfo" role="status"></p>`)}`;}
function draftRules(){if(state.rule==='ban')return {banned:state.banned};if(state.rule==='required')return {required:[state.required]};if(state.rule==='incompatible')return {incompatible:[state.pair]};if(state.rule==='category')return {categories:state.categories};return {position:{id:state.required,index:state.position==='last'?state.size-1:0}};}
function draftCount(){return M.countRestricted(B.slice(0,state.n),state.size,draftRules(),state.rule==='position');}
function options(value){return B.slice(0,state.n).map(b=>`<option value="${b.id}" ${value===b.id?'selected':''}>${b.name}</option>`).join('');}
function draft(){const rules=draftRules(),ordered=state.rule==='position';return `<p class="notice">Simplified mathematical model — this is not the official Ranked system.</p><section class="panel"><h2>Set the draft</h2><div class="row"><label>Restriction<select id="rule">${[['ban','Banned characters'],['required','Compulsory character'],['incompatible','Incompatible characters'],['category','Exactly 1 Tank + 1 Support + 1 Damage Dealer'],['position','Position restriction']].map(([v,t])=>`<option value="${v}" ${v===state.rule?'selected':''}>${t}</option>`).join('')}</select></label><label>Team size<input id="teamSize" type="number" min="1" max="${ordered?Math.min(state.n,5):state.n}" value="${state.size}" ${state.rule==='category'?'disabled':''}></label>${state.rule==='ban'?`<label>Number banned<input id="banCount" type="number" min="0" max="${state.n}" value="${state.banned.length}"></label>`:''}${['required','position'].includes(state.rule)?`<label>Specified Brawler<select id="required">${options(state.required)}</select></label>`:''}${state.rule==='position'?`<label>Position<select id="position"><option value="0" ${state.position===0?'selected':''}>First</option><option value="last" ${state.position==='last'?'selected':''}>Last</option></select></label>`:''}${state.rule==='incompatible'?`<label>First incompatible<select id="pairA">${options(state.pair[0])}</select></label><label>Second incompatible<select id="pairB">${options(state.pair[1])}</select></label>`:''}</div>${state.rule==='ban'?`<p class="muted">Select individual bans (the count above fills bans from the start of the pool).</p><div class="row">${B.slice(0,state.n).map(b=>`<label>${b.name}<input type="checkbox" data-ban="${b.id}" ${state.banned.includes(b.id)?'checked':''}></label>`).join('')}</div>`:''}${state.rule==='category'?`<div class="row">${Object.entries(state.categories).map(([c,n])=>`<label>${c}<input data-category="${c}" type="number" min="0" max="${state.n}" value="${n}"></label>`).join('')}</div><p class="muted">Team size equals the sum of the category requirements. Controllers are excluded from this preset.</p>`:''}<p>Choose ${state.size} Brawlers${ordered?' in battle order (click order determines position)':''}.</p>${pool(rules.banned||[],rules.required||[])}<p class="team">${names(state.selected)||'Your draft is empty'}</p><div class="row">${btn('validate','Validate selection','primary')}${btn('clear','Clear selection')}</div></section>${reveal(`<h3>Count the valid ${ordered?'battle orders':'teams'}</h3><div class="formula">${draftCount()} possible</div>${draftSolution()}<p>Verification: enumerate every ${ordered?'ordered selection':'unique team'} and retain only those satisfying the restriction. Impossible restrictions give zero.</p>`)}`;}
function draftSolution(){const n=state.n,r=state.size,b=state.banned.length;switch(state.rule){case'ban':return `<p>Remove the ${b} banned Brawlers. Choose ${r} from ${n-b}.</p><div class="formula">C(${n-b}, ${r}) = ${draftCount()}</div>`;case'required':return `<p>Reserve one place for ${B[state.required].name}. Choose the other ${r-1} from ${n-1}.</p><div class="formula">C(${n-1}, ${r-1}) = ${draftCount()}</div>`;case'incompatible':return `<p>Complementary counting: all teams minus those containing both incompatible Brawlers.</p><div class="formula">C(${n}, ${r}) − ${r<2?'0':`C(${n-2}, ${r-2})`} = ${draftCount()}</div><p>Direct counting: neither, only ${B[state.pair[0]].name}, or only ${B[state.pair[1]].name}: C(${n-2}, ${r}) + 2C(${n-2}, ${r-1}) (out-of-range choices contribute zero).</p>`;case'category':return `<p>Choose the required number from each category, then multiply the independent category choices.</p><div class="formula">${Object.entries(state.categories).map(([c,r])=>`C(${B.slice(0,n).filter(b=>b.category===c).length}, ${r})`).join(' × ')} = ${draftCount()}</div>`;default:return `<p>Fix ${B[state.required].name} in the ${state.position==='last'?'last':'first'} slot. Fill the remaining slots in order.</p><div class="formula">P(${n-1}, ${r-1}) = ${draftCount()}</div>`;}}
function graph(theory){const pts=state.points;const line=pts.map(([x,y])=>`${50+600*x/Math.max(state.trial,1)},${180-150*y}`).join(' ');return `<svg class="chart" viewBox="0 0 700 230" role="img" aria-label="Experimental probability against cumulative trials; dashed line is theoretical probability"><path d="M50 25V180H655" stroke="#657899" fill="none"/><text x="15" y="35">1.0</text><text x="25" y="184">0</text><text x="50" y="205">0 trials</text><text x="560" y="205">${state.trial} trials</text><path d="M50 ${180-150*theory}H650" stroke="#ffda71" stroke-dasharray="7 5"/><polyline points="${line}" fill="none" stroke="#80dfba" stroke-width="3"/><text x="70" y="222">Green: experiment · Gold dashed: theory</text></svg>`;}
function simPanel(theory){const exp=state.trial?state.success/state.trial:null;return `<section class="panel"><h2>Experiment with chance</h2><div class="row">${[1,10,100,1000,10000].map(n=>`<button data-run="${n}" ${state.busy?'disabled':''}>Run ${n.toLocaleString()} ${state.page==='knockout'?'matches':'matches'}</button>`).join('')}${btn('resetSim','Reset experiment')}</div><p class="muted">${state.busy?'Simulating…':'Each run adds to the cumulative experiment.'}</p><div class="stats"><div class="stat">Trials<b>${state.trial.toLocaleString()}</b></div><div class="stat">Successes<b>${state.success.toLocaleString()}</b></div><div class="stat">Experimental<b>${exp===null?'—':M.probabilityText(M.experimental(state.success,state.trial))}</b></div><div class="stat">Theoretical<b>${state.reveal?(theory*100).toFixed(2)+'%':'Hidden'}</b></div><div class="stat">Absolute difference<b>${state.reveal&&exp!==null?(100*Math.abs(exp-theory)).toFixed(2)+' pp':'—'}</b></div></div>${state.reveal?graph(theory):'<p class="muted">Reveal Explanation to compare the experiment with the theoretical graph.</p>'}</section>`;}
function showdown(){const f=M.showdownProbability(state.event),theory=Number(f.n)/Number(f.d);return `<p class="notice">Mathematical simulation: all 10! rankings are equally likely. This does not predict actual game performance.</p><section class="panel"><h2>Solo arena · 10 players</h2><div class="pool">${B.slice(0,10).map(b=>`<div class="brawler" style="--color:${b.color}">${portrait(b)}<strong>${b.name}</strong></div>`).join('')}</div><label>Investigate an event<select id="event">${M.showdownEvents.map((v,i)=>`<option value="${i}" ${i===state.event?'selected':''}>${v}</option>`).join('')}</select></label><div id="elimination" role="status"></div>${state.ranking.length?`<h3>Last match · top three</h3><div class="podium">${state.ranking.slice(0,3).map((id,i)=>`<div><b>${['1st','2nd','3rd'][i]}</b><p>${B[id].name}</p></div>`).join('')}</div><div class="ranking">${state.ranking.map((id,i)=>`<span>${i+1}. ${B[id].name}</span>`).join('')}</div><p class="muted">Elimination order: ${[...state.ranking].reverse().slice(0,9).map(id=>B[id].name).join(' → ')}</p>`:''}</section>${simPanel(theory)}${reveal(`<div class="formula">10! = ${M.factorial(10)} rankings<br>P(10,3) = ${M.permutation(10,3)} top-three orders<br>P(${M.showdownEvents[state.event]}) = ${M.probabilityText(f)}</div><p>${['Shelly has one of ten equally likely first-place positions.','Three of the ten equally likely positions are in the top three.','Fix Shelly and Colt in the top-three set. Choose the third player from eight: C(8,1) / C(10,3) = 8/120 = 1/15.','Use complementary counting: 1 − C(8,3)/C(10,3) = 1 − 56/120 = 8/15.'][state.event]}</p>`)}`;}
const terminal=['WW','WLW','LWW','LL','WLL','LWL'];
function tree(){const nodes=[['',350,20],['W',190,100],['L',510,100],['WW',70,195],['WL',270,195],['LW',430,195],['LL',630,195],['WLW',210,300],['WLL',320,300],['LWW',400,300],['LWL',510,300]];return `<svg class="tree" viewBox="0 0 700 350" aria-label="Best-of-three probability tree">${nodes.slice(1).map(([path,x,y])=>{const parent=nodes.find(n=>n[0]===path.slice(0,-1));return `<line style="${terminal.includes(path)?`stroke:${path.split('W').length-1===2?'#78e6b2':'#ff9caa'}`:''}" x1="${parent[1]}" y1="${parent[2]+10}" x2="${x}" y2="${y-10}"/>`;}).join('')}${nodes.map(([path,x,y])=>`<g role="button" tabindex="0" data-path="${path}" aria-label="${path||'Start'} branch" class="${state.path===path?'active':''}"><rect x="${x-35}" y="${y-17}" width="70" height="36"/><text text-anchor="middle" x="${x}" y="${y+5}" class="${terminal.includes(path)?path.split('W').length-1===2?'win':'loss':''}">${path||'Start'}</text></g>`).join('')}</svg>`;}
function pathProbability(path){const w=[...path].filter(c=>c==='W').length,l=path.length-w;return M.probability(BigInt(state.p)**BigInt(w)*BigInt(100-state.p)**BigInt(l),100n**BigInt(path.length));}
function knockoutView(){const p=state.p/100,f=M.probability(BigInt(state.p)**2n*BigInt(300-2*state.p),1000000n);return `<p class="notice">Independent rounds · constant win probability · no draws · stop as soon as either team wins twice.</p><section class="panel"><h2>Best of three</h2><label>Round win probability: ${state.p}%<input id="roundP" type="range" min="0" max="100" step="1" value="${state.p}"></label>${tree()}<p id="branchInfo" class="notice">${state.path?`${state.path}: ${state.reveal?'path probability '+M.probabilityText(pathProbability(state.path))+' · last branch '+state.path.slice(-1)+': '+M.probabilityText(M.probability(state.path.endsWith('W')?state.p:100-state.p,100)):'Reveal Explanation to inspect the path probability.'}`:'Click a branch or use Tab and Enter to inspect a path.'}</p><div class="paths">${terminal.map(path=>`<button data-path="${path}" class="${path.split('W').length-1===2?'good':'bad'}">${path} ${state.reveal?'· '+M.probabilityText(pathProbability(path)):''}</button>`).join('')}</div></section>${simPanel(M.knockoutProbability(p))}${reveal(`<div class="formula">P(win) = p² + 2p²(1 − p)<br>= ${M.probabilityText(f)}</div><p>Winning paths: WW, WLW, LWW. Add their probabilities: p² + p(1 − p)p + (1 − p)p². The three losing paths are LL, WLL and LWL; the six terminal probabilities sum to 1.</p><p>Single round: ${state.p}%. Best of three: ${(100*M.knockoutProbability(p)).toFixed(2)}%.</p><div class="formula">P(best of three) − p = p(1 − p)(2p − 1)</div><p>For 0.5 &lt; p &lt; 1 the difference is positive; at p = 0, 0.5 or 1 there is no change. For 0 &lt; p &lt; 0.5 a best-of-three match reduces the chance of winning.</p>`)}`;}
function makeQuestion(){const n=state.n,r=state.difficulty==='stretch'?Math.min(4,n):3;const pick=M.randomInt;let q;if(state.page==='team')q={text:`Choose a team of ${r} from ${n} Brawlers. How many teams?`,answer:Number(M.combination(n,r)),hint:'Does rearranging the same members make a new team?',solution:`C(${n},${r}) = ${n}! / [${r}!(${n-r})!] = ${M.combination(n,r)}`};else if(state.page==='duel')q={text:`Choose ${r} different Brawlers from ${n} and arrange them in battle order. How many orders?`,answer:Number(M.permutation(n,r)),hint:'Multiply the choices for successive slots.',solution:`P(${n},${r}) = ${n}! / (${n-r})! = ${M.permutation(n,r)}`};else if(state.page==='compare')q={text:`A team contains ${r} Brawlers. How many battle orders share this one team?`,answer:Number(M.factorial(r)),hint:'Arrange all selected members.',solution:`${r}! = ${M.factorial(r)}. P(n,r) = C(n,r) × r!`};else if(state.page==='draft')q={text:`With the current draft restrictions, how many valid ${state.rule==='position'?'battle orders':'teams'} of ${state.size} can be formed?`,answer:Number(draftCount()),hint:'Separate allowed choices; reserve compulsory places or subtract forbidden teams.',solution:draftSolution(),html:true};else if(state.page==='showdown'&&pick(3)===0){const top=pick(2)===0;q={text:top?'How many ordered top-three finishes are possible among ten players?':'How many complete final rankings are possible among ten players?',answer:Number(top?M.permutation(10,3):M.factorial(10)),hint:'Every occupied position removes one choice for the next position.',solution:top?'10 × 9 × 8 = 720':'10! = 3,628,800'};}else if(state.page==='showdown'){const e=state.difficulty==='stretch'?2+pick(2):pick(4),f=M.showdownProbability(e);q={text:`What is the probability of: ${M.showdownEvents[e]}?`,answer:Number(f.n)/Number(f.d),hint:e>=2?'Count top-three sets or use the complementary event.':'Count the favourable positions out of ten.',solution:`${M.probabilityText(f)}. There are C(10,3) = 120 equally likely top-three sets.`};}else{const p=state.p/100;q={text:`The round win probability is ${state.p}%. What is the probability of winning a best-of-three match?`,answer:M.knockoutProbability(p),hint:'Add the three disjoint winning paths: WW, WLW and LWW.',solution:`p² + 2p²(1 − p) = ${M.probabilityText(M.probability(BigInt(state.p)**2n*BigInt(300-2*state.p),1000000n))}`};}state.question=q;}
function challenge(){if(!state.question)makeQuestion();const q=state.question;return `<section class="panel"><h2>Challenge</h2><p style="font-size:22px">${q.text}</p><form id="answerForm"><label>Your answer (integer, decimal, fraction or %)<input id="answer" autocomplete="off" inputmode="text" required></label><button class="primary">Check answer</button></form><p id="feedback" role="status"></p><div class="row">${btn('hint','Hint')}${btn('solution','Step-by-step solution')}${btn('nextQuestion','Next Question →')}</div><p id="hintText" hidden>${q.hint}</p><div id="solutionText" ${state.answers?'':'hidden'}>${q.html?q.solution:`<p class="formula">${q.solution}</p>`}</div></section>`;}
function message(t){$('#message').innerHTML=`<p class="notice">${t}</p>`;}
function clearSim(){state.trial=0;state.success=0;state.points=[];state.ranking=[];}
let runToken=0;
async function run(count){if(state.busy)return;state.busy=true;const token=++runToken;render();const rankingPool=Array.from({length:10},(_,i)=>i);let last;for(let offset=0;offset<count;offset+=100){if(token!==runToken)return;for(let i=offset;i<Math.min(count,offset+100);i++){let success;if(state.page==='showdown'){last=M.shuffle(rankingPool);success=M.showdownSuccess(last,state.event);}else success=M.knockout(state.p/100).win;state.trial++;if(success)state.success++;if(state.trial<=10||state.trial%Math.max(1,Math.floor((state.trial+count)/150))===0)state.points.push([state.trial,state.success/state.trial]);}await new Promise(resolve=>setTimeout(resolve,0));}state.points.push([state.trial,state.success/state.trial]);if(state.points.length>300)state.points=state.points.filter((_,i)=>i%Math.ceil(state.points.length/300)===0);if(last)state.ranking=last;if(last&&count===1&&state.animations){for(let i=9;i>=1;i--){if(token!==runToken)return;$('#elimination').textContent=`Eliminated: ${B[last[i]].name} · ${i+1}th place`;await new Promise(resolve=>setTimeout(resolve,130));}}if(token!==runToken)return;state.busy=false;render();}
function bind(){document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{state.mode=el.dataset.mode;state.question=null;render();});document.querySelectorAll('[data-ban]').forEach(el=>el.onchange=()=>{const id=Number(el.dataset.ban);state.banned=el.checked?[...state.banned,id]:state.banned.filter(v=>v!==id);state.selected=state.selected.filter(v=>!state.banned.includes(v));state.question=null;render();});document.querySelectorAll('[data-category]').forEach(el=>el.onchange=()=>{const v=Number(el.value),total=Object.entries(state.categories).reduce((sum,[c,n])=>sum+(c===el.dataset.category?v:n),0);if(!Number.isInteger(v)||v<0||total<1||total>state.n){message('Category requirements must total between 1 and the pool size.');el.value=state.categories[el.dataset.category];return;}state.categories[el.dataset.category]=v;state.size=total;state.selected=[];state.question=null;render();});const on=(id,event,fn)=>{const el=$('#'+id);if(el)el.addEventListener(event,fn);};on('reset','click',()=>{runToken++;state.busy=false;state.selected=[];state.teams.clear();state.orders.clear();state.reveal=false;state.question=null;state.path='';clearSim();render();});on('fullscreen','click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{message('Full-screen mode is unavailable in this browser.');}});on('poolSize','change',e=>{const n=Number(e.target.value);if(!Number.isInteger(n)||n<3||n>12){e.target.value=state.n;message('Choose an integer from 3 to 12.');return;}state.n=n;state.size=Math.min(state.size,n);state.categories={Tank:1,Support:1,'Damage Dealer':1};if(state.rule==='category')state.size=3;state.selected=[];state.teams.clear();state.orders.clear();state.banned=state.banned.filter(i=>i<n);state.required=0;state.pair=[1,Math.min(5,n-1)];state.question=null;render();});on('difficulty','change',e=>{state.difficulty=e.target.value;state.question=null;render();});on('formulaToggle','change',e=>{state.reveal=e.target.checked;render();});on('answerToggle','change',e=>{state.answers=e.target.checked;render();});on('animationToggle','change',e=>{state.animations=e.target.checked;render();});on('reveal','click',()=>{state.reveal=!state.reveal;render();});on('clear','click',()=>{state.selected=[];render();});
document.querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>{const id=Number(el.dataset.pick),max=state.page==='draft'?state.size:3;if(state.selected.includes(id))state.selected=state.selected.filter(v=>v!==id);else if(state.selected.length<max)state.selected.push(id);else{message(`Select at most ${max} Brawlers. Remove one first.`);return;}render();});
const swap=(i,j)=>{if(state.selected[i]===undefined||state.selected[j]===undefined)return;[state.selected[i],state.selected[j]]=[state.selected[j],state.selected[i]];render();};document.querySelectorAll('[data-left]').forEach(el=>el.onclick=()=>swap(Number(el.dataset.left),(Number(el.dataset.left)+1)%state.selected.length));document.querySelectorAll('[data-remove]').forEach(el=>el.onclick=()=>{state.selected.splice(Number(el.dataset.remove),1);render();});document.querySelectorAll('[data-slot]').forEach(el=>{el.ondragstart=e=>e.dataTransfer.setData('text/plain',el.dataset.slot);el.ondragover=e=>e.preventDefault();el.ondrop=e=>{e.preventDefault();const raw=e.dataTransfer.getData('text/plain');if(/^[012]$/.test(raw))swap(Number(raw),Number(el.dataset.slot));};});on('save','click',()=>{if(state.selected.length!==3){message('Select three different Brawlers first.');return;}const t=M.teamKey(state.selected),o=M.orderKey(state.selected),oldT=state.teams.has(t),oldO=state.orders.has(o);if(state.page!=='duel')state.teams.set(t,[...state.selected].sort((a,b)=>a-b));if(state.page!=='team')state.orders.set(o,[...state.selected]);render();message(state.page==='team'?(oldT?'Duplicate team — same members, even in another order.':'New team discovered!'):state.page==='duel'?(oldO?'This battle order is already saved.':'New battle order discovered!'):`${oldT?'Same combination':'New combination'} · ${oldO?'same permutation':'new permutation'}.`);});on('allOrders','click',()=>{if(state.selected.length!==3){message('Select three Brawlers first.');return;}$('#allOrdersPanel').innerHTML=`<h3>One team · six battle orders</h3>${M.arrangements(state.selected).map(t=>`<button data-arrange="${t.join(',')}" class="team">${orderNames(t)}</button>`).join('')}<p class="muted">Click an order to try it, then save it to your discoveries.</p>`;document.querySelectorAll('[data-arrange]').forEach(el=>el.onclick=()=>{state.selected=el.dataset.arrange.split(',').map(Number);render();});});[0,1,2].forEach(i=>on('choice'+i,'click',()=>{$('#choicesInfo').className='choice-feedback';$('#choicesInfo').textContent=`After ${i} Brawler${i===1?'':'s'} already chosen, ${state.n-i} remain for slot ${i+1}.`; }));
on('rule','change',e=>{state.rule=e.target.value;state.size=state.rule==='category'?Object.values(state.categories).reduce((a,b)=>a+b,0):Math.min(state.size,state.rule==='position'?5:state.n);state.selected=[];state.question=null;render();});on('teamSize','change',e=>{const v=Number(e.target.value),max=state.rule==='position'?Math.min(state.n,5):state.n;if(!Number.isInteger(v)||v<1||v>max){e.target.value=state.size;message(`Choose an integer from 1 to ${max}.`);return;}state.size=v;state.selected=[];state.question=null;render();});on('banCount','change',e=>{const v=Number(e.target.value);if(!Number.isInteger(v)||v<0||v>state.n){e.target.value=state.banned.length;message('Invalid number of bans.');return;}state.banned=Array.from({length:v},(_,i)=>i);state.selected=[];state.question=null;render();});on('required','change',e=>{state.required=Number(e.target.value);state.question=null;render();});['pairA','pairB'].forEach((id,i)=>on(id,'change',e=>{const v=Number(e.target.value);if(v===state.pair[1-i]){message('Choose two different incompatible Brawlers.');e.target.value=state.pair[i];return;}state.pair[i]=v;state.question=null;render();}));on('position','change',e=>{state.position=e.target.value==='last'?'last':0;state.question=null;render();});on('validate','click',()=>message(state.selected.length!==state.size?`Choose exactly ${state.size} Brawlers.`:M.validTeam(state.selected.map(i=>B[i]),draftRules())?'Valid draft! All restrictions are satisfied.':'This draft does not satisfy the restriction. Review the required members, categories or positions.'));
on('event','change',e=>{runToken++;state.busy=false;state.event=Number(e.target.value);clearSim();render();});on('roundP','input',e=>{runToken++;state.busy=false;state.p=Number(e.target.value);state.question=null;clearSim();render();});on('resetSim','click',()=>{runToken++;state.busy=false;clearSim();render();});document.querySelectorAll('[data-run]').forEach(el=>el.onclick=()=>run(Number(el.dataset.run)));document.querySelectorAll('[data-path]').forEach(el=>{const select=()=>{state.path=el.dataset.path;render();};el.onclick=select;el.onkeydown=e=>{if(el.tagName.toLowerCase()==='g'&&['Enter',' '].includes(e.key)){e.preventDefault();select();}};});on('answerForm','submit',e=>{e.preventDefault();const value=M.numericalAnswer($('#answer').value);$('#feedback').textContent=Number.isFinite(value)&&Math.abs(value-state.question.answer)<1e-9?'Correct!':Number.isFinite(value)?'Try again. Use the hint to review your counting.':'Enter a valid number, fraction or percentage.';});on('hint','click',()=>$('#hintText').hidden=!$('#hintText').hidden);on('solution','click',()=>$('#solutionText').hidden=!$('#solutionText').hidden);on('nextQuestion','click',()=>{if(state.page==='draft'){state.n=state.difficulty==='stretch'?10+M.randomInt(3):6+M.randomInt(4);state.rule=['ban','required','incompatible','category','position'][M.randomInt(5)];state.banned=[M.randomInt(state.n)];state.required=M.randomInt(state.n);state.pair=M.shuffle(Array.from({length:state.n},(_,i)=>i)).slice(0,2);state.categories={Tank:1,Support:1,'Damage Dealer':1};state.size=3;state.selected=[];state.teams.clear();state.orders.clear();}else if(['team','duel','compare'].includes(state.page)){state.n=state.difficulty==='stretch'?8+M.randomInt(5):4+M.randomInt(5);state.selected=[];state.teams.clear();state.orders.clear();}else if(state.page==='knockout'){state.p=10+M.randomInt(81);clearSim();}state.question=null;render();});}
function navigate(){runToken++;state.busy=false;const page=location.hash.slice(1);state.page=/^q[1-6]$/.test(page)?page:[...modules.map(m=>m[0]),'compare'].includes(page)?page:'';state.mode='explore';state.question=null;state.reveal=false;state.answers=false;state.selected=[];clearSim();render();window.scrollTo(0,0);}window.addEventListener('hashchange',navigate);navigate();
