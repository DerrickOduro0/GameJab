export default function Ball() {
  return (
    <>
<ellipse cx="425" cy="402" rx="150" ry="30" fill="#000000" opacity=".5"/>
<defs><clipPath id="ball"><circle cx="390" cy="270" r="138"/></clipPath><radialGradient id="shine" cx=".35" cy=".28" r=".85"><stop offset=".45" stopColor="#fff"/><stop offset="1" stopColor="#c3cbe0"/></radialGradient></defs>
<circle cx="390" cy="270" r="138" fill="url(#shine)"/>
<g clipPath="url(#ball)"><g fill="#0a0d1a"><path d="M390 216l51 37-19 60h-64l-19-60z"/><path d="M345 118h90l-20 40h-50z"/><path d="M536 210l-42 18-18 48 32 38 50-10z"/><path d="M244 210l42 18 18 48-32 38-50-10z"/><path d="M322 420l10-52-34-34-46 20 10 60z"/><path d="M458 420l-10-52 34-34 46 20-10 60z"/></g>
<g fill="none" stroke="#0a0d1a" strokeWidth="5"><path d="M390 216v-58M441 253l53-25M422 313l26 55M358 313l-26 55M339 253l-53-25M365 158l-79 70M415 158l79 70M304 276l-6 58M476 276l6 58M332 368h116"/></g></g></>
  );
}
