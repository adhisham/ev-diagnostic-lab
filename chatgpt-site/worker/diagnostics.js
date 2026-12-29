import obd from "./obdex.json";
import catalog from "../client/src/codes.json";

const reply = (data, status=200) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail = (detail,status) => reply({detail},status);
const categories = {
  ENC: "Motor encoder or position feedback. Note any missing speed readings, jumps in position or related motor controller alerts.",
  BMS: "Battery management. Record cell balance, pack temperature and charge level.",
  CAN: "Communication network. Check which modules stopped reporting.",
  CHG: "Charging. Record whether the session used AC or DC and any station messages.",
  INV: "Inverter. Compare logged current and temperature at the time of the alert.",
  MOT: "Motor. Note the speed and temperature when the code appeared.",
  SAF: "Safety system. Record isolation, impact or interlock warnings.",
  VCU: "Vehicle control unit. Record which modules reported alerts together.",
  ABS: "Anti-lock braking. Record related wheel speed or brake warnings."
};

export function diagnose(query) {
  const raw = query.toUpperCase().match(/\b(?:[PBCU][ -]?[0-3][0-9A-F]{3}(?:[-:][0-9A-F]{2})?|[A-Z]{1,15}[_-](?=[A-Z0-9_-]*\d)[A-Z0-9_-]{1,24}|(?:ENC|BMS|CHG|MOT|CAN|SAF|INV|ABS|VCU) +\d+|[A-Z]{1,12}\d[A-Z0-9]{0,15}|0X[0-9A-F]+)\b/g) || [];
  const ids = new Set(raw.map(c=>c.replace(/^([PBCU])[ -](?=[0-3][A-F0-9]{3})/,'$1')
    .replace(/^(ENC|BMS|CHG|MOT|CAN|SAF|INV|VCU|ABS)[ _-]*(\d+)$/,'$1_$2')));
  if (!ids.size) {
    const words=query.toLowerCase().replace(/overheat\w*/g,'temperature').match(/[a-z]{3,}/g) || [];
    const ranked=catalog.map(row=>({row,score:words.filter(w=>!['the','can','how','what','error','fault','code','does','why','for','this','with'].includes(w) &&
      [row.title,row.system,row.prefix].join(" ").toLowerCase().includes(w)).length})).sort((a,b)=>b.score-a.score);
    for (const item of ranked.slice(0,3)) if (item.score && item.score===ranked[0].score) ids.add(item.row.id);
  }
  const sources=[], answers=[];
  for (const code of [...ids].slice(0,20)) {
    const item=catalog.find(row=>row.id===code);
    const base=code.split(/[:-]/)[0];
    const entry=Object.hasOwn(obd,base) && obd[base];
    if (item) {
      sources.push('Simulator · '+code);
      answers.push(code+' · '+item.title+'\nSimulator example\n'+item.cause);
    } else if (entry) {
      sources.push('OBDex · '+base);
      answers.push([code+' · '+entry.title,'Generic OBD-II · '+entry.category,
        code!==base && 'Base definition only. Confirm the suffix with the manufacturer.',
        entry.causes.length && 'Possible causes\n• '+entry.causes.join('\n• '),
        entry.symptoms.length && 'Reported symptoms\n• '+entry.symptoms.join('\n• '),
        'Confirm using the vehicle service information and the recorded freeze-frame data.'].filter(Boolean).join('\n\n'));
    } else {
      const hint=categories[code.split(/[^A-Z]/)[0]];
      answers.push(code+' · Exact meaning unverified\n'+(hint?'Possible subsystem based on prefix: '+hint+'\n':'')+
        "Check the vehicle make, model, year, controller and full scanner message against the manufacturer's fault table.");
    }
  }
  if (!answers.length) answers.push("Provide the complete code and reporting module. Try P0A80, U0100 or CHG_002. Include the model and year when checking manufacturer-specific codes.");
  if (ids.size>20) answers.push("Showing the first 20 codes. Submit the remaining codes separately.");
  return {answer:answers.join('\n\n')+'\n\nTraining only. Consult a qualified EV technician for real faults.',
    sources, model:'EV reference', mode:'offline', timestamp:new Date().toISOString(), db_used:false};
}

function readings(){
  const t=Date.now()/1000;
  const wave=(base,amp,period,time=t)=>+(base+amp*Math.sin(2*Math.PI*time/period)).toFixed(1);
  const history={labels:Array.from({length:20},(_,i)=>(i-19)*3+'s')};
  const data={history,timestamp:new Date().toISOString()};
  for(const [key,base,amp,period] of [['pack_voltage',385,18,120],['soc',72,15,300],['cell_temp',32,8,90],['motor_rpm',3200,1200,60]]){
    history[key]=history.labels.map((_,i)=>wave(base,amp,period,t+3*(i-19)));
    data[key]=history[key][19];
  }
  const start=Math.floor(t/60)%catalog.length;
  return {...data,inverter_current:wave(120,60,75), cooling_duty:wave(55,25,110),cell_balance_delta:wave(8,5,200),
    dtc_count:2,charger_status:'Idle',est_range_km:Math.round(data.soc*4.2),
    alerts:[0,1].map(i=>catalog[(start+i)%catalog.length]).map(row=>({id:row.id,msg:row.id+' · '+row.title,severity:row.severity}))};
}

export async function diagnosticApi(request,env){
  const url=new URL(request.url), owner=request.headers.get('oai-authenticated-user-id');
  const route=request.method+' '+url.pathname;
  if (!owner) return fail('Sign in to continue.',401);
  if(request.method!=='GET' && request.headers.get('X-EV-Request')!=='1') return fail('Invalid request',403);
  const db=env.DB;
  switch(route){
    case 'GET /api/auth/me': return reply({id:owner,email:request.headers.get('oai-authenticated-user-email')||'ChatGPT user'});
    case 'GET /api/health': return reply({status:'ok',model:'OBDex',db_available:true,mode:'offline',timestamp:new Date().toISOString()});
    case 'GET /api/telemetry': return reply(readings());
    case 'GET /api/codes': {
      const q=(url.searchParams.get('q')||'').toLowerCase().trim();
      const rows=[];
      if(q) for(const code in obd) if(code.toLowerCase().includes(q)||obd[code].title.toLowerCase().includes(q)){
        rows.push({code,title:obd[code].title});
        if(rows.length===30) break;
      }
      return reply(rows);
    }
    case 'GET /api/history': {
      const {results}=await db.prepare('SELECT id,question,result FROM history WHERE owner=? ORDER BY id DESC LIMIT 50').bind(owner).all();
      return reply(results.reverse().map(r=>({id:r.id,query:r.question,...JSON.parse(r.result)})));
    }
    case 'DELETE /api/history':
      await db.prepare('DELETE FROM history WHERE owner=?').bind(owner).run();
      return reply({ok:true});
    case 'POST /api/diagnose': {
      const body=await request.json().catch(()=>null);
      const query=typeof body?.query==='string'?body.query.trim():'';
      if(!query||query.length>4000) return fail('Enter a question of up to 4,000 characters.',400);
      const result=diagnose(query);
      await db.batch([db.prepare('INSERT INTO history(owner,question,result) VALUES(?,?,?)').bind(owner,query,JSON.stringify(result)),
        db.prepare('DELETE FROM history WHERE owner=? AND id NOT IN (SELECT id FROM history WHERE owner=? ORDER BY id DESC LIMIT 50)').bind(owner,owner)]);
      return reply(result);
    }
    default: return fail('Unknown route',404);
  }
}
