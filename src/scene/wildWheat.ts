import { Miniature } from "./miniature";

export function wildWheat(simple: boolean, variant = 0, farm = false) {
  const m = new Miniature();
  addWheat(m, simple, variant, farm);
  return m.finish();
}

export function addWheat(m: Miniature, simple: boolean, variant: number, farm: boolean) {
  const first = m.vertexCount;
  if (farm) {
    // Short stubble below the doors instead of a second full-size resource.
    m.part("bevel","#b15c27",0,.015,0,.481,.03,.152);
    for (const side of [-1,1]) {
      m.part("bevel","#ffc12a",0,.051,.036*side,.451,.071,.058);
      if (!simple) for (const x of [-.15,0,.15])
        m.box("#ffdf62",x,.084,.036*side,.079,.013,.049);
    }
    m.placeFrom(first,-Math.PI/4+.39,1,-.067,.225);
    return;
  }

  // A fan of three ears joined by a single terracotta binding.
  for (const side of [-1,0,1]) {
    const stalk = m.vertexCount;
    const h = side ? .373 : .408;
    m.box("#ba6822",0,.148,0,.033,.233,.033);
    if (simple) {
      m.part("gem","#ffc023",0,h-.088,0,.136,.242,.104);
    } else {
      for (const k of [0,1,2]) for (const s of [-1,1])
        m.part("gem",k === 2 ? "#ffd54a" : "#ffb01c",s*.029,h-.15+.049*k,0,.067,.105,.076,0,0,-s*.592);
    }
    m.part("gem","#ffe36b",0,h,0,.069,.122,.074);
    // Spread the grain around the tie, keeping the roots together.
    m.tiltFrom(stalk, .12, -side*.703);
  }
  m.part("hip","#cc8026",0,.056,0,.154,.112,.117);
  m.part("octagon","#c43a1b",0,.114,0,.149,.065,.118);
  m.placeFrom(first,-Math.PI/4+(variant-1.5)*.064,1,0,0);
}
