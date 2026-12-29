export function Brand() {
  return <span className="ev-brand"><svg width="36" height="32" viewBox="0 0 36 32" fill="currentColor" aria-hidden="true">
    <path d="M7 3h26l-4 6H3zm-4 10h20l-4 6H0zm0 10h14l-4 6H0zm17 6L31 13h5L25 29z"/>
  </svg>EV.AI</span>;
}

function Wheel({ x }) {
  return <g transform={`translate(${x} 212)`}>
    <circle r="51" fill="#07131e" stroke="#7193a8" strokeWidth="2"/>
    <circle r="44" fill="none" stroke="#203a4e" strokeWidth="6"/>
    <circle r="36" fill="#05111b" stroke="#a3c6d6" strokeWidth="2"/>
    <circle r="27" fill="none" stroke="#244056" strokeWidth="7"/>
    {Array.from({length:10}, (_,i) => <path key={i} transform={`rotate(${36*i})`} d="M-3 -7L-7 -34L-2 -35L4 -8Z" fill="url(#rim)" stroke="#688da2" strokeWidth=".6"/>)}
    <circle r="10" fill="#0b2030" stroke="#92bacc"/>
    <circle r="4" fill="#67f7e1"/>
  </g>;
}

export function Vehicle({ point = 0 }) {
  const [x,y] = [[334,212],[562,145],[203,169]][point];
  return <svg viewBox="0 0 660 300" className="ev-car" aria-hidden="true">
    <defs>
      <linearGradient id="paint" x2="0" y2="1">
        <stop stopColor="#b9e2ea"/><stop offset=".19" stopColor="#375f75"/><stop offset=".43" stopColor="#1e4057"/><stop offset=".5" stopColor="#60899b"/><stop offset=".77" stopColor="#183549"/><stop offset="1" stopColor="#091826"/>
      </linearGradient>
      <linearGradient id="rim"><stop stopColor="#d3ebf5"/><stop offset="1" stopColor="#456478"/></linearGradient>
      <linearGradient id="glass" x2=".4" y2="1"><stop stopColor="#4a7289"/><stop offset="1" stopColor="#071828"/></linearGradient>
      <radialGradient id="ground"><stop stopColor="#50dfd5" stopOpacity=".4"/><stop offset="1" stopColor="#50dfd5" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="330" cy="259" rx="316" ry="22" fill="url(#ground)"/>
    <path d="M13 264H646" stroke="#94e9eb" opacity=".3"/>
    <g className="ev-outline">
      <path d="M28 209L32 183L45 165Q83 142 183 129Q282 57 366 60Q427 59 477 82L572 125L620 131L616 148L628 160L630 198L614 215L570 225C580 134 448 130 454 228L202 230C212 136 82 135 87 226L41 221Z" fill="url(#paint)" stroke="#a7d9e6" strokeWidth="2"/>
      <path d="M197 131Q291 65 363 67Q426 66 470 89L537 122L492 127L206 137Z" fill="url(#glass)" stroke="#a7c2d0" strokeWidth="1.5"/>
      <path d="M353 68L370 134H354L349 68M441 76L484 128H475L433 77" fill="#071221"/>
      <path d="M43 167L222 146L583 136M200 198L430 189L455 174L592 151M203 217H444" fill="none" stroke="#8fb9c8" opacity=".7"/>
      <path d="M235 136L216 154L223 196L238 215H413L437 174L477 130M364 133L368 215" fill="none" stroke="#071827" strokeWidth="1.6"/>
      <path d="M330 147H346M434 143H449" stroke="#c2deea" strokeWidth="3" strokeLinecap="round"/>
      <path d="M218 142L222 124L243 120L248 129L237 136H225" fill="#143044" stroke="#a8cad6"/>
      <path d="M43 167L104 157L82 171L39 176Z" fill="#d9ffff"/>
      <path d="M38 178L83 173L101 162" stroke="#59ffeb" strokeWidth="3" fill="none"/>
      <path d="M559 137L618 134L616 148L600 150Z" fill="#ff776f"/>
      <path d="M30 200L72 186L60 209H31M582 205L627 187L619 204L585 214" fill="#061523"/>
    </g>
    <Wheel x={145}/><Wheel x={512}/>
    <g fill="#082a37" stroke="#5decd7">
      <rect x="229" y="198" width="210" height="25" rx="5"/>
      {Array.from({length:14},(_,i) => <rect key={i} x={234+i*14.5} y="203" width="11" height="15" rx="1.5" fill="#38b8ad" stroke="none"/>)}
      <path d="M229 209H214L203 195V169H246M439 209H451L464 158H541L562 145" fill="none" strokeWidth="2" strokeDasharray="5 4"/>
    </g>
    <g key={point} className="ev-pin" transform={`translate(${x} ${y})`}>
      <circle r="21" fill="#54ffe8" fillOpacity=".22" stroke="#55e1ce"/>
      <circle r="9" fill="#5ffbe4" stroke="#082133" strokeWidth="3"/>
      <circle r="3" fill="white"/>
    </g>
  </svg>;
}
