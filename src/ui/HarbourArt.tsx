// The same split needle appears in the settings and loading dials.
export function Rose({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="-50 -50 100 100" fill="none" aria-hidden="true">
    <g stroke="currentColor">
      <circle r="35"/><circle r="32" strokeWidth="2.5" strokeDasharray=".7 3.49" />
      <circle r="27" strokeWidth=".75"/>
      {Array.from({length: 8}, (_, i) =>
        <g key={i} transform={`rotate(${45 * i}) scale(${i%2 ? .68 : 1})`}>
          <path d="M0 -46L8 0H-8Z" fill="var(--dial-paper, #ffedbb)" />
          <path d="M0 -46V0H-8Z" fill="currentColor" />
        </g>)}
      <circle r="8" fill="#f5d78f" /><circle r="5" fill="#bb4e30"/>
    </g>
  </svg>;
}

// Small illustrated menu objects. Warm highlights face the upper left.
export function HarbourIcon({ name }: { name: "history"|"tools"|"settings"|"about"|"start"|"resume" }) {
  const brass="#efba60", bright="#ffe6a1", dark="#224d49", jade="#2b8274", red="#b84633";
  const icons = {
    start: <>
      <circle cx="24" cy="24" r="19" fill={brass} />
      <circle cx="24" cy="24" r="16" fill="#ffedc4" />
      <path d="M24 9v4m0 22v4M9 24h4m22 0h4" />
      <path d="m35 12-6 16-10-9Z" fill={red} />
      <path d="M13 36l6-17 10 9Z" fill={jade}/>
      <circle cx="24" cy="24" r="3.6" fill={brass}/>
    </>,
    resume: <>
      <path d="M23 5v27M24 8q8-3 16 2l-4 4 4 5q-8-5-16-1" fill={red} />
      <path d="m19 12-12 16 12-2Z" fill="#fff0c3" />
      <path d="M5 31h18l19-6-7 12H12Z" fill={brass}/>
      <path d="M7 40q4 3 9 0 5 3 10 0 5 3 11 0" stroke={jade} />
    </>,
    history: <>
      <path fill="#dd9343" d="M9 10h29v30H10q-5-1-4-6V14Z" />
      <path fill="#fff2ce" d="M10 32h28l-2 4 2 4H10a4 4 0 0 1 0-8Z" />
      <path fill={jade} d="M10 7h28v25H10l-4 4V12Z" />
      <path d="M13 8v23M19 14h13m-13 5h8" stroke={bright} />
      <path d="M26 29v13l4-3 4 3V29" fill={red} />
      <circle cx="30" cy="28" r="5" fill={brass} />
    </>,
    tools: <>
      <g transform="rotate(40 24 24)">
        <rect x="18" y="4" width="12" height="39" rx="1.5" fill={brass}/>
        <path d="M19 9h6m-6 6h4m-4 6h6m-6 6h4m-4 6h6m-6 6h4" />
      </g>
      <path fill={jade} d="M12 6 6 12l24 25 11 5-4-12Z"/>
      <path fill="#ffe6ac" d="m30 37 11 5-4-12Z"/>
      <path stroke={bright} d="m14 13 17 17"/><path d="m11 17 6-6" />
    </>,
    settings: <>
      <path fill={brass} d={Array.from({length: 32},(_,i)=>{
        const a=(i-.5)*Math.PI/16, r=i%4<2 ? 20 : 15;
        return (i?'L':'M')+(24+r*Math.cos(a))+' '+(24+r*Math.sin(a));
      }).join('')+'Z'} />
      <circle cx="24" cy="24" r="12" fill={bright} />
      <circle cx="24" cy="24" r="8" fill={jade} />
      <path d="M20 24a4 4 0 0 1 4-4" stroke="#cee9d9"/>
    </>,
    about: <>
      <path d="M9 5h12l3 12h-9Zm30 0H27l-3 12h9Z" fill={jade}/>
      <path stroke={brass} d="m16 6 4 10m12-10-4 10"/>
      <circle cx="24" cy="28" r="15" fill={brass}/>
      <circle cx="24" cy="28" r="11" fill="#fff3cf"/>
      <path d="M22 27h3v8m-4 0h7" strokeWidth="2.8"/><circle cx="24" cy="22" r="1.2" fill={dark}/>
    </>,
  };
  return <svg width="40" height="40" viewBox="0 0 48 48" aria-hidden="true" stroke={dark} strokeWidth="1.8" fill="none"
    strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}
