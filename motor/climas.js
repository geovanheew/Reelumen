// Horário (luz, céu, neblina) e bioma (cor do chão e das plantas). Uma tabela só, usada por relevo.js e campo.js.
import * as THREE from 'three';
const C = (r, g, b) => new THREE.Color(r, g, b), D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
// dir: sol · nv: horizonte e neblina · meio/zen: céu subindo · halo: brilho em volta do sol · disco · nuE/nuC: nuvem escura e clara · nu: quanto cobre · estrela
// sol/ceu: [cor, força] · amb: reflexo do ambiente · chao: cor que o chão devolve · nev: densidade da neblina (1 = padrão)
export const HORAS = {
  entardecer: { dir: D(8, 3.9, 1.2), nv: C(.50, .39, .31), meio: C(.30, .33, .40), zen: C(.075, .13, .25), halo: C(1, .50, .18), disco: C(14, 9, 5), nuE: C(.16, .15, .19), nuC: C(1.05, .62, .36), nu: .47, estrela: 0, sol: [C(1, .80, .58), 6.0], ceu: [C(.70, .82, 1), 3.2], amb: 1.3, chao: C(.20, .155, .10), nev: 1 },
  dia: { dir: D(5, 8, 3.2), nv: C(.56, .66, .76), meio: C(.26, .43, .68), zen: C(.06, .17, .42), halo: C(.55, .55, .48), disco: C(16, 15, 13), nuE: C(.42, .47, .55), nuC: C(1.15, 1.13, 1.08), nu: .50, estrela: 0, sol: [C(1, .95, .86), 6.4], ceu: [C(.66, .82, 1), 3.4], amb: 1.15, chao: C(.20, .17, .12), nev: .75 },
  nublado: { dir: D(4, 7, 5), nv: C(.46, .49, .52), meio: C(.38, .41, .45), zen: C(.24, .27, .31), halo: C(.12, .12, .12), disco: C(0, 0, 0), nuE: C(.24, .26, .29), nuC: C(.62, .64, .66), nu: .30, estrela: 0, sol: [C(.92, .96, 1), 1.7], ceu: [C(.80, .90, 1), 5.4], amb: 1.25, chao: C(.13, .13, .12), nev: 1.7 },
  noite: { dir: D(-5, 6.5, 4), nv: C(.030, .044, .070), meio: C(.014, .024, .046), zen: C(.004, .008, .020), halo: C(.03, .04, .06), disco: C(3.4, 3.6, 3.8), nuE: C(.008, .011, .018), nuC: C(.06, .075, .10), nu: .55, estrela: 1, sol: [C(.52, .70, 1), 1.25], ceu: [C(.34, .50, 1), .55], amb: 1.1, chao: C(.012, .014, .018), nev: 1 },
};
// det: quanto a textura de terra tinge · pedra: cor do paredão · encosta: inclinação em que a rocha aparece
// arb/arv: planta baixa e árvore: tipo e [cor escura, cor clara] · capim: [cor escura, cor clara], qtd 0..1 · solo: cor do campo rasteiro [clara, escura] · cobre: [cor, quanto] camada por cima da terra (neve, areia, grama)
export const BIOMAS = {
  semiarido: { pedra: C(.33, .225, .14), encosta: [.26, .46], arb: ['folha', C(.10, .13, .04), C(.24, .24, .09)], arv: ['copa', C(.09, .13, .04), C(.20, .22, .08)], capim: [C(.34, .33, .12), C(.62, .48, .20)], qtd: 1, solo: [C(.86, .78, .66), C(.50, .56, .33)], cobre: [C(0, 0, 0), 0] },
  deserto: { pedra: C(.42, .25, .14), encosta: [.42, .62], arb: ['seco', C(.20, .17, .08), C(.36, .30, .15)], arv: ['copa', C(.12, .15, .05), C(.22, .23, .10)], capim: [C(.46, .38, .18), C(.70, .56, .30)], qtd: .22, solo: [C(1, 1, 1), C(.86, .84, .80)], cobre: [C(.60, .41, .235), .85] },
  verde: { pedra: C(.21, .20, .16), encosta: [.34, .54], arb: ['folha', C(.05, .10, .02), C(.14, .20, .05)], arv: ['copa', C(.045, .09, .02), C(.13, .19, .05)], capim: [C(.10, .19, .04), C(.30, .40, .11)], qtd: 2.4, solo: [C(1, 1, 1), C(.72, .82, .62)], cobre: [C(.125, .165, .05), .72] },
  neve: { pedra: C(.17, .175, .19), encosta: [.33, .50], arb: ['seco', C(.09, .08, .06), C(.17, .15, .12)], arv: ['pinheiro', C(.022, .055, .032), C(.06, .10, .06)], capim: [C(.34, .31, .24), C(.56, .52, .43)], qtd: .18, solo: [C(1, 1, 1), C(.90, .93, .97)], cobre: [C(.74, .80, .90), .94] },
};
const acha = (T, n, oq) => { if (!T[n]) throw new Error(`${oq} "${n}" não existe. Use: ${Object.keys(T).join(', ')}`); return T[n]; };
export const hora = (n = 'entardecer') => acha(HORAS, n, 'horário'), bioma = (n = 'semiarido') => acha(BIOMAS, n, 'bioma');
export const matCeu = (h, SOL = h.dir, NEVOA = h.nv) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  uniforms: { s: { value: SOL }, nv: { value: NEVOA }, me: { value: h.meio }, ze: { value: h.zen }, ha: { value: h.halo }, di: { value: h.disco }, ne: { value: h.nuE }, nc: { value: h.nuC }, nu: { value: h.nu }, es: { value: h.estrela } },
  vertexShader: 'varying vec3 d; void main(){ d=(modelMatrix*vec4(position,0.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 s,nv,me,ze,ha,di,ne,nc; uniform float nu,es; float h(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*n(p); p=p*2.03+7.1; a*=.5; } return r; }
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.), m=max(dot(v,normalize(s)),0.); vec3 c=mix(nv,me,smoothstep(0.,.22,y)); c=mix(c,ze,smoothstep(.12,.75,y)); c+=ha*(.55*pow(m,6.)+.9*pow(m,60.))+di*smoothstep(.9988,.9995,m);
      if(es>0.){ vec3 q=v*170., i=floor(q); float r=fract(sin(dot(i,vec3(12.99,78.23,37.7)))*43758.5); c+=es*vec3(.8,.9,1.)*step(.9965,r)*smoothstep(.42,.05,length(fract(q)-.5))*(.25+1.6*fract(r*917.))*smoothstep(.02,.3,y); }
      vec2 p=v.xz/(y+.16); float q=fb(p*vec2(.8,1.7)+3.), q2=fb(p*vec2(.8,1.7)+3.+normalize(s).xz*.18); float k=smoothstep(nu,nu+.27,q)*smoothstep(.02,.2,y); float lz=clamp((q-q2)*4.+.45,0.,1.); vec3 nuv=mix(ne,nc,lz*(.45+.55*m)); c=mix(c,nuv,k*.8); gl_FragColor=vec4(c,1.); }` });
export function ambiente(F, h, SOL, NEVOA) { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 40, 24), matCeu(h, SOL, NEVOA))); const p = new THREE.Mesh(new THREE.CircleGeometry(45, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: h.chao })); p.position.y = -2; s.add(p); return new THREE.PMREMGenerator(F.r).fromScene(s, .01, .1, 200).texture; }
export function ilumina(F, h, SOL) { F.solDir.copy(SOL); F.sol.color.copy(h.sol[0]); F.sol.intensity = h.sol[1]; F.ceu.color.copy(h.ceu[0]); F.ceu.intensity = h.ceu[1]; F.contra.visible = false; F.contra.intensity = 0; }
