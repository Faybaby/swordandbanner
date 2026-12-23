// This page contains private GSC dimensions. Write only to the analyst's output directory.
const esc = value => String(value??"—").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[c]);
const num = (n,percent=false)=>n==null?"—":percent?(n*100).toFixed(2)+"%":String(Number(n.toFixed(2)));
const stats = row => [num(row?.clicks),num(row?.impressions),num(row?.ctr,true),num(row?.position)];
const delta = row => stats(row).map(s=>s==="—"?s:Number.parseFloat(s)>0?"+"+s:s).join(" / ");
const path = url=>url?.replace(/^https?:\/\/(?:www\.)?swordandbannerguide\.com/,"");
const span = w=>w.start===w.end?w.end:w.start+" – "+w.end;
const metrics = ["点击","曝光","CTR","平均排名"];
const label={
  "hot":"热门","opportunity":"机会","potential":"潜力","observe":"观察",
  "other-game":"其他游戏","brand-only":"品牌词",
  "missing-or-unverified-answer":"缺少已核实答案","needs-intent-review":"需核对意图"
};
const actions={
  "exclude":"排除该词，保留相关攻略原有主题。",
  "monitor-homepage":"跟踪品牌词的落地变化，不占用答案推荐位。",
  "verify-or-expand-source":"核实原始证据与前置条件，再决定是否加入推荐。",
  "assess-intent-and-coverage":"先核对是否属于本游戏，再判断现有答案是否够用。暂缓新增页面。",
  "review-landing-and-links":"核对原落地页首屏的入口，跟踪点击能否转到答案页。",
  "review-answer-and-snippet":"核对首段、标题与搜索摘要，确认答案是否显眼。",
  "check-accuracy":"保留准确答案，版本变化后复核。",
  "monitor":"样本不足，继续积累同词同页的曝光与点击。"
};
function table(columns,rows) {
  if (!rows.length) return "<p>该窗口无可见记录。</p>";
  return '<div class="table"><table><thead><tr>'+columns.map(c=>"<th>"+esc(c)+"</th>").join("")+
    "</tr></thead><tbody>"+rows.map(row=>"<tr>"+row.map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
}
export function reviewHtml(report,output) {
  const {windows,review,thresholds:t}=report;
  const intro=windows.find(w=>w.days===28);
  const coverage=windows.flatMap(w=>[["全球",w.worldwide],["美国",w.usa]].map(([name,s])=>
    [w.days+" 日",name,span(w),...stats(s.now),delta(s.change)]));
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Sword and Banner · 搜索需求复核 · ${esc(report.through)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f8f4ec;color:#29221d;font:15px/1.65 system-ui,sans-serif}
main{max-width:1280px;margin:auto;padding:3%}h1{font:600 clamp(25px,4vw,42px)/1.28 Georgia,serif;margin:.4em 0}small{color:#813221;font-weight:bold;letter-spacing:.08em}
h2{font-size:20px;margin:2em 0 .35em}p{color:#635849;max-width:64em}aside{border-left:4px solid #8b3124;padding:1em;background:#f5e6c8}
.table{max-width:100%;overflow:auto;margin:.9em 0 1.5em;border:1px solid #d9c8ae;border-radius:6px}
table{border-collapse:collapse;min-width:100%;background:#fffcf7;font-size:14px;font-variant-numeric:tabular-nums}
th,td{padding:10px 13px;border-bottom:1px solid #e3d7c5;text-align:left;vertical-align:top;min-width:4em;white-space:nowrap}
th{background:#29241f;color:#ffe7b4}tr:last-child td{border:none}tr:hover{background:#f5ecdb}
.audit td:nth-child(1),.audit td:nth-child(2),.audit td:last-child{min-width:15em;white-space:normal;overflow-wrap:anywhere}
.audit td:nth-child(1){font-weight:600}.audit td:nth-child(2){font-size:13px}.audit td:last-child{min-width:20em}
summary{cursor:pointer;color:#813221;font-weight:600;padding:.8em 0}details{border-top:1px solid #dbccb5}
</style><main><small>私人复核表 · ${esc(report.property)} · WEB</small><h1>Sword and Banner 搜索需求</h1>
<p>${esc(report.source)}，按美国太平洋时间已结算日统计，截止 ${esc(report.through)}。近 28 日中有 ${intro.observedDays} 天返回站点数据，共 ${review.length} 个可见查询。曝光仅代表本站的展示次数。因匿名化、分组与取整，查询明细合计可能低于站点总量。</p>
<aside>本轮选中 ${output.recommended_queries.length} 个意图。热门词至少 ${t.hot.clicks} 次点击，分布在至少 ${t.hot.clickDays} 天，近 7 日至少 ${t.hot.recentClicks} 次。机会词至少 ${t.opportunity.impressions} 次曝光且排名 ${t.opportunity.minPosition}–${t.opportunity.maxPosition}。独立需求有 ${t.potential.impressions} 次以上曝光且零点击时优先归入潜力词。以上门槛由本站配置。</aside>
${table(["顺位","类别","推荐标签","原词","答案位置"],output.recommended_queries.map(r=>[r.priority,label[r.tier],r.label,r.query,r.target_url+"#"+r.anchor]))}
<h2>四个完整窗口</h2><p>变化列依次为点击、曝光、CTR 百分点和平均排名的差值，均与紧邻的上一个等长窗口比较。平均排名数字下降代表位置前移。上期无记录时保留空值，不能推定为零。</p>
${table(["窗口","市场","统计日",...metrics,"与上期相比"],coverage)}
<h2>逐词复核 · 近 28 日</h2><div class="audit">${table(["原词","落地页 → 目标",...metrics,"判断","下一步"], review.map(r=>[
 r.query,[r.landings.map(v=>path(v.page)).join("、")||"—",r.target].filter(Boolean).join(" → "),...stats(r),label[r.reason]+(r.selected?" · 已推荐":""),actions[r.action]
]))}</div>
<h2>同词、同页、同市场与设备</h2><p>点击窗口可查看 Google 返回的联合维度。每行严格匹配查询、URL、国家和设备。横向滑动可查看当前值与变化。</p>
${windows.map(w=>`<details><summary>${w.days} 日 · ${esc(span(w))}　对比 ${esc(w.previousStart)} – ${esc(w.previousEnd)}</summary>${table(
 ["查询","落地页","国家","设备",...metrics,"与上期相比"],w.exact.map(r=>[r.query,path(r.page),r.country,r.device,...stats(r.now),delta(r.change)])
)}</details>`).join("")}
<p>本表只含 Google 搜索结果数据。站内搜索是否返回结果、玩家是否点击结果，需另外核对站内事件。</p></main></html>`;
}
