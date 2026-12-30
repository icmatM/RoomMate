// Decorative room sketches. The adjacent text carries all room information.
export function artwork(id) {
  const palette=[
    ['#f9dfbc','#eeb898','#ad4751','#702c3b','#db8652','#ffc685'],
    ['#d2e9e2','#afd2cf','#35777d','#264959','#c58150','#ffca85'],
    ['#ede0f4','#c4b5df','#77649d','#483e72','#bd7958','#ffca98'],
    ['#ffe4b8','#f6c692','#a96b33','#653c2e','#ce7641','#ffdb98'],
    ['#d5e5f4','#a5c5e8','#446a99','#2c4668','#b68361','#f3c58f'],
    ['#dae7bc','#b0cda6','#64824a','#394d41','#ba8851','#ffd796']
  ];
  const [wall,side,fabric,dark,wood,top]=palette[id-1];
  const seat=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">
    <path stroke="${dark}" stroke-width="4" d="M-13 0l-4 35M13 0l4 35"/>
    <rect x="-24" y="-27" width="48" height="37" rx="10" fill="${dark}"/>
    <rect x="-24" y="-29" width="48" height="34" rx="10" fill="${fabric}"/>
    <path d="M-16-21H16" stroke="#ffffff" opacity=".3" stroke-width="2"/>
  </g>`;
  const shelf=`<rect x="25" y="23" width="61" height="118" fill="${wood}"/>
   ${[30,58,86,114].map((y,j)=>`<rect x="29" y="${y-3}" width="53" height="24" fill="${dark}"/>
    ${Array.from({length:7},(_,i)=>`<rect x="${32+6*i}" y="${y+(i*j+i+id)%6}" width="5" height="${21-(i*j+i+id)%6}" fill="${[top,'#f4e6cd','#db7455','#62918a',wall][(i+id+j)%5]}"/>`).join('')}`).join('')}`;
  const board=`<g transform="translate(126 23)">
    <rect x="-3" y="-3" width="126" height="67" rx="3" fill="${dark}"/>
    <rect width="120" height="61" fill="${id%3===1?'#e9f3ed':fabric}"/>
    ${id%3===1?'<path d="M19 40l20-19 25 14 18-14 20 20M17 46h86" stroke="#7d9f95" stroke-width="2" fill="none"/>':
    `<path fill="${wall}" opacity=".5" d="m27 46 26-26 16 17 10-9 16 18z"/><circle cx="86" cy="16" r="6" fill="${top}"/>`}
    </g>`;
  return `<svg viewBox="0 0 380 156" class="art" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <g transform="${id%2===0?'translate(380 0) scale(-1 1)':''}">
    <rect width="380" height="156" fill="${wall}"/><path d="M0 0h93v116L0 156zM380 0h-106v116l106 40z" fill="${side}"/>
    <path d="M93 116h181l106 40H0z" fill="${wood}"/>
    <rect x="285" width="85" height="107" fill="#fcf9e7"/><rect x="289" width="77" height="101" fill="#c3e6e5"/>
    <circle cx="345" cy="27" r="14" fill="#fffade"/>
    <path d="M289 69q10-31 25-10q17-28 29-6q8-25 23-15v65h-77" fill="#9dc09c"/>
    <path d="M289 98q19-32 42-17t35-17v39h-77" fill="#679a87"/>
    <path stroke="#fff8eb" stroke-width="4" d="M326 0v103m-40-61h82"/>
    <path d="M286 107h86l-82 49H136z" fill="#ffeda4" opacity=".29"/>
    ${shelf}${board}
    ${[109,263].map(x=>`<path stroke="${dark}" stroke-width="2" d="M${x} 0v19"/><path d="M${x-14} 29a14 12 0 0 1 28 0" fill="${dark}"/><ellipse cx="${x}" cy="29" rx="13" ry="3" fill="#fff9dd"/>`).join('')}
    <path d="M335 120q-35-10-31-35q24 5 31 35q-10-39 13-51q10 17-13 51q11-31 34-25q-3 22-34 25" fill="#357968"/>
    <path d="M318 114h37l-6 29h-25z" fill="#fff4dc"/>
    ${seat(125,101,.92)}${seat(189,99,.92)}${seat(253,101,.92)}
    <path d="M62 140h250l-39-36H103z" fill="${top}"/><path d="M62 140h250v9H62z" fill="${wood}"/>
    <path d="M74 149h230v7H74z" fill="${dark}"/>
    <path d="M144 118h33l-7 12h-36z" fill="#fff8eb"/>
    <path d="M204 109h33l4 16h-33z" fill="${dark}"/><path d="M208 125h33l5 4h-34" fill="#f1e4ca"/>
    ${seat(104,152,1.22)}${seat(271,152,1.22)}
    </g></svg>`;
}
