const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const elements = {};
const el = id => elements[id] ||= {value:'', style:{}};
let inputs = [];
const writes = [], alerts = [];
const ctx = vm.createContext({
    state:{members:[{id:1,name:'Laura'},{id:2,name:'<b>Sylvain</b>'},{id:3,name:'Invité',isGuest:true}], tournaments:[]},
    document:{getElementById:el, querySelectorAll:() => inputs},
    requireAdmin:() => true, openModal() {}, closeModal() {}, dayLabel:() => '', alert:m => alerts.push(m),
    db:{ref:path => ({set:data => {writes.push({path,data}); return Promise.resolve();}})}
});
const slice = (a, b) => vm.runInContext(html.slice(html.indexOf(a), html.indexOf(b)), ctx);
slice('        function escapeText(', '        function tournamentSchedule(');
slice('        function competitionPath(', '        function isTournamentArchived(');
slice('        function updateResultsSystem(', '        function openTeamModal(');
const t = {id:'mcm', name:'Bazar au MCM', date:'2026-11-22', format:'Doublette', statuses:{2:'registered'},
    teams:{a:{playerIds:['1'], results:{phase:'Vainqueur'}}}};
ctx.state.tournaments = [t];
ctx.openResultsModal('mcm');
const markup = el('res-bazar-players').innerHTML;
assert(markup.indexOf('Sylvain') < markup.indexOf('Laura'), 'registered first');
assert(!markup.includes('Invité') && !markup.includes('<b>'));
el('res-tournament-id').value = 'mcm'; el('res-system').value = 'bazar';
const save = () => ctx.saveResults({preventDefault() {}});
inputs = [{value:'', dataset:{playerId:'1'}}]; save();
inputs = [{value:'1.5', dataset:{playerId:'1'}}]; save();
assert.equal(writes.length, 0); assert.equal(alerts.length, 2);
inputs = [{value:'4', dataset:{playerId:'1'}}, {value:'1', dataset:{playerId:'2'}}, {value:'', dataset:{playerId:'3'}}]; save();
assert.equal(writes[0].path, 'tournaments/mcm/results');
t.results = JSON.parse(JSON.stringify(writes[0].data));
assert.equal(t.results.system, 'bazar'); assert.equal(t.results.phase, 'Classement final');
assert.equal(ctx.bazarRanking(t.results).map(e => e.playerId).join(), '2,1');
let stats = ctx.playerPerformance(1, ctx.state.tournaments);
assert.equal(stats.records.length, 1, 'team result not double counted');
assert.equal(stats.records[0].rank, 4); assert.equal(stats.records[0].podium, false);
assert.equal(ctx.playerPerformance(2, ctx.state.tournaments).records[0].winner, true);
assert.equal(ctx.playerPerformance(3, ctx.state.tournaments).records.length, 0);
assert(ctx.renderPlayerPerformance(1).includes('Système Bazar'));
ctx.openResultsModal('mcm');
assert.equal(el('res-system').value, 'bazar');
assert(el('res-bazar-players').innerHTML.includes('value="4"'));
console.log('OK : Bazar, saisie, validation, classement, bilan individuel sans doublon.');
