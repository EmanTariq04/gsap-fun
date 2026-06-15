const c = document.querySelector('#c');
const ctx = c.getContext('2d');
const cw = 2000;
const ch = cw;
c.width = c.height = cw;

let cRect = c.getBoundingClientRect();
let sx = cw / cRect.width;
let sy = ch / cRect.height;

const T = Math.PI * 2;
const m = { x:cw/2, y:ch/2, s:1.5, x2:cw/2, y2:ch/2 };
const xTo = gsap.quickTo(m, "x", {duration:1, ease:"expo"});
const yTo = gsap.quickTo(m, "y", {duration:1, ease:"expo"});
const sTo = gsap.quickTo(m, "s", {duration:2, ease:"power2"});
let boxes = [];

const imgs = {
  'neon city':    'https://images.unsplash.com/photo-1771875797343-81b2beb5e7c5?q=80&w='+cw,
  'neon lights':  'https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w='+cw,
  'neon signs':   'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?q=80&w='+cw,
  'neon portrait':'https://images.unsplash.com/photo-1571945192236-5f8a3c8b2d9c?q=80&w='+cw,
  'neon abstract':'https://images.unsplash.com/photo-1604871000636-074fa5117945?q=80&w='+cw,
};

const props = {
  img: imgs['neon city'],
  boxSize: 123,
  fade: false,
  dots: true,
  dotColor: '#fff',
};

ctx.fillStyle = props.dotColor;

const img = new Image();
img.crossOrigin = 'anonymous';
img.src = props.img;
img.onload = initImg;

function initImg(){
  boxes = [];
  gsap.ticker.remove(update);
  for (let x=0; x<=cw; x+=props.boxSize) {
    for (let y=0; y<=ch; y+=props.boxSize) {
      boxes.push({ x, y, d:0, s:0 });
    }
  }
  gsap.ticker.add(update);
}

function update(){
  const d = Math.hypot(m.x-m.x2, m.y-m.y2);
  sTo(d/cw*2);
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch, 0, 0, cw, ch);
  boxes.forEach(drawImg);
  if (props.fade) ctx.globalAlpha = 1;
  if (props.dots) boxes.forEach(drawDots);
}

function drawImg(box){
  box.d = Math.hypot(box.x-m.x, box.y-m.y);
  box.s = 1 - gsap.utils.clamp(0, 1, box.d/cw/m.s);
  if (box.s < 0.001) return;
  let boxScaled = props.boxSize * box.s;
  if (props.fade) ctx.globalAlpha = box.s;
  ctx.drawImage(img, box.x+boxScaled/2, box.y+boxScaled/2, props.boxSize-boxScaled, props.boxSize-boxScaled, box.x, box.y, props.boxSize, props.boxSize);
}

function drawDots(box){
  ctx.beginPath();
  ctx.arc(box.x, box.y, props.boxSize*0.15*box.s, 0, T);
  ctx.fill();
}

c.addEventListener('pointermove', (e) => {
  m.x2 = (e.x - cRect.left) * sx;
  m.y2 = (e.y - cRect.top) * sy;
  xTo(m.x2);
  yTo(m.y2);
});

window.addEventListener('resize', () => {
  cRect = c.getBoundingClientRect();
  sx = cw / cRect.width;
  sy = ch / cRect.height;
});

const pane = new Tweakpane.Pane({title: 'Options', expanded: false});

const p_img = pane.addBinding(props, 'img', {options: imgs});
p_img.on('change', function(e) {
  img.src = e.value;
  initImg();
});

const p_boxSize = pane.addBinding(props, 'boxSize', {min: 25, max: 250, step: 1});
p_boxSize.on('change', (e) => {
  props.boxSize = e.value;
  initImg();
});

const p_fade = pane.addBinding(props, 'fade');
p_fade.on('change', (e) => props.fade = e.value);

const p_drawDots = pane.addBinding(props, 'dots');
p_drawDots.on('change', (e) => props.dots = e.value);

const p_dotColor = pane.addBinding(props, 'dotColor', {});
p_dotColor.on('change', function(e) {
  props.dotColor = e.value;
  ctx.fillStyle = props.dotColor;
});