export const CSS = `
body{margin:0}
*{box-sizing:border-box}
a{color:#18214B}a:hover{color:#CF3A2C}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible,input:focus-visible{outline:3px solid #F7CE52;outline-offset:3px}
.bt{position:relative;display:block;flex:none}
.bt .face{position:absolute;left:0;top:0;display:block;font-family:'Londrina Solid','Archivo',sans-serif;font-weight:900;line-height:1;transition:transform .12s cubic-bezier(.3,1.6,.5,1)}
.bt:active .face{transform:translateY(6px);transition-duration:.03s}
.tapa{transition:transform .14s cubic-bezier(.3,1.7,.5,1)}
.tapa:active{transform:scale(.95) rotate(-1deg)}
.scr{position:absolute;inset:0;animation:sobe .34s cubic-bezier(.2,1.15,.4,1)}
@keyframes sobe{from{transform:translateY(46px) rotate(.8deg)}}
.m{opacity:0;transform:scale(1.9)}
.m.on{opacity:1;transform:none;transition:transform .16s cubic-bezier(.6,0,1,.7),opacity .05s}
.br{opacity:0;transform:translateY(-70px) rotate(-7deg)}
.br.on{opacity:1;transform:none;transition:transform .26s cubic-bezier(.55,0,.9,.5),opacity .08s}
.tranco{animation:tranco .24s .2s}
@keyframes tranco{0%{transform:none}30%{transform:translateY(5px) rotate(-.6deg)}65%{transform:translateY(-2px) rotate(.4deg)}100%{transform:none}}
.nega{animation:nega .4s}
@keyframes nega{20%{transform:translateX(-9px) rotate(-1.5deg)}45%{transform:translateX(8px) rotate(1.5deg)}70%{transform:translateX(-5px)}100%{transform:none}}
.risco path{stroke-dasharray:60;stroke-dashoffset:60}
.risco.on path{stroke-dashoffset:0;transition:stroke-dashoffset .2s linear}
.risco.on path+path{transition-delay:.17s}
.risco2 path{stroke-dasharray:900;stroke-dashoffset:900}
.risco2.on path{stroke-dashoffset:0;transition:stroke-dashoffset .45s ease-out}
.cedula{transition:transform .5s cubic-bezier(.5,0,.8,.6),opacity .12s .46s;transform-origin:50% 100%}
.cedula.vai{transform:translateY(272px) scale(.42,.36);opacity:0}
.urna{transition:transform .2s .5s cubic-bezier(.3,1.8,.5,1)}
.urna.vai{transform:translateY(4px) scale(1.04,.96)}
.nav{transition:transform .22s cubic-bezier(.3,1.6,.5,1)}
.nav.on{transform:translateY(-15px)}
.pasta{transition:transform .34s cubic-bezier(.3,1.25,.5,1)}
.lacreA,.lacreB{transition:transform .42s cubic-bezier(.5,0,.8,.5),opacity .2s .24s}
.lacreA.vai{transform:translate(-46px,120px) rotate(-60deg);opacity:0}
.lacreB.vai{transform:translate(50px,130px) rotate(70deg);opacity:0}
.aba{transform-origin:50% 0;transition:transform .16s .2s cubic-bezier(.5,0,1,1)}
.aba.vai{transform:scaleY(0)}
.abaT{transform-origin:50% 0;transform:scaleY(0)}
.abaT.vai{transform:scaleY(-.62);transition:transform .2s .36s cubic-bezier(0,0,.4,1)}
.ordem{transition:transform .5s .42s cubic-bezier(.2,1.2,.4,1)}
.ordem.vai{transform:translateY(-178px)}
.tele{transform:translateY(-190px) rotate(2deg);visibility:hidden;transition:transform .3s cubic-bezier(.5,0,.8,.5),visibility 0s .3s}
.tele.on{transform:rotate(-1.200deg);visibility:visible;transition:transform .42s cubic-bezier(.2,1.3,.4,1)}
.carA.vai{animation:carA .62s}
@keyframes carA{0%{transform:none}40%{transform:translate(82px,-262px) rotate(-10deg)}52%,60%{transform:translate(82px,-238px) rotate(-8deg) scaleY(.93)}100%{transform:none}}
.carB.vai{animation:carB .62s}
@keyframes carB{0%{transform:none}40%{transform:translate(-82px,-262px) rotate(10deg)}52%,60%{transform:translate(-82px,-238px) rotate(8deg) scaleY(.93)}100%{transform:none}}
.folha{animation:chega .36s cubic-bezier(.2,1.2,.4,1)}
@keyframes chega{from{transform:translate(-60px,-320px) rotate(-14deg)}}
.pic{opacity:0}
.solta .pic{animation:pic .95s cubic-bezier(.15,.7,.5,1)}
@keyframes pic{0%{opacity:1;transform:none}75%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--g))}}
.gira{animation:gira 1.500s linear infinite}
@keyframes gira{to{transform:rotate(360deg)}}
.sai{animation:sai 1.500s steps(6) infinite}
@keyframes sai{from{transform:translateX(-34px)}}
.vira{transition:transform .36s cubic-bezier(.3,1.3,.5,1);transform-origin:50% 0}
.vira.on{transform:rotate(-7deg)}
.press{transition:transform .22s cubic-bezier(.3,1.5,.5,1)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
