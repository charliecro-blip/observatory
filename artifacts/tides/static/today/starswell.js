// Astrowaves for Scriptable. Pick one or two things you want to make room for; Astrowaves finds
// the good windows in your sky and nudges you before each one. Computed on the phone.
// Settings: change these and save. What you want help with is set in the app (tap "Change").
const SETTINGS = {
  city: 'Austin', lat: 30.2672, lon: -97.7431, tz: 'America/Chicago',
  wake: 6.5, sleep: 22.5,   // waking hours, as decimal hours; windows stay inside these
  lead: 10,                 // minutes of notice before a window
  goals: [{ want: 'meditate', times: 4, per: 'week', precision: 'moment' }],  // used until you choose in the app
  focus: 'day', notify: false, web: 'https://compass.day/today'
};
var Astronomy = (function () { var module = { exports: {} }, exports = module.exports; var define; /*
 MIT


    Astronomy library for JavaScript (browser and Node.js).
    https://github.com/cosinekitty/astronomy

    MIT License

    Copyright (c) 2019-2023 Don Cross <cosinekitty@gmail.com>

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
*/
var $jscomp=$jscomp||{};$jscomp.scope={};$jscomp.createTemplateTagFirstArg=function(r){return r.raw=r};$jscomp.createTemplateTagFirstArgWithRaw=function(r,u){r.raw=u;return r};$jscomp.arrayIteratorImpl=function(r){var u=0;return function(){return u<r.length?{done:!1,value:r[u++]}:{done:!0}}};$jscomp.arrayIterator=function(r){return{next:$jscomp.arrayIteratorImpl(r)}};$jscomp.makeIterator=function(r){var u="undefined"!=typeof Symbol&&Symbol.iterator&&r[Symbol.iterator];return u?u.call(r):$jscomp.arrayIterator(r)};
$jscomp.getGlobal=function(r){r=["object"==typeof globalThis&&globalThis,r,"object"==typeof window&&window,"object"==typeof self&&self,"object"==typeof global&&global];for(var u=0;u<r.length;++u){var e=r[u];if(e&&e.Math==Math)return e}throw Error("Cannot find global object");};$jscomp.global=$jscomp.getGlobal(this);$jscomp.ASSUME_ES5=!1;$jscomp.ASSUME_NO_NATIVE_MAP=!1;$jscomp.ASSUME_NO_NATIVE_SET=!1;$jscomp.SIMPLE_FROUND_POLYFILL=!1;$jscomp.ISOLATE_POLYFILLS=!1;$jscomp.FORCE_POLYFILL_PROMISE=!1;
$jscomp.FORCE_POLYFILL_PROMISE_WHEN_NO_UNHANDLED_REJECTION=!1;$jscomp.defineProperty=$jscomp.ASSUME_ES5||"function"==typeof Object.defineProperties?Object.defineProperty:function(r,u,e){if(r==Array.prototype||r==Object.prototype)return r;r[u]=e.value;return r};$jscomp.IS_SYMBOL_NATIVE="function"===typeof Symbol&&"symbol"===typeof Symbol("x");$jscomp.TRUST_ES6_POLYFILLS=!$jscomp.ISOLATE_POLYFILLS||$jscomp.IS_SYMBOL_NATIVE;$jscomp.polyfills={};$jscomp.propertyToPolyfillSymbol={};
$jscomp.POLYFILL_PREFIX="$jscp$";var $jscomp$lookupPolyfilledValue=function(r,u){var e=$jscomp.propertyToPolyfillSymbol[u];if(null==e)return r[u];e=r[e];return void 0!==e?e:r[u]};$jscomp.polyfill=function(r,u,e,C){u&&($jscomp.ISOLATE_POLYFILLS?$jscomp.polyfillIsolated(r,u,e,C):$jscomp.polyfillUnisolated(r,u,e,C))};
$jscomp.polyfillUnisolated=function(r,u,e,C){e=$jscomp.global;r=r.split(".");for(C=0;C<r.length-1;C++){var A=r[C];if(!(A in e))return;e=e[A]}r=r[r.length-1];C=e[r];u=u(C);u!=C&&null!=u&&$jscomp.defineProperty(e,r,{configurable:!0,writable:!0,value:u})};
$jscomp.polyfillIsolated=function(r,u,e,C){var A=r.split(".");r=1===A.length;C=A[0];C=!r&&C in $jscomp.polyfills?$jscomp.polyfills:$jscomp.global;for(var w=0;w<A.length-1;w++){var Q=A[w];if(!(Q in C))return;C=C[Q]}A=A[A.length-1];e=$jscomp.IS_SYMBOL_NATIVE&&"es6"===e?C[A]:null;u=u(e);null!=u&&(r?$jscomp.defineProperty($jscomp.polyfills,A,{configurable:!0,writable:!0,value:u}):u!==e&&(void 0===$jscomp.propertyToPolyfillSymbol[A]&&($jscomp.propertyToPolyfillSymbol[A]=$jscomp.IS_SYMBOL_NATIVE?$jscomp.global.Symbol(A):
$jscomp.POLYFILL_PREFIX+A),$jscomp.defineProperty(C,$jscomp.propertyToPolyfillSymbol[A],{configurable:!0,writable:!0,value:u})))};$jscomp.polyfill("Math.log10",function(r){return r?r:function(u){return Math.log(u)/Math.LN10}},"es6","es3");$jscomp.polyfill("Number.isFinite",function(r){return r?r:function(u){return"number"!==typeof u?!1:!isNaN(u)&&Infinity!==u&&-Infinity!==u}},"es6","es3");
$jscomp.polyfill("Math.hypot",function(r){return r?r:function(u){if(2>arguments.length)return arguments.length?Math.abs(arguments[0]):0;var e,C,A;for(e=A=0;e<arguments.length;e++)A=Math.max(A,Math.abs(arguments[e]));if(1E100<A||1E-100>A){if(!A)return A;for(e=C=0;e<arguments.length;e++){var w=Number(arguments[e])/A;C+=w*w}return Math.sqrt(C)*A}for(e=C=0;e<arguments.length;e++)w=Number(arguments[e]),C+=w*w;return Math.sqrt(C)}},"es6","es3");
$jscomp.polyfill("Number.MAX_SAFE_INTEGER",function(){return 9007199254740991},"es6","es3");$jscomp.polyfill("Number.isInteger",function(r){return r?r:function(u){return Number.isFinite(u)?u===Math.floor(u):!1}},"es6","es3");$jscomp.polyfill("Number.isSafeInteger",function(r){return r?r:function(u){return Number.isInteger(u)&&Math.abs(u)<=Number.MAX_SAFE_INTEGER}},"es6","es3");
$jscomp.polyfill("Math.cbrt",function(r){return r?r:function(u){if(0===u)return u;u=Number(u);var e=Math.pow(Math.abs(u),1/3);return 0>u?-e:e}},"es6","es3");
(function(r){"object"===typeof exports&&"undefined"!==typeof module?module.exports=r():"function"===typeof define&&define.amd?define([],r):("undefined"!==typeof window?window:"undefined"!==typeof global?global:"undefined"!==typeof self?self:this).Astronomy=r()})(function(){return function(){function r(u,e,C){function A(N,T){if(!e[N]){if(!u[N]){var ka="function"==typeof require&&require;if(!T&&ka)return ka(N,!0);if(w)return w(N,!0);T=Error("Cannot find module '"+N+"'");throw T.code="MODULE_NOT_FOUND",
T;}T=e[N]={exports:{}};u[N][0].call(T.exports,function(sa){return A(u[N][1][sa]||sa)},T,T.exports,r,u,e,C)}return e[N].exports}for(var w="function"==typeof require&&require,Q=0;Q<C.length;Q++)A(C[Q]);return A}return r}()({1:[function(r,u,e){function C(a){switch(a){case m.Sun:return 2.959122082855911E-4;case m.Mercury:return 4.912547451450812E-11;case m.Venus:return 7.243452486162703E-10;case m.Earth:return 8.887692390113509E-10;case m.Moon:return 1.093189565989891E-11;case m.EMB:return 8.997011346712498E-10;
case m.Mars:return 9.549535105779258E-11;case m.Jupiter:return 2.825345909524226E-7;case m.Saturn:return 8.459715185680659E-8;case m.Uranus:return 1.292024916781969E-8;case m.Neptune:return 1.524358900784276E-8;case m.Pluto:return 2.18869976542597E-12;default:throw"Do not know mass product for body: "+a;}}function A(a){if(!0!==a&&!1!==a)throw console.trace(),"Value is not boolean: "+a;return a}function w(a){if(!Number.isFinite(a))throw console.trace(),"Value is not a finite number: "+a;return a}function Q(a){return a-
Math.floor(a)}function N(a,b){var c=a.x*a.x+a.y*a.y+a.z*a.z;if(1E-8>Math.abs(c))throw"AngleBetween: first vector is too short.";var d=b.x*b.x+b.y*b.y+b.z*b.z;if(1E-8>Math.abs(d))throw"AngleBetween: second vector is too short.";a=(a.x*b.x+a.y*b.y+a.z*b.z)/Math.sqrt(c*d);return-1>=a?180:1<=a?0:e.RAD2DEG*Math.acos(a)}function T(a){a=ld.indexOf(a);return 0<=a?md[a]:null}function ka(a){return(a=T(a))&&0<a.dist?a:null}function sa(a){var b=2E3+(a-14)/365.24217;if(-500>b)return a=(b-1820)/100,-20+32*a*a;
if(500>b){a=b/100;b=a*a;var c=a*b;return 10583.6-1014.41*a+33.78311*b-5.952053*c-.1798452*b*b+.022174192*b*c+.0090316521*c*c}if(1600>b)return a=(b-1E3)/100,b=a*a,c=a*b,1574.2-556.01*a+71.23472*b+.319781*c-.8503463*b*b-.005050998*b*c+.0083572073*c*c;if(1700>b)return a=b-1600,b=a*a,120-.9808*a-.01532*b+a*b/7129;if(1800>b)return a=b-1700,b=a*a,8.83+.1603*a-.0059285*b+1.3336E-4*a*b-b*b/1174E3;if(1860>b){a=b-1800;b=a*a;c=a*b;var d=b*b;return 13.72-.332447*a+.0068612*b+.0041116*c-3.7436E-4*d+1.21272E-5*
b*c-1.699E-7*c*c+8.75E-10*c*d}if(1900>b)return a=b-1860,b=a*a,c=a*b,7.62+.5737*a-.251754*b+.01680668*c-4.473624E-4*b*b+b*c/233174;if(1920>b)return a=b-1900,b=a*a,-2.79+1.494119*a-.0598939*b+.0061966*a*b-1.97E-4*b*b;if(1941>b)return a=b-1920,b=a*a,21.2+.84493*a-.0761*b+.0020936*a*b;if(1961>b)return a=b-1950,b=a*a,29.07+.407*a-b/233+a*b/2547;if(1986>b)return a=b-1975,b=a*a,45.45+1.067*a-b/260-a*b/718;if(2005>b)return a=b-2E3,b=a*a,c=a*b,63.86+.3345*a-.060374*b+.0017275*c+6.51814E-4*b*b+2.373599E-5*
b*c;if(2050>b)return a=b-2E3,62.92+.32217*a+.005589*a*a;if(2150>b)return a=(b-1820)/100,-20+32*a*a-.5628*(2150-b);a=(b-1820)/100;return-20+32*a*a}function Vb(a){return a+Wb(a)/86400}function v(a){return a instanceof O?a:new O(a)}function Xb(a){a=a.tt/36525;return(((((-4.34E-8*a-5.76E-7)*a+.0020034)*a-1.831E-4)*a-46.836769)*a+84381.406)/3600}function da(a){if(!$a||1E-6<Math.abs($a.tt-a.tt)){var b=a.tt/36525;var c=(1287104.79305+1.295965810481E8*b)%1296E3*4.84813681109536E-6;var d=(335779.526232+1.7395272628478E9*
b)%1296E3*4.84813681109536E-6,f=(450160.398036-6962890.5431*b)%1296E3*4.84813681109536E-6,g=Math.sin(f),h=Math.cos(f),l=(-172064161-174666*b)*g+33386*h,k=(92052331+9086*b)*h+15377*g;h=2*(d-(1072260.70369+1.602961601209E9*b)%1296E3*4.84813681109536E-6+f);g=Math.sin(h);h=Math.cos(h);l+=(-13170906-1675*b)*g-13696*h;k+=(5730336-3015*b)*h-4587*g;h=2*(d+f);g=Math.sin(h);h=Math.cos(h);l+=(-2276413-234*b)*g+2796*h;k+=(978459-485*b)*h+1374*g;h=2*f;g=Math.sin(h);h=Math.cos(h);l+=(2074554+207*b)*g-698*h;k+=
(-897492+470*b)*h-291*g;g=Math.sin(c);h=Math.cos(c);c=-1.35E-4+1E-7*(l+((1475877-3633*b)*g+11817*h));b=3.88E-4+1E-7*(k+((73871-184*b)*h-1924*g));g=Xb(a);$a={tt:a.tt,dpsi:c,deps:b,ee:c*Math.cos(g*e.DEG2RAD)/15,mobl:g,tobl:g+b/3600}}return $a}function Yb(a,b){var c=a*e.DEG2RAD;a=Math.cos(c);c=Math.sin(c);return[b[0],b[1]*a-b[2]*c,b[1]*c+b[2]*a]}function ea(a){function b(D,G,P,fa){for(var L=[],ta=0;ta<=G-D;++ta){var ua=L,ub=ua.push,vb,Zb=P,nd=fa,$b=[];for(vb=0;vb<=nd-Zb;++vb)$b.push(0);ub.call(ua,{min:Zb,
array:$b})}return{min:D,array:L}}function c(D,G,P){D=D.array[G-D.min];return D.array[P-D.min]}function d(D,G,P){D=y.array[D-y.min];D.array[G-D.min]=P}function f(D,G,P){D=x.array[D-x.min];D.array[G-D.min]=P}function g(D,G,P,fa,L){L(D*P-G*fa,G*P+D*fa)}function h(D){return Math.sin(U*D)}function l(D,G,P,fa){var L={x:1,y:0};D=[0,D,G,P,fa];for(G=1;4>=G;++G)0!==D[G]&&g(L.x,L.y,c(y,D[G],G),c(x,D[G],G),function(ta,ua){return L.x=ta,L.y=ua});return L}function k(D,G,P,fa,L,ta,ua,ub){L=l(L,ta,ua,ub);q+=D*L.y;
t+=G*L.y;ab+=P*L.x;va+=fa*L.x}++e.CalcMoonCount;a=a.tt/36525;var n,p,q,t,y=b(-6,6,1,4),x=b(-6,6,1,4);var z=a*a;var ab=t=q=0;var va=3422.7;var la=h(.19833+.05611*a);var ha=h(.27869+.04508*a);var V=h(.16827-.36903*a);var ba=h(.34734-5.37261*a);var La=h(.10498-5.37899*a);var bb=h(.42681-.41855*a),od=h(.14943-5.37511*a);var cb=.84*la+.31*ha+14.27*V+7.26*ba+.28*La+.24*bb;var wb=2.94*la+.31*ha+14.27*V+9.34*ba+1.12*La+.83*bb;var db=-6.4*la-1.89*bb;ha=.21*la+.31*ha+14.27*V-88.7*ba-15.3*La+.24*bb-1.86*od;
V=cb-db;la=-3.332E-6*h(.59734-5.37261*a)-5.39E-7*h(.35498-5.37899*a)-6.4E-8*h(.39943-5.37511*a);cb=U*Q(.60643382+1336.85522467*a-3.13E-6*z)+cb/ia;wb=U*Q(.37489701+1325.55240982*a+2.565E-5*z)+wb/ia;db=U*Q(.99312619+99.99735956*a-4.4E-7*z)+db/ia;ha=U*Q(.25909118+1342.2278298*a-8.92E-6*z)+ha/ia;La=U*Q(.82736186+1236.85308708*a-3.97E-6*z)+V/ia;for(n=1;4>=n;++n){switch(n){case 1:V=wb;z=4;ba=1.000002208;break;case 2:V=db;z=3;ba=.997504612-.002495388*a;break;case 3:V=ha;z=4;ba=1.000002708+139.978*la;break;
case 4:V=La;z=6;ba=1;break;default:throw"Internal error: I = "+n;}d(0,n,1);d(1,n,Math.cos(V)*ba);f(0,n,0);f(1,n,Math.sin(V)*ba);for(p=2;p<=z;++p)g(c(y,p-1,n),c(x,p-1,n),c(y,1,n),c(x,1,n),function(D,G){return d(p,n,D),f(p,n,G)});for(p=1;p<=z;++p)d(-p,n,c(y,p,n)),f(-p,n,-c(x,p,n))}k(13.902,14.06,-.001,.2607,0,0,0,4);k(.403,-4.01,.394,.0023,0,0,0,3);k(2369.912,2373.36,.601,28.2333,0,0,0,2);k(-125.154,-112.79,-.725,-.9781,0,0,0,1);k(1.979,6.98,-.445,.0433,1,0,0,4);k(191.953,192.72,.029,3.0861,1,0,0,2);
k(-8.466,-13.51,.455,-.1093,1,0,0,1);k(22639.5,22609.07,.079,186.5398,1,0,0,0);k(18.609,3.59,-.094,.0118,1,0,0,-1);k(-4586.465,-4578.13,-.077,34.3117,1,0,0,-2);k(3.215,5.44,.192,-.0386,1,0,0,-3);k(-38.428,-38.64,.001,.6008,1,0,0,-4);k(-.393,-1.43,-.092,.0086,1,0,0,-6);k(-.289,-1.59,.123,-.0053,0,1,0,4);k(-24.42,-25.1,.04,-.3,0,1,0,2);k(18.023,17.93,.007,.1494,0,1,0,1);k(-668.146,-126.98,-1.302,-.3997,0,1,0,0);k(.56,.32,-.001,-.0037,0,1,0,-1);k(-165.145,-165.06,.054,1.9178,0,1,0,-2);k(-1.877,-6.46,
-.416,.0339,0,1,0,-4);k(.213,1.02,-.074,.0054,2,0,0,4);k(14.387,14.78,-.017,.2833,2,0,0,2);k(-.586,-1.2,.054,-.01,2,0,0,1);k(769.016,767.96,.107,10.1657,2,0,0,0);k(1.75,2.01,-.018,.0155,2,0,0,-1);k(-211.656,-152.53,5.679,-.3039,2,0,0,-2);k(1.225,.91,-.03,-.0088,2,0,0,-3);k(-30.773,-34.07,-.308,.3722,2,0,0,-4);k(-.57,-1.4,-.074,.0109,2,0,0,-6);k(-2.921,-11.75,.787,-.0484,1,1,0,2);k(1.267,1.52,-.022,.0164,1,1,0,1);k(-109.673,-115.18,.461,-.949,1,1,0,0);k(-205.962,-182.36,2.056,1.4437,1,1,0,-2);k(.233,
.36,.012,-.0025,1,1,0,-3);k(-4.391,-9.66,-.471,.0673,1,1,0,-4);k(.283,1.53,-.111,.006,1,-1,0,4);k(14.577,31.7,-1.54,.2302,1,-1,0,2);k(147.687,138.76,.679,1.1528,1,-1,0,0);k(-1.089,.55,.021,0,1,-1,0,-1);k(28.475,23.59,-.443,-.2257,1,-1,0,-2);k(-.276,-.38,-.006,-.0036,1,-1,0,-3);k(.636,2.27,.146,-.0102,1,-1,0,-4);k(-.189,-1.68,.131,-.0028,0,2,0,2);k(-7.486,-.66,-.037,-.0086,0,2,0,0);k(-8.096,-16.35,-.74,.0918,0,2,0,-2);k(-5.741,-.04,0,-9E-4,0,0,2,2);k(.255,0,0,0,0,0,2,1);k(-411.608,-.2,0,-.0124,0,0,
2,0);k(.584,.84,0,.0071,0,0,2,-1);k(-55.173,-52.14,0,-.1052,0,0,2,-2);k(.254,.25,0,-.0017,0,0,2,-3);k(.025,-1.67,0,.0031,0,0,2,-4);k(1.06,2.96,-.166,.0243,3,0,0,2);k(36.124,50.64,-1.3,.6215,3,0,0,0);k(-13.193,-16.4,.258,-.1187,3,0,0,-2);k(-1.187,-.74,.042,.0074,3,0,0,-4);k(-.293,-.31,-.002,.0046,3,0,0,-6);k(-.29,-1.45,.116,-.0051,2,1,0,2);k(-7.649,-10.56,.259,-.1038,2,1,0,0);k(-8.627,-7.59,.078,-.0192,2,1,0,-2);k(-2.74,-2.54,.022,.0324,2,1,0,-4);k(1.181,3.32,-.212,.0213,2,-1,0,2);k(9.703,11.67,-.151,
.1268,2,-1,0,0);k(-.352,-.37,.001,-.0028,2,-1,0,-1);k(-2.494,-1.17,-.003,-.0017,2,-1,0,-2);k(.36,.2,-.012,-.0043,2,-1,0,-4);k(-1.167,-1.25,.008,-.0106,1,2,0,0);k(-7.412,-6.12,.117,.0484,1,2,0,-2);k(-.311,-.65,-.032,.0044,1,2,0,-4);k(.757,1.82,-.105,.0112,1,-2,0,2);k(2.58,2.32,.027,.0196,1,-2,0,0);k(2.533,2.4,-.014,-.0212,1,-2,0,-2);k(-.344,-.57,-.025,.0036,0,3,0,-2);k(-.992,-.02,0,0,1,0,2,2);k(-45.099,-.02,0,-.001,1,0,2,0);k(-.179,-9.52,0,-.0833,1,0,2,-2);k(-.301,-.33,0,.0014,1,0,2,-4);k(-6.382,-3.37,
0,-.0481,1,0,-2,2);k(39.528,85.13,0,-.7136,1,0,-2,0);k(9.366,.71,0,-.0112,1,0,-2,-2);k(.202,.02,0,0,1,0,-2,-4);k(.415,.1,0,.0013,0,1,2,0);k(-2.152,-2.26,0,-.0066,0,1,2,-2);k(-1.44,-1.3,0,.0014,0,1,-2,2);k(.384,-.04,0,0,0,1,-2,-2);k(1.938,3.6,-.145,.0401,4,0,0,0);k(-.952,-1.58,.052,-.013,4,0,0,-2);k(-.551,-.94,.032,-.0097,3,1,0,0);k(-.482,-.57,.005,-.0045,3,1,0,-2);k(.681,.96,-.026,.0115,3,-1,0,0);k(-.297,-.27,.002,-9E-4,2,2,0,-2);k(.254,.21,-.003,0,2,-2,0,-2);k(-.25,-.22,.004,.0014,1,3,0,-2);k(-3.996,
0,0,4E-4,2,0,2,0);k(.557,-.75,0,-.009,2,0,2,-2);k(-.459,-.38,0,-.0053,2,0,-2,2);k(-1.298,.74,0,4E-4,2,0,-2,0);k(.538,1.14,0,-.0141,2,0,-2,-2);k(.263,.02,0,0,1,1,2,0);k(.426,.07,0,-6E-4,1,1,-2,-2);k(-.304,.03,0,3E-4,1,-1,2,0);k(-.372,-.19,0,-.0027,1,-1,-2,2);k(.418,0,0,0,0,0,4,0);k(-.33,-.04,0,0,3,0,2,0);z=-526.069*l(0,0,1,-2).y;z+=-3.352*l(0,0,1,-4).y;z+=44.297*l(1,0,1,-2).y;z+=-6*l(1,0,1,-4).y;z+=20.599*l(-1,0,1,0).y;z+=-30.598*l(-1,0,1,-2).y;z+=-24.649*l(-2,0,1,0).y;z+=-2*l(-2,0,1,-2).y;z+=-22.571*
l(0,1,1,-2).y;z+=10.985*l(0,-1,1,-2).y;q+=.82*h(.7736-62.5512*a)+.31*h(.0466-125.1025*a)+.35*h(.5785-25.1042*a)+.66*h(.4591+1335.8075*a)+.64*h(.313-91.568*a)+1.14*h(.148+1331.2898*a)+.21*h(.5918+1056.5859*a)+.44*h(.5784+1322.8595*a)+.24*h(.2275-5.7374*a)+.28*h(.2965+2.6929*a)+.33*h(.3132+6.3368*a);a=ha+t/ia;a=(1.000002708+139.978*la)*(18518.511+1.189+ab)*Math.sin(a)-6.24*Math.sin(3*a)+z;return{geo_eclip_lon:U*Q((cb+q/ia)/U),geo_eclip_lat:Math.PI/648E3*a,distance_au:ia*pd/(.999953253*va)}}function ac(a,
b){return[a.rot[0][0]*b[0]+a.rot[1][0]*b[1]+a.rot[2][0]*b[2],a.rot[0][1]*b[0]+a.rot[1][1]*b[1]+a.rot[2][1]*b[2],a.rot[0][2]*b[0]+a.rot[1][2]*b[1]+a.rot[2][2]*b[2]]}function wa(a,b,c){b=Ma(b,c);return ac(b,a)}function Ma(a,b){a=a.tt/36525;var c=84381.406,d=((((3.337E-7*a-4.67E-7)*a-.00772503)*a+.0512623)*a-.025754)*a+c;c*=4.84813681109536E-6;var f=((((-9.51E-8*a+1.32851E-4)*a-.00114045)*a-1.0790069)*a+5038.481507)*a*4.84813681109536E-6;d*=4.84813681109536E-6;var g=((((-5.6E-8*a+1.70663E-4)*a-.00121197)*
a-2.3814292)*a+10.556403)*a*4.84813681109536E-6;a=Math.sin(c);c=Math.cos(c);var h=Math.sin(-f);f=Math.cos(-f);var l=Math.sin(-d);d=Math.cos(-d);var k=Math.sin(g),n=Math.cos(g);g=n*f-h*k*d;var p=n*h*c+k*d*f*c-a*k*l,q=n*h*a+k*d*f*a+c*k*l,t=-k*f-h*n*d,y=-k*h*c+n*d*f*c-a*n*l;k=-k*h*a+n*d*f*a+c*n*l;h*=l;n=-l*f*c-a*d;a=-l*f*a+d*c;if(b===F.Into2000)return new J([[g,p,q],[t,y,k],[h,n,a]]);if(b===F.From2000)return new J([[g,t,h],[p,y,n],[q,k,a]]);throw"Invalid precess direction";}function ca(a){if(!eb||eb.tt!==
a.tt){var b=a.tt/36525,c=15*da(a).ee,d=(.779057273264+.00273781191135448*a.ut+a.ut%1)%1*360;0>d&&(d+=360);b=((c+.014506+((((-3.68E-8*b-2.9956E-5)*b-4.4E-7)*b+1.3915817)*b+4612.156534)*b)/3600+d)%360/15;0>b&&(b+=24);eb={tt:a.tt,st:b}}return eb.st}function bc(a){a=v(a);return ca(a)}function xb(a,b){var c=a.latitude*e.DEG2RAD,d=Math.sin(c);c=Math.cos(c);var f=1/Math.hypot(c,.996647180302104*d),g=a.height/1E3,h=6378.1366*f+g;b=(15*b+a.longitude)*e.DEG2RAD;a=Math.sin(b);b=Math.cos(b);return{pos:[h*c*b/
e.KM_PER_AU,h*c*a/e.KM_PER_AU,(6335.438815127603*f+g)*d/e.KM_PER_AU],vel:[-7.292115E-5*h*c*a*86400/e.KM_PER_AU,7.292115E-5*h*c*b*86400/e.KM_PER_AU,0]}}function xa(a,b,c){b=Na(b,c);return ac(b,a)}function Na(a,b){a=da(a);var c=a.mobl*e.DEG2RAD,d=a.tobl*e.DEG2RAD,f=4.84813681109536E-6*a.dpsi;a=Math.cos(c);c=Math.sin(c);var g=Math.cos(d),h=Math.sin(d);d=Math.cos(f);var l=Math.sin(f);f=-l*a;var k=-l*c,n=l*g,p=d*a*g+c*h,q=d*c*g-a*h;l*=h;var t=d*a*h-c*g;a=d*c*h+a*g;if(b===F.From2000)return new J([[d,n,
l],[f,p,t],[k,q,a]]);if(b===F.Into2000)return new J([[d,f,k],[n,p,q],[l,t,a]]);throw"Invalid precess direction";}function fb(a,b,c){return c===F.Into2000?wa(xa(a,b,c),b,c):xa(wa(a,b,c),b,c)}function cc(a,b){var c=ca(a);b=xb(b,c).pos;return fb(b,a,F.Into2000)}function qd(a){if(!(a instanceof Array)||3!==a.length)return!1;for(var b=0;3>b;++b){if(!(a[b]instanceof Array)||3!==a[b].length)return!1;for(var c=0;3>c;++c)if(!Number.isFinite(a[b][c]))return!1}return!0}function yb(a,b){return new E(a[0],a[1],
a[2],b)}function dc(a,b){b=yb(a,b);var c=b.x*b.x+b.y*b.y,d=Math.sqrt(c+b.z*b.z);if(0===c){if(0===b.z)throw"Indeterminate sky coordinates";return new gb(0,0>b.z?-90:90,d,b)}var f=e.RAD2HOUR*Math.atan2(b.y,b.x);0>f&&(f+=24);return new gb(f,e.RAD2DEG*Math.atan2(a[2],Math.sqrt(c)),d,b)}function ya(a,b){var c=a*e.DEG2RAD;a=Math.cos(c);c=Math.sin(c);return[a*b[0]+c*b[1],a*b[1]-c*b[0],b[2]]}function hb(a,b,c,d,f){a=v(a);za(b);w(c);w(d);var g=Math.sin(b.latitude*e.DEG2RAD),h=Math.cos(b.latitude*e.DEG2RAD),
l=Math.sin(b.longitude*e.DEG2RAD),k=Math.cos(b.longitude*e.DEG2RAD);b=Math.sin(d*e.DEG2RAD);var n=Math.cos(d*e.DEG2RAD),p=Math.sin(c*e.HOUR2RAD),q=Math.cos(c*e.HOUR2RAD),t=[h*k,h*l,g];g=[-g*k,-g*l,h];l=[l,-k,0];h=-15*ca(a);a=ya(h,t);t=ya(h,g);l=ya(h,l);b=[n*q,n*p,b];p=b[0]*a[0]+b[1]*a[1]+b[2]*a[2];n=b[0]*t[0]+b[1]*t[1]+b[2]*t[2];t=b[0]*l[0]+b[1]*l[1]+b[2]*l[2];q=Math.hypot(n,t);0<q?(n=-e.RAD2DEG*Math.atan2(t,n),0>n&&(n+=360)):n=0;p=e.RAD2DEG*Math.atan2(q,p);q=d;if(f&&(d=p,f=Oa(f,90-p),p-=f,0<f&&3E-4<
p)){c=Math.sin(p*e.DEG2RAD);q=Math.cos(p*e.DEG2RAD);t=Math.sin(d*e.DEG2RAD);d=Math.cos(d*e.DEG2RAD);f=[];for(l=0;3>l;++l)f.push((b[l]-d*a[l])/t*c+a[l]*q);q=Math.hypot(f[0],f[1]);0<q?(c=e.RAD2HOUR*Math.atan2(f[1],f[0]),0>c&&(c+=24)):c=0;q=e.RAD2DEG*Math.atan2(f[2],q)}return new ec(n,90-p,c,q)}function za(a){if(!(a instanceof zb))throw"Not an instance of the Observer class: "+a;w(a.latitude);w(a.longitude);w(a.height);if(-90>a.latitude||90<a.latitude)throw"Latitude "+a.latitude+" is out of range. Must be -90..+90.";
return a}function fc(a){a=v(a).AddDays(-1/e.C_AUDAY);var b=Aa(M.Earth,a),c=$jscomp.makeIterator(fb([-b.x,-b.y,-b.z],a,F.From2000));b=c.next().value;var d=c.next().value,f=c.next().value,g=e.DEG2RAD*da(a).tobl;c=Math.cos(g);g=Math.sin(g);a=new E(b,d,f,a);return Ab(a,c,g)}function Pa(a,b,c,d,f){za(c);A(d);A(f);b=v(b);c=cc(b,c);a=W(a,b,f);a=[a.x-c[0],a.y-c[1],a.z-c[2]];if(!d)return dc(a,b);d=fb(a,b,F.From2000);return dc(d,b)}function Ab(a,b,c){var d=a.x,f=a.y*b+a.z*c;c=-a.y*c+a.z*b;var g=Math.hypot(d,
f);b=0;0<g&&(b=e.RAD2DEG*Math.atan2(f,d),0>b&&(b+=360));g=e.RAD2DEG*Math.atan2(c,g);a=new E(d,f,c,a.t);return new gc(a,g,b)}function Qa(a){var b=da(a.t),c=wa([a.x,a.y,a.z],a.t,F.From2000),d=$jscomp.makeIterator(xa(c,a.t,F.From2000));c=d.next().value;var f=d.next().value;d=d.next().value;a=new E(c,f,d,a.t);b=b.tobl*e.DEG2RAD;return Ab(a,Math.cos(b),Math.sin(b))}function Y(a){a=v(a);var b=ea(a),c=b.distance_au*Math.cos(b.geo_eclip_lat);b=[c*Math.cos(b.geo_eclip_lon),c*Math.sin(b.geo_eclip_lon),b.distance_au*
Math.sin(b.geo_eclip_lat)];b=Yb(Xb(a),b);b=wa(b,a,F.Into2000);return new E(b[0],b[1],b[2],a)}function ib(a){var b=v(a);a=ea(b);var c=a.distance_au*Math.cos(a.geo_eclip_lat),d=[c*Math.cos(a.geo_eclip_lon),c*Math.sin(a.geo_eclip_lon),a.distance_au*Math.sin(a.geo_eclip_lat)];c=da(b);d=Yb(c.mobl,d);d=xa(d,b,F.From2000);b=yb(d,b);c=c.tobl*e.DEG2RAD;b=Ab(b,Math.cos(c),Math.sin(c));return new Ba(b.elat,b.elon,a.distance_au)}function Ra(a){a=v(a);var b=a.AddDays(-1E-5),c=a.AddDays(1E-5);b=Y(b);c=Y(c);return new I((b.x+
c.x)/2,(b.y+c.y)/2,(b.z+c.z)/2,(c.x-b.x)/2E-5,(c.y-b.y)/2E-5,(c.z-b.z)/2E-5,a)}function Bb(a){a=v(a);var b=Ra(a);return new I(b.x/82.30056,b.y/82.30056,b.z/82.30056,b.vx/82.30056,b.vy/82.30056,b.vz/82.30056,a)}function ma(a,b,c){var d=1,f=0;a=$jscomp.makeIterator(a);for(var g=a.next();!g.done;g=a.next()){var h=0;g=$jscomp.makeIterator(g.value);for(var l=g.next();!l.done;l=g.next()){var k=$jscomp.makeIterator(l.value);l=k.next().value;var n=k.next().value;k=k.next().value;h+=l*Math.cos(n+b*k)}h*=d;
c&&(h%=U);f+=h;d*=b}return f}function Cb(a,b){var c=1,d=0,f=0,g=0;a=$jscomp.makeIterator(a);for(var h=a.next();!h.done;h=a.next()){var l=0,k=0;h=$jscomp.makeIterator(h.value);for(var n=h.next();!n.done;n=h.next()){var p=$jscomp.makeIterator(n.value);n=p.next().value;var q=p.next().value;p=p.next().value;q+=b*p;l+=n*p*Math.sin(q);0<g&&(k+=n*Math.cos(q))}f+=g*d*k-c*l;d=c;c*=b;++g}return f}function Db(a){return new B(a[0]+4.4036E-7*a[1]-1.90919E-7*a[2],-4.79966E-7*a[0]+.917482137087*a[1]-.397776982902*
a[2],.397776982902*a[1]+.917482137087*a[2])}function hc(a,b,c){var d=c*Math.cos(b);return[d*Math.cos(a),d*Math.sin(a),c*Math.sin(b)]}function Aa(a,b){var c=b.tt/365250,d=ma(a[0],c,!0),f=ma(a[1],c,!1);a=ma(a[2],c,!1);d=hc(d,f,a);return Db(d).ToAstroVector(b)}function Sa(a,b){var c=b/365250,d=ma(a[0],c,!0),f=ma(a[1],c,!1),g=ma(a[2],c,!1),h=Cb(a[0],c),l=Cb(a[1],c);c=Cb(a[2],c);var k=Math.cos(d),n=Math.sin(d),p=Math.cos(f),q=Math.sin(f);a=+(c*p*k)-g*q*k*l-g*p*n*h;h=+(c*p*n)-g*q*n*l+g*p*k*h;l=+(c*q)+g*
p*l;d=hc(d,f,g);f=[a/365250,h/365250,l/365250];d=Db(d);f=Db(f);return new X(b,d,f)}function jb(a,b,c,d){d/=d+2.959122082855911E-4;b=Aa(M[c],b);a.x+=d*b.x;a.y+=d*b.y;a.z+=d*b.z}function R(a,b,c,d){d/=d+2.959122082855911E-4;b=Sa(M[c],b);a.r.incr(b.r.mul(d));a.v.incr(b.v.mul(d));return b}function Ta(a,b,c){a=c.sub(a);c=a.quadrature();return a.mul(b/(c*Math.sqrt(c)))}function Ca(a,b,c,d){return new B(b.x+a*(c.x+a*d.x/2),b.y+a*(c.y+a*d.y/2),b.z+a*(c.z+a*d.z/2))}function Eb(a,b,c){return new B(b.x+a*c.x,
b.y+a*c.y,b.z+a*c.z)}function Fb(a,b){var c=a-b.tt,d=new Da(a),f=Ca(c,b.r,b.v,b.a),g=d.Acceleration(f).mean(b.a);f=Ca(c,b.r,b.v,g);b=b.v.add(g.mul(c));c=d.Acceleration(f);a=new Ua(a,f,b,c);return new ic(d,a)}function jc(a,b){a=Math.floor(a);return 0>a?0:a>=b?b-1:a}function Gb(a){var b=$jscomp.makeIterator(a);a=b.next().value;var c=$jscomp.makeIterator(b.next().value);var d=c.next().value;var f=c.next().value;c=c.next().value;var g=$jscomp.makeIterator(b.next().value);b=g.next().value;var h=g.next().value;
g=g.next().value;d=new X(a,new B(d,f,c),new B(b,h,g));a=new Da(d.tt);f=d.r.add(a.Sun.r);c=d.v.add(a.Sun.v);b=a.Acceleration(f);d=new Ua(d.tt,f,c,b);return new ic(a,d)}function kc(a,b,c){a=Gb(a);for(var d=Math.ceil((b-a.grav.tt)/c),f=0;f<d;++f)a=Fb(f+1===d?b:a.grav.tt+c,a.grav);return a}function Hb(a,b){var c=a.tt;var d=na[0][0];if(c<d||c>na[50][0])c=null;else{c=jc((c-d)/29200,50);if(!Ib[c]){d=Ib[c]=[];d[0]=Gb(na[c]).grav;d[200]=Gb(na[c+1]).grav;var f,g=d[0].tt;for(f=1;200>f;++f)d[f]=Fb(g+=146,d[f-
1]).grav;g=d[200].tt;var h=[];h[200]=d[200];for(f=199;0<f;--f)h[f]=Fb(g-=146,h[f+1]).grav;for(f=199;0<f;--f)g=f/200,d[f].r=d[f].r.mul(1-g).add(h[f].r.mul(g)),d[f].v=d[f].v.mul(1-g).add(h[f].v.mul(g)),d[f].a=d[f].a.mul(1-g).add(h[f].a.mul(g))}c=Ib[c]}if(d=c){f=jc((a.tt-d[0].tt)/146,200);c=d[f];g=d[f+1];var l=c.a.mean(g.a);f=Ca(a.tt-c.tt,c.r,c.v,l);d=Eb(a.tt-c.tt,c.v,l);h=Ca(a.tt-g.tt,g.r,g.v,l);g=Eb(a.tt-g.tt,g.v,l);l=(a.tt-c.tt)/146;c=f.mul(1-l).add(h.mul(l));d=d.mul(1-l).add(g.mul(l))}else{var k=
a.tt<na[0][0]?kc(na[0],a.tt,-146):kc(na[50],a.tt,146);c=k.grav.r;d=k.grav.v;k=k.bary}b&&(k||(k=new Da(a.tt)),c=c.sub(k.Sun.r),d=d.sub(k.Sun.v));return new I(c.x,c.y,c.z,d.x,d.y,d.z,a)}function kb(a,b){for(var c=a.tt+18262.5,d=[0,b.al[0]+c*b.al[1],0,0,0,0],f=$jscomp.makeIterator(b.a),g=f.next();!g.done;g=f.next()){var h=$jscomp.makeIterator(g.value);g=h.next().value;var l=h.next().value;h=h.next().value;d[0]+=g*Math.cos(l+c*h)}f=$jscomp.makeIterator(b.l);for(g=f.next();!g.done;g=f.next())h=$jscomp.makeIterator(g.value),
g=h.next().value,l=h.next().value,h=h.next().value,d[1]+=g*Math.sin(l+c*h);d[1]%=U;0>d[1]&&(d[1]+=U);f=$jscomp.makeIterator(b.z);for(g=f.next();!g.done;g=f.next())h=$jscomp.makeIterator(g.value),g=h.next().value,l=h.next().value,h=h.next().value,l+=c*h,d[2]+=g*Math.cos(l),d[3]+=g*Math.sin(l);f=$jscomp.makeIterator(b.zeta);for(g=f.next();!g.done;g=f.next())h=$jscomp.makeIterator(g.value),g=h.next().value,l=h.next().value,h=h.next().value,l+=c*h,d[4]+=g*Math.cos(l),d[5]+=g*Math.sin(l);f=d[0];h=d[1];
g=d[2];l=d[3];c=d[4];d=d[5];var k=Math.sqrt(b.mu/(f*f*f));b=h+g*Math.sin(h)-l*Math.cos(h);do{var n=Math.cos(b);var p=Math.sin(b);n=(h-b+g*p-l*n)/(1-g*n-l*p);b+=n}while(1E-12<=Math.abs(n));n=Math.cos(b);p=Math.sin(b);h=l*n-g*p;var q=-g*n-l*p,t=1/(1+q),y=1/(1+Math.sqrt(1-g*g-l*l));b=f*(n-g-y*l*h);h=f*(p-l+y*g*h);l=k*t*f*(-p-y*l*q);f=k*t*f*(+n+y*g*q);g=2*Math.sqrt(1-c*c-d*d);k=1-2*d*d;n=1-2*c*c;p=2*d*c;a=new I(b*k+h*p,b*p+h*n,(c*h-b*d)*g,l*k+f*p,l*p+f*n,(c*f-l*d)*g,a);return Ea(rd,a)}function Z(a,b){b=
v(b);if(a in M)return Aa(M[a],b);if(a===m.Pluto)return a=Hb(b,!0),new E(a.x,a.y,a.z,b);if(a===m.Sun)return new E(0,0,0,b);if(a===m.Moon){a=Aa(M.Earth,b);var c=Y(b);return new E(a.x+c.x,a.y+c.y,a.z+c.z,b)}if(a===m.EMB)return a=Aa(M.Earth,b),c=Y(b),new E(a.x+c.x/82.30056,a.y+c.y/82.30056,a.z+c.z/82.30056,b);if(a===m.SSB)return a=new E(0,0,0,b),jb(a,b,m.Jupiter,2.825345909524226E-7),jb(a,b,m.Saturn,8.459715185680659E-8),jb(a,b,m.Uranus,1.292024916781969E-8),jb(a,b,m.Neptune,1.524358900784276E-8),a;if(c=
ka(a))return a=new Ba(c.dec,15*c.ra,c.dist),lb(a,b);throw'HelioVector: Unknown body "'+a+'"';}function oa(a,b){var c=ka(a);if(c)return c.dist;b=v(b);return a in M?ma(M[a][2],b.tt/365250,!1):Z(a,b).Length()}function lc(a,b){for(var c=b,d=0,f=0;10>f;++f){var g=a(c);d=g.Length()/e.C_AUDAY;if(1<d)throw"Object is too distant for light-travel solver.";var h=b.AddDays(-d);d=Math.abs(h.tt-c.tt);if(1E-9>d)return g;c=h}throw"Light-travel time solver did not converge: dt = "+d;}function mc(a,b,c,d){A(d);a=v(a);
if(ka(c)){c=Z(c,a);if(d)return b=mb(b,a),d=new E(c.x-b.x,c.y-b.y,c.z-b.z,a),c=e.C_AUDAY/d.Length(),new E(d.x+b.vx/c,d.y+b.vy/c,d.z+b.vz/c,a);b=Z(b,a);return new E(c.x-b.x,c.y-b.y,c.z-b.z,a)}var f=d?new E(0,0,0,a):Z(b,a);var g=new nc(b,c,d,f);return lc(function(h){return g.Position(h)},a)}function W(a,b,c){A(c);b=v(b);switch(a){case m.Earth:return new E(0,0,0,b);case m.Moon:return Y(b);default:return a=mc(b,m.Earth,a,c),a.t=b,a}}function pa(a,b){return new I(a.r.x,a.r.y,a.r.z,a.v.x,a.v.y,a.v.z,b)}
function mb(a,b){b=v(b);switch(a){case m.Sun:return new I(0,0,0,0,0,0,b);case m.SSB:return a=new Da(b.tt),new I(-a.Sun.r.x,-a.Sun.r.y,-a.Sun.r.z,-a.Sun.v.x,-a.Sun.v.y,-a.Sun.v.z,b);case m.Mercury:case m.Venus:case m.Earth:case m.Mars:case m.Jupiter:case m.Saturn:case m.Uranus:case m.Neptune:return a=Sa(M[a],b.tt),pa(a,b);case m.Pluto:return Hb(b,!0);case m.Moon:case m.EMB:var c=Sa(M.Earth,b.tt);a=a==m.Moon?Ra(b):Bb(b);return new I(a.x+c.r.x,a.y+c.r.y,a.z+c.r.z,a.vx+c.v.x,a.vy+c.v.y,a.vz+c.v.z,b);
default:if(ka(a))return a=Z(a,b),new I(a.x,a.y,a.z,0,0,0,b);throw'HelioState: Unsupported body "'+a+'"';}}function sd(a,b,c,d,f){var g=(f+c)/2-d;c=(f-c)/2;if(0==g){if(0==c)return null;d=-d/c;if(-1>d||1<d)return null}else{d=c*c-4*g*d;if(0>=d)return null;f=Math.sqrt(d);d=(-c+f)/(2*g);f=(-c-f)/(2*g);if(-1<=d&&1>=d){if(-1<=f&&1>=f)return null}else if(-1<=f&&1>=f)d=f;else return null}return{t:a+d*b,df_dt:(2*g*d+c)/b}}function K(a,b,c,d){var f=w(d&&d.dt_tolerance_seconds||1);f=Math.abs(f/86400);var g=d&&
d.init_f1||a(b),h=d&&d.init_f2||a(c),l=NaN,k=0;d=d&&d.iter_limit||20;for(var n=!0;;){if(++k>d)throw"Excessive iteration in Search()";var p=new O(b.ut+.5*(c.ut-b.ut)),q=p.ut-b.ut;if(Math.abs(q)<f)return p;n?l=a(p):n=!0;var t=sd(p.ut,c.ut-p.ut,g,l,h);if(t){var y=v(t.t),x=a(y);if(0!==t.df_dt){if(Math.abs(x/t.df_dt)<f)return y;t=1.2*Math.abs(x/t.df_dt);if(t<q/10&&(q=y.AddDays(-t),y=y.AddDays(+t),0>(q.ut-b.ut)*(q.ut-c.ut)&&0>(y.ut-b.ut)*(y.ut-c.ut))){t=a(q);var z=a(y);if(0>t&&0<=z){g=t;h=z;b=q;c=y;l=x;
n=!1;continue}}}}if(0>g&&0<=l)c=p,h=l;else if(0>l&&0<=h)b=p,g=l;else return null}}function Fa(a){for(;-180>=a;)a+=360;for(;180<a;)a-=360;return a}function Ga(a){for(;0>a;)a+=360;for(;360<=a;)a-=360;return a}function oc(a,b,c){w(a);w(c);b=v(b);c=b.AddDays(c);return K(function(d){d=fc(d);return Fa(d.elon-a)},b,c,{dt_tolerance_seconds:.01})}function Jb(a,b,c){if(a===m.Earth||b===m.Earth)throw"The Earth does not have a longitude as seen from itself.";c=v(c);a=W(a,c,!1);a=Qa(a);b=W(b,c,!1);b=Qa(b);return Ga(a.elon-
b.elon)}function Ha(a,b){if(a==m.Earth)throw"The Earth does not have an angle as seen from itself.";var c=v(b);b=W(m.Sun,c,!0);a=W(a,c,!0);return N(b,a)}function qa(a,b){if(a===m.Sun)throw"Cannot calculate heliocentric longitude of the Sun.";a=Z(a,b);return Qa(a).elon}function nb(a,b){if(a===m.Earth)throw"The illumination of the Earth is not defined.";var c=v(b),d=Aa(M.Earth,c);if(a===m.Sun){var f=new E(-d.x,-d.y,-d.z,c);b=new E(0,0,0,c);d=0}else a===m.Moon?(f=Y(c),b=new E(d.x+f.x,d.y+f.y,d.z+f.z,
c)):(b=Z(a,b),f=new E(b.x-d.x,b.y-d.y,b.z-d.z,c)),d=N(f,b);var g=f.Length(),h=b.Length();if(a===m.Sun)var l=td+5*Math.log10(g);else if(a===m.Moon)a=d*e.DEG2RAD,l=a*a,a=-12.717+1.49*Math.abs(a)+.0431*l*l,l=a+=5*Math.log10(g/(385000.6/e.KM_PER_AU)*h);else if(a===m.Saturn){var k=d;a=Qa(f);l=28.06*e.DEG2RAD;var n=e.DEG2RAD*a.elat;a=Math.asin(Math.sin(n)*Math.cos(l)-Math.cos(n)*Math.sin(l)*Math.sin(e.DEG2RAD*a.elon-e.DEG2RAD*(169.51+3.82E-5*c.tt)));l=Math.sin(Math.abs(a));k=-9+.044*k+l*(-2.6+1.2*l)+5*
Math.log10(h*g);a*=e.RAD2DEG;l=k;k=a}else{var p=n=l=0;switch(a){case m.Mercury:a=-.6;l=4.98;n=-4.88;p=3.02;break;case m.Venus:163.6>d?(a=-4.47,l=1.03,n=.57,p=.13):(a=.98,l=-1.02);break;case m.Mars:a=-1.52;l=1.6;break;case m.Jupiter:a=-9.4;l=.5;break;case m.Uranus:a=-7.19;l=.25;break;case m.Neptune:a=-6.87;break;case m.Pluto:a=-1;l=4;break;default:throw"VisualMagnitude: unsupported body "+a;}var q=d/100;l=a+q*(l+q*(n+q*p))+5*Math.log10(h*g)}return new pc(c,l,d,h,g,f,b,k)}function Va(a){if(a===m.Earth)throw"The Earth does not have a synodic period as seen from itself.";
if(a===m.Moon)return 29.530588;var b=aa[a];if(!b)throw"Not a valid planet name: "+a;a=aa.Earth.OrbitalPeriod;return Math.abs(a/(a/b.OrbitalPeriod-1))}function Ia(a,b,c){function d(n){var p=qa(a,n);n=qa(m.Earth,n);return Fa(g*(n-p)-b)}w(b);var f=aa[a];if(!f)throw"Cannot search relative longitude because body is not a planet: "+a;if(a===m.Earth)throw"Cannot search relative longitude for the Earth (it is always 0)";var g=f.OrbitalPeriod>aa.Earth.OrbitalPeriod?1:-1;f=Va(a);c=v(c);var h=d(c);0<h&&(h-=
360);for(var l=0;100>l;++l){var k=-h/360*f;c=c.AddDays(k);if(1>86400*Math.abs(k))return c;k=h;h=d(c);30>Math.abs(k)&&k!==h&&(k/=k-h,.5<k&&2>k&&(f*=k))}throw"Relative longitude search failed to converge for "+a+" near "+c.toString()+" (error_angle = "+h+").";}function Kb(a){return Jb(m.Moon,m.Sun,a)}function Wa(a,b,c){function d(l){l=Kb(l);return Fa(l-a)}w(a);w(c);b=v(b);var f=d(b);if(0>c){0>f&&(f+=360);var g=-(29.530588*f)/360;f=g+1.5;if(f<c)return null;var h=Math.max(c,g-1.5)}else{0<f&&(f-=360);
g=-(29.530588*f)/360;h=g-1.5;if(h>c)return null;f=Math.min(c,g+1.5)}c=b.AddDays(h);b=b.AddDays(f);return K(d,c,b,{dt_tolerance_seconds:.1})}function qc(a){var b=Kb(a);b=(Math.floor(b/90)+1)%4;a=Wa(90*b,a,10);if(!a)throw"Cannot find moon quarter";return new rc(b,a)}function sc(a){if(!Number.isFinite(a)||-500>a||1E5<a)throw"Invalid elevation: "+a;if(11E3>=a){var b=288.15-.0065*a;a=101325*Math.pow(288.15/b,-5.25577)}else 2E4>=a?(b=216.65,a=22632*Math.exp(-1.5768832E-4*(a-11E3))):(b=216.65+.001*(a-2E4),
a=5474.87*Math.pow(216.65/b,34.16319));return new tc(a,b,a/b/(101325/288.15))}function Lb(a,b,c,d,f,g,h){if(0>g&&0<=h)return new ud(d,f,g,h);if(0<=g&&0>h)return null;if(17<a)throw"Excessive recursion in rise/set ascent search.";var l=f.ut-d.ut;if(1>86400*l||Math.min(Math.abs(g),Math.abs(h))>l/2*c)return null;l=new O((d.ut+f.ut)/2);var k=b(l);return Lb(1+a,b,c,d,l,g,k)||Lb(1+a,b,c,l,f,k,h)}function vd(a,b){if(-90>b||90<b)throw"Invalid geographic latitude: "+b;switch(a){case m.Moon:a=4.5;var c=8.2;
break;case m.Sun:a=.8;c=.5;break;case m.Mercury:a=-1.6;c=1;break;case m.Venus:a=-.8;c=.6;break;case m.Mars:a=-.5;c=.4;break;case m.Jupiter:case m.Saturn:case m.Uranus:case m.Neptune:case m.Pluto:a=-.2;c=.2;break;case m.Star1:case m.Star2:case m.Star3:case m.Star4:case m.Star5:case m.Star6:case m.Star7:case m.Star8:a=-.008;c=.008;break;default:throw"Body not allowed for altitude search: "+a;}b*=e.DEG2RAD;return Math.abs((360.98564540070413-a)*Math.cos(b))+Math.abs(c*Math.sin(b))}function uc(a,b,c,
d,f,g,h){function l(x){var z=Pa(a,x,b,!0,!0);x=hb(x,b,z.ra,z.dec).altitude+e.RAD2DEG*Math.asin(g/z.dist);return c*(x-h)}za(b);w(f);w(g);w(h);if(-90>h||90<h)throw"Invalid target altitude angle: "+h;for(var k=vd(a,b.latitude),n=d=v(d),p=d,q=l(n),t=q;;){0>f?(n=p.AddDays(-.42),q=l(n)):(p=n.AddDays(.42),t=l(p));var y=Lb(0,l,k,n,p,q,t);if(y){if(k=K(l,y.tx,y.ty,{dt_tolerance_seconds:.1,init_f1:y.ax,init_f2:y.ay})){if(0>f){if(k.ut<d.ut+f)return null}else if(k.ut>d.ut+f)return null;return k}throw"Rise/set search failed after finding ascent: t1="+
n+", t2="+p+", a1="+q+", a2="+t;}if(0>f){if(n.ut<d.ut+f)return null;p=n;t=q}else{if(p.ut>d.ut+f)return null;n=p;q=t}}}function vc(a,b){b=v(b);var c=Jb(a,m.Sun,b);if(180<c){var d="morning";c=360-c}else d="evening";a=Ha(a,b);return new wc(b,d,a,c)}function xc(a){function b(l){var k=l.AddDays(-5E-4);l=l.AddDays(5E-4);k=ea(k).distance_au;return(ea(l).distance_au-k)/.001}function c(l){return-b(l)}a=v(a);for(var d=b(a),f=0;59.061176>5*f;++f){var g=a.AddDays(5),h=b(g);if(0>=d*h){if(0>d||0<h){a=K(b,a,g,{init_f1:d,
init_f2:h});if(!a)throw"SearchLunarApsis INTERNAL ERROR: perigee search failed!";d=ea(a).distance_au;return new Xa(a,0,d)}if(0<d||0>h){a=K(c,a,g,{init_f1:-d,init_f2:-h});if(!a)throw"SearchLunarApsis INTERNAL ERROR: apogee search failed!";d=ea(a).distance_au;return new Xa(a,1,d)}throw"SearchLunarApsis INTERNAL ERROR: cannot classify apsis event!";}a=g;d=h}throw"SearchLunarApsis INTERNAL ERROR: could not find apsis within 2 synodic months of start date.";}function yc(a,b,c,d){for(var f=b===Ja.Apocenter?
1:-1;;){d/=9;if(d<1/1440)return c=c.AddDays(d/2),a=oa(a,c),new Xa(c,b,a);for(var g=-1,h=0,l=0;10>l;++l){var k=c.AddDays(l*d);k=f*oa(a,k);if(0==l||k>h)g=l,h=k}c=c.AddDays((g-1)*d);d*=2}}function wd(a,b){var c=b.AddDays(-30/360*aa[a].OrbitalPeriod),d=b.AddDays(.75*aa[a].OrbitalPeriod),f=c,g=c,h=-1,l=-1;d=(d.ut-c.ut)/99;for(var k=0;100>k;++k){var n=c.AddDays(k*d),p=oa(a,n);0===k?l=h=p:(p>l&&(l=p,g=n),p<h&&(h=p,f=n))}c=yc(a,0,f.AddDays(-2*d),4*d);a=yc(a,1,g.AddDays(-2*d),4*d);if(c.time.tt>=b.tt)return a.time.tt>=
b.tt&&a.time.tt<c.time.tt?a:c;if(a.time.tt>=b.tt)return a;throw"Internal error: failed to find Neptune apsis.";}function zc(a,b){function c(p){var q=p.AddDays(-5E-4);p=p.AddDays(5E-4);q=oa(a,q);return(oa(a,p)-q)/.001}function d(p){return-c(p)}b=v(b);if(a===m.Neptune||a===m.Pluto)return wd(a,b);for(var f=aa[a].OrbitalPeriod,g=f/6,h=c(b),l=0;l*g<2*f;++l){var k=b.AddDays(g),n=c(k);if(0>=h*n){f=g=void 0;if(0>h||0<n)g=c,f=Ja.Pericenter;else if(0<h||0>n)g=d,f=Ja.Apocenter;else throw"Internal error with slopes in SearchPlanetApsis";
b=K(g,b,k);if(!b)throw"Failed to find slope transition in planetary apsis search.";h=oa(a,b);return new Xa(b,f,h)}b=k;h=n}throw"Internal error: should have found planetary apsis within 2 orbital periods.";}function Ka(a){return new J([[a.rot[0][0],a.rot[1][0],a.rot[2][0]],[a.rot[0][1],a.rot[1][1],a.rot[2][1]],[a.rot[0][2],a.rot[1][2],a.rot[2][2]]])}function ja(a,b){return new J([[b.rot[0][0]*a.rot[0][0]+b.rot[1][0]*a.rot[0][1]+b.rot[2][0]*a.rot[0][2],b.rot[0][1]*a.rot[0][0]+b.rot[1][1]*a.rot[0][1]+
b.rot[2][1]*a.rot[0][2],b.rot[0][2]*a.rot[0][0]+b.rot[1][2]*a.rot[0][1]+b.rot[2][2]*a.rot[0][2]],[b.rot[0][0]*a.rot[1][0]+b.rot[1][0]*a.rot[1][1]+b.rot[2][0]*a.rot[1][2],b.rot[0][1]*a.rot[1][0]+b.rot[1][1]*a.rot[1][1]+b.rot[2][1]*a.rot[1][2],b.rot[0][2]*a.rot[1][0]+b.rot[1][2]*a.rot[1][1]+b.rot[2][2]*a.rot[1][2]],[b.rot[0][0]*a.rot[2][0]+b.rot[1][0]*a.rot[2][1]+b.rot[2][0]*a.rot[2][2],b.rot[0][1]*a.rot[2][0]+b.rot[1][1]*a.rot[2][1]+b.rot[2][1]*a.rot[2][2],b.rot[0][2]*a.rot[2][0]+b.rot[1][2]*a.rot[2][1]+
b.rot[2][2]*a.rot[2][2]]])}function lb(a,b){b=v(b);var c=a.lat*e.DEG2RAD,d=a.lon*e.DEG2RAD,f=a.dist*Math.cos(c);return new E(f*Math.cos(d),f*Math.sin(d),a.dist*Math.sin(c),b)}function Mb(a){var b=Nb(a);return new gb(b.lon/15,b.lat,b.dist,a)}function Nb(a){var b=a.x*a.x+a.y*a.y,c=Math.sqrt(b+a.z*a.z);if(0===b){if(0===a.z)throw"Zero-length vector not allowed.";var d=0;a=0>a.z?-90:90}else d=e.RAD2DEG*Math.atan2(a.y,a.x),0>d&&(d+=360),a=e.RAD2DEG*Math.atan2(a.z,Math.sqrt(b));return new Ba(a,d,c)}function Ac(a){a=
360-a;360<=a?a-=360:0>a&&(a+=360);return a}function Oa(a,b){w(b);if(-90>b||90<b)return 0;if("normal"===a||"jplhor"===a){var c=b;-1>c&&(c=-1);c=1.02/Math.tan((c+10.3/(c+5.11))*e.DEG2RAD)/60;"normal"===a&&-1>b&&(c*=(b+90)/89)}else{if(a)throw"Invalid refraction option: "+a;c=0}return c}function Bc(a,b){if(-90>b||90<b)return 0;for(var c=b-Oa(a,b);;){var d=c+Oa(a,c)-b;if(1E-14>Math.abs(d))return c-b;c-=d}}function Ya(a,b){return new E(a.rot[0][0]*b.x+a.rot[1][0]*b.y+a.rot[2][0]*b.z,a.rot[0][1]*b.x+a.rot[1][1]*
b.y+a.rot[2][1]*b.z,a.rot[0][2]*b.x+a.rot[1][2]*b.y+a.rot[2][2]*b.z,b.t)}function Ea(a,b){return new I(a.rot[0][0]*b.x+a.rot[1][0]*b.y+a.rot[2][0]*b.z,a.rot[0][1]*b.x+a.rot[1][1]*b.y+a.rot[2][1]*b.z,a.rot[0][2]*b.x+a.rot[1][2]*b.y+a.rot[2][2]*b.z,a.rot[0][0]*b.vx+a.rot[1][0]*b.vy+a.rot[2][0]*b.vz,a.rot[0][1]*b.vx+a.rot[1][1]*b.vy+a.rot[2][1]*b.vz,a.rot[0][2]*b.vx+a.rot[1][2]*b.vy+a.rot[2][2]*b.vz,b.t)}function Cc(){return new J([[1,0,0],[0,.9174821430670688,-.3977769691083922],[0,.3977769691083922,
.9174821430670688]])}function ob(a){a=v(a);var b=Ma(a,F.From2000);a=Na(a,F.From2000);return ja(b,a)}function pb(a){a=v(a);var b=Na(a,F.Into2000);a=Ma(a,F.Into2000);return ja(b,a)}function Ob(a,b){a=v(a);var c=Math.sin(b.latitude*e.DEG2RAD),d=Math.cos(b.latitude*e.DEG2RAD),f=Math.sin(b.longitude*e.DEG2RAD),g=Math.cos(b.longitude*e.DEG2RAD);b=[d*g,d*f,c];c=[-c*g,-c*f,d];f=[f,-g,0];a=-15*ca(a);b=ya(a,b);c=ya(a,c);a=ya(a,f);return new J([[c[0],a[0],b[0]],[c[1],a[1],b[1]],[c[2],a[2],b[2]]])}function Dc(a,
b){a=Ob(a,b);return Ka(a)}function Ec(a,b){a=v(a);b=Dc(a,b);a=pb(a);return ja(b,a)}function Fc(a){a=pb(a);var b=Cc();return ja(a,b)}function Gc(a){a=Fc(a);return Ka(a)}function Hc(a,b){a=v(a);var c=Gc(a);a=Ob(a,b);return ja(c,a)}function Ic(a){var b=da(v(a)).tobl*e.DEG2RAD;a=Math.cos(b);b=Math.sin(b);return new J([[1,0,0],[0,+a,+b],[0,-b,+a]])}function Jc(a){var b=da(v(a)).tobl*e.DEG2RAD;a=Math.cos(b);b=Math.sin(b);return new J([[1,0,0],[0,+a,-b],[0,+b,+a]])}function Za(a,b,c,d){var f=(d.x*c.x+d.y*
c.y+d.z*c.z)/(d.x*d.x+d.y*d.y+d.z*d.z);return new xd(b,f,e.KM_PER_AU*Math.hypot(f*d.x-c.x,f*d.y-c.y,f*d.z-c.z),695700-(1+f)*(695700-a),-695700+(1+f)*(695700+a),c,d)}function qb(a){var b=W(m.Sun,a,!0);b=new E(-b.x,-b.y,-b.z,b.t);var c=Y(a);return Za(6459,a,c,b)}function Kc(a){var b=W(m.Sun,a,!0),c=Y(a),d=new E(-c.x,-c.y,-c.z,c.t);c.x-=b.x;c.y-=b.y;c.z-=b.z;return Za(1737.4,a,d,c)}function Pb(a,b){var c=cc(a,b);b=W(m.Sun,a,!0);var d=Y(a);c=new E(c[0]-d.x,c[1]-d.y,c[2]-d.z,a);d.x-=b.x;d.y-=b.y;d.z-=
b.z;return Za(1737.4,a,c,d)}function rb(a,b,c){a=W(a,c,!0);var d=W(m.Sun,c,!0),f=new E(a.x-d.x,a.y-d.y,a.z-d.z,c);d.x=-a.x;d.y=-a.y;d.z=-a.z;return Za(b,c,d,f)}function Qb(a,b){var c=1/86400,d=b.AddDays(-c);b=b.AddDays(+c);d=a(d);return(a(b).r-d.r)/c}function yd(a){var b=a.AddDays(-.03);a=a.AddDays(.03);b=K(function(c){return Qb(qb,c)},b,a);if(!b)throw"Failed to find peak Earth shadow time.";return qb(b)}function zd(a){var b=a.AddDays(-.03);a=a.AddDays(.03);b=K(function(c){return Qb(Kc,c)},b,a);if(!b)throw"Failed to find peak Moon shadow time.";
return Kc(b)}function Ad(a,b,c){var d=c.AddDays(-1);c=c.AddDays(1);d=K(function(f){var g=1/86400,h=rb(a,b,f.AddDays(-g));return(rb(a,b,f.AddDays(+g)).r-h.r)/g},d,c);if(!d)throw"Failed to find peak planet shadow time.";return rb(a,b,d)}function Bd(a,b){function c(g){return Pb(g,b)}var d=a.AddDays(-.2),f=a.AddDays(.2);d=K(function(g){return Qb(c,g)},d,f);if(!d)throw"PeakLocalMoonShadow: search failure for search_center_time = "+a;return Pb(d,b)}function Rb(a,b,c){var d=c/1440;c=a.AddDays(-d);d=a.AddDays(+d);
c=K(function(f){return-(qb(f).r-b)},c,a);a=K(function(f){return+(qb(f).r-b)},a,d);if(!c||!a)throw"Failed to find shadow semiduration";return 720*(a.ut-c.ut)}function Sb(a){a=ea(a);return e.RAD2DEG*a.geo_eclip_lat}function Lc(a,b,c){if(0>=a)throw"Radius of first disc must be positive.";if(0>=b)throw"Radius of second disc must be positive.";if(0>c)throw"Distance between discs is not allowed to be negative.";if(c>=a+b)return 0;if(0==c)return a<=b?1:b*b/(a*a);var d=(a*a-b*b+c*c)/(2*c),f=a*a-d*d;if(0>=
f)return a<=b?1:b*b/(a*a);f=Math.sqrt(f);return(a*a*Math.acos(d/a)-d*f+(b*b*Math.acos((c-d)/b)-(c-d)*f))/(Math.PI*a*a)}function Mc(a,b){var c=new E(a.x+b.x,a.y+b.y,a.z+b.z,a.t);a=Math.asin(Nc/c.Length());var d=Math.asin(Cd/b.Length());b=N(b,c);b=Lc(a,d,b*e.DEG2RAD);return Math.min(.9999,b)}function Oc(a){a=v(a);for(var b=0;12>b;++b){var c=Wa(180,a,40);if(!c)throw"Cannot find full moon.";a=Sb(c);if(1.8>Math.abs(a)&&(a=yd(c),a.r<a.p+1737.4)){b=S.Penumbral;var d=c=0,f=0,g=Rb(a.time,a.p+1737.4,200);a.r<
a.k+1737.4&&(b=S.Partial,f=Rb(a.time,a.k+1737.4,g),a.r+1737.4<a.k?(b=S.Total,c=1,d=Rb(a.time,a.k-1737.4,f)):c=Lc(1737.4,a.k,a.r));return new Pc(b,c,a.time,g,f,d)}a=c.AddDays(10)}throw"Failed to find lunar eclipse within 12 full moons.";}function Qc(a){a=v(a);var b;for(b=0;12>b;++b){var c=Wa(0,a,40);if(!c)throw"Cannot find new moon";a=Sb(c);if(1.8>Math.abs(a)&&(a=zd(c),a.r<a.p+6371)){var d=void 0,f=void 0,g=S.Partial;b=a.time;c=a.r;var h=ob(a.time),l=Ya(h,a.dir),k=Ya(h,a.target);l.x*=e.KM_PER_AU;l.y*=
e.KM_PER_AU;l.z*=e.KM_PER_AU/.996647180302104;k.x*=e.KM_PER_AU;k.y*=e.KM_PER_AU;k.z*=e.KM_PER_AU/.996647180302104;var n=l.x*l.x+l.y*l.y+l.z*l.z,p=-2*(l.x*k.x+l.y*k.y+l.z*k.z),q=p*p-4*n*(k.x*k.x+k.y*k.y+k.z*k.z-4.068062648825956E7);if(0<q){f=(-p-Math.sqrt(q))/(2*n);g=f*l.x-k.x;n=f*l.y-k.y;l=.996647180302104*(f*l.z-k.z);f=.9933056020041345*Math.hypot(g,n);f=0==f?0<l?90:-90:e.RAD2DEG*Math.atan(l/f);d=ca(b);d=(e.RAD2DEG*Math.atan2(n,g)-15*d)%360;-180>=d?d+=360:180<d&&(d-=360);h=Ka(h);l=new E(g/e.KM_PER_AU,
n/e.KM_PER_AU,l/e.KM_PER_AU,a.time);l=Ya(h,l);l.x+=a.target.x;l.y+=a.target.y;l.z+=a.target.z;h=Za(1736,a.time,l,a.dir);if(1E-9<h.r||0>h.r)throw"Unexpected shadow distance from geoid intersection = "+h.r;g=.014<h.k?S.Total:S.Annular;a=g===S.Total?1:Mc(a.dir,l)}else a=void 0;return new Rc(g,a,b,c,f,d)}a=c.AddDays(10)}throw"Failed to find solar eclipse within 12 full moons.";}function Sc(a){return a.p-a.r}function Tc(a){return Math.abs(a.k)-a.r}function sb(a,b,c,d,f){d=K(function(g){g=Pb(g,a);return b*
c(g)},d,f);if(!d)throw"Local eclipse transition search failed.";return Uc(a,d)}function Uc(a,b){var c=Pa(m.Sun,b,a,!0,!0);a=hb(b,a,c.ra,c.dec,"normal").altitude;return new Vc(b,a)}function Wc(a,b){a=v(a);for(za(b);;){a=Wa(0,a,40);if(!a)throw"Cannot find next new moon";var c=Sb(a);if(1.8>Math.abs(c)){var d=Bd(a,b);if(d.r<d.p){var f=c=void 0;var g=b;var h=Uc(g,d.time),l=d.time.AddDays(-.2),k=d.time.AddDays(.2),n=sb(g,1,Sc,l,d.time),p=sb(g,-1,Sc,d.time,k);d.r<Math.abs(d.k)?(l=d.time.AddDays(-.01),k=
d.time.AddDays(.01),f=sb(g,1,Tc,l,d.time),c=sb(g,-1,Tc,d.time,k),g=.014<d.k?S.Total:S.Annular):g=S.Partial;d=g===S.Total?1:Mc(d.dir,d.target);c=new Xc(g,d,n,f,h,c,p);if(0<c.partial_begin.altitude||0<c.partial_end.altitude)return c}}a=a.AddDays(10)}}function Yc(a,b,c,d,f){c=K(function(g){g=rb(a,b,g);return f*(g.r-g.p)},c,d);if(!c)throw"Planet transit boundary search failed";return c}function Zc(a,b){b=v(b);switch(a){case m.Mercury:var c=2439.7;break;case m.Venus:c=6051.8;break;default:throw"Invalid body: "+
a;}for(;;){var d=Ia(a,0,b);if(.4>Ha(a,d)&&(b=Ad(a,c,d),b.r<b.p)){d=b.time.AddDays(-1);d=Yc(a,c,d,b.time,-1);var f=b.time.AddDays(1);c=Yc(a,c,b.time,f,1);a=60*Ha(a,b.time);return new $c(d,b.time,c,a)}b=d.AddDays(10)}}function ad(a){var b=v(a),c=ib(b);for(a={};;a={$jscomp$loop$prop$kind$33:a.$jscomp$loop$prop$kind$33}){var d=b.AddDays(10),f=ib(d);if(0>=c.lat*f.lat){a.$jscomp$loop$prop$kind$33=f.lat>c.lat?ra.Ascending:ra.Descending;b=K(function(g){return function(h){return g.$jscomp$loop$prop$kind$33*
ib(h).lat}}(a),b,d);if(!b)throw"Could not find moon node.";return new bd(a.$jscomp$loop$prop$kind$33,b)}b=d;c=f}}function cd(a,b,c,d,f){if(1>a||5<a)throw"Invalid lagrange point "+a;if(!Number.isFinite(c)||0>=c)throw"Major mass must be a positive number.";if(!Number.isFinite(f)||0>=f)throw"Minor mass must be a negative number.";var g=d.x-b.x,h=d.y-b.y,l=d.z-b.z,k=g*g+h*h+l*l,n=Math.sqrt(k),p=d.vx-b.vx,q=d.vy-b.vy;d=d.vz-b.vz;if(4===a||5===a){k=h*d-l*q;c=l*p-g*d;var t=g*q-h*p,y=c*l-t*h;t=t*g-k*l;k=
k*h-c*g;c=Math.sqrt(y*y+t*t+k*k);y/=c;t/=c;k/=c;g/=n;h/=n;l/=n;a=4==a?.8660254037844386:-.8660254037844386;c=.5*g+a*y;f=.5*h+a*t;var x=.5*l+a*k,z=p*g+q*h+d*l;p=p*y+q*t+d*k;b=new I(n*c,n*f,n*x,z*c+p*(.5*y-a*g),z*f+p*(.5*t-a*h),z*x+p*(.5*k-a*l),b.t)}else{y=f/(c+f)*-n;t=c/(c+f)*+n;k=(c+f)/(k*n);if(1===a||2===a)x=c/(c+f)*Math.cbrt(f/(3*c)),c=-c,1==a?(x=1-x,a=+f):(x=1+x,a=-f);else if(3===a)x=(7/12*f-c)/(f+c),c=+c,a=+f;else throw"Invalid Langrage point "+a+". Must be an integer 1..5.";f=n*x-y;do x=f-y,
z=f-t,x=(k*f+c/(x*x)+a/(z*z))/(k-2*c/(x*x*x)-2*a/(z*z*z)),f-=x;while(1E-14<Math.abs(x/n));x=(f-y)/n;b=new I(x*g,x*h,x*l,x*p,x*q,x*d,b.t)}return b}Object.defineProperty(e,"__esModule",{value:!0});e.GeoEmbState=e.GeoMoonState=e.EclipticGeoMoon=e.GeoMoon=e.Ecliptic=e.ObserverGravity=e.VectorObserver=e.ObserverState=e.ObserverVector=e.Equator=e.SunPosition=e.Observer=e.Horizon=e.EclipticCoordinates=e.HorizontalCoordinates=e.MakeRotation=e.RotationMatrix=e.EquatorialCoordinates=e.Spherical=e.StateVector=
e.Vector=e.SiderealTime=e.Libration=e.LibrationInfo=e.CalcMoonCount=e.e_tilt=e.MakeTime=e.AstroTime=e.SetDeltaTFunction=e.DeltaT_JplHorizons=e.DeltaT_EspenakMeeus=e.PlanetOrbitalPeriod=e.DefineStar=e.Body=e.AngleBetween=e.MassProduct=e.CALLISTO_RADIUS_KM=e.GANYMEDE_RADIUS_KM=e.EUROPA_RADIUS_KM=e.IO_RADIUS_KM=e.JUPITER_MEAN_RADIUS_KM=e.JUPITER_POLAR_RADIUS_KM=e.JUPITER_EQUATORIAL_RADIUS_KM=e.RAD2HOUR=e.RAD2DEG=e.HOUR2RAD=e.DEG2RAD=e.AU_PER_LY=e.KM_PER_AU=e.C_AUDAY=void 0;e.VectorFromHorizon=e.HorizonFromVector=
e.SphereFromVector=e.EquatorFromVector=e.VectorFromSphere=e.Pivot=e.IdentityMatrix=e.CombineRotation=e.InverseRotation=e.NextPlanetApsis=e.SearchPlanetApsis=e.NextLunarApsis=e.SearchLunarApsis=e.Apsis=e.ApsisKind=e.SearchPeakMagnitude=e.SearchMaxElongation=e.Elongation=e.ElongationEvent=e.Seasons=e.SeasonInfo=e.HourAngle=e.SearchHourAngle=e.HourAngleEvent=e.SearchAltitude=e.SearchRiseSet=e.Atmosphere=e.AtmosphereInfo=e.NextMoonQuarter=e.SearchMoonQuarter=e.MoonQuarter=e.SearchMoonPhase=e.MoonPhase=
e.SearchRelativeLongitude=e.Illumination=e.IlluminationInfo=e.EclipticLongitude=e.AngleFromSun=e.PairLongitude=e.SearchSunLongitude=e.Search=e.HelioState=e.BaryState=e.GeoVector=e.BackdatePosition=e.CorrectLightTravel=e.HelioDistance=e.HelioVector=e.JupiterMoons=e.JupiterMoonsInfo=void 0;e.GravitySimulator=e.LagrangePointFast=e.LagrangePoint=e.RotationAxis=e.AxisInfo=e.NextMoonNode=e.SearchMoonNode=e.NodeEventInfo=e.NodeEventKind=e.NextTransit=e.SearchTransit=e.TransitInfo=e.NextLocalSolarEclipse=
e.SearchLocalSolarEclipse=e.LocalSolarEclipseInfo=e.EclipseEvent=e.NextGlobalSolarEclipse=e.SearchGlobalSolarEclipse=e.NextLunarEclipse=e.GlobalSolarEclipseInfo=e.SearchLunarEclipse=e.LunarEclipseInfo=e.EclipseKind=e.Constellation=e.ConstellationInfo=e.Rotation_EQD_ECT=e.Rotation_ECT_EQD=e.Rotation_GAL_EQJ=e.Rotation_EQJ_GAL=e.Rotation_HOR_ECL=e.Rotation_ECL_HOR=e.Rotation_ECL_EQD=e.Rotation_EQD_ECL=e.Rotation_EQJ_HOR=e.Rotation_HOR_EQJ=e.Rotation_HOR_EQD=e.Rotation_EQD_HOR=e.Rotation_EQD_EQJ=e.Rotation_ECT_EQJ=
e.Rotation_EQJ_ECT=e.Rotation_EQJ_EQD=e.Rotation_ECL_EQJ=e.Rotation_EQJ_ECL=e.RotateState=e.RotateVector=e.InverseRefraction=e.Refraction=void 0;e.C_AUDAY=173.1446326846693;e.KM_PER_AU=1.4959787069098932E8;e.AU_PER_LY=63241.07708807546;e.DEG2RAD=.017453292519943295;e.HOUR2RAD=.26179938779914946;e.RAD2DEG=57.29577951308232;e.RAD2HOUR=3.819718634205488;e.JUPITER_EQUATORIAL_RADIUS_KM=71492;e.JUPITER_POLAR_RADIUS_KM=66854;e.JUPITER_MEAN_RADIUS_KM=69911;e.IO_RADIUS_KM=1821.6;e.EUROPA_RADIUS_KM=1560.8;
e.GANYMEDE_RADIUS_KM=2631.2;e.CALLISTO_RADIUS_KM=2410.3;var dd=new Date("2000-01-01T12:00:00Z"),U=2*Math.PI,ia=180/Math.PI*3600,td=-.17-5*Math.log10(648E3/Math.PI),Nc=695700/e.KM_PER_AU,pd=6378.1366/e.KM_PER_AU,Dd=1738.1/e.KM_PER_AU,Cd=1736/e.KM_PER_AU,Ed=34/60;e.MassProduct=C;e.AngleBetween=N;var m;(function(a){a.Sun="Sun";a.Moon="Moon";a.Mercury="Mercury";a.Venus="Venus";a.Earth="Earth";a.Mars="Mars";a.Jupiter="Jupiter";a.Saturn="Saturn";a.Uranus="Uranus";a.Neptune="Neptune";a.Pluto="Pluto";a.SSB=
"SSB";a.EMB="EMB";a.Star1="Star1";a.Star2="Star2";a.Star3="Star3";a.Star4="Star4";a.Star5="Star5";a.Star6="Star6";a.Star7="Star7";a.Star8="Star8"})(m=e.Body||(e.Body={}));var ld=[m.Star1,m.Star2,m.Star3,m.Star4,m.Star5,m.Star6,m.Star7,m.Star8],md=[{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0}];e.DefineStar=function(a,b,c,d){var f=T(a);if(!f)throw"Invalid star body: "+a;w(b);w(c);w(d);
if(0>b||24<=b)throw"Invalid right ascension for star: "+b;if(-90>c||90<c)throw"Invalid declination for star: "+c;if(1>d)throw"Invalid star distance: "+d;f.ra=b;f.dec=c;f.dist=d*e.AU_PER_LY};var F;(function(a){a[a.From2000=0]="From2000";a[a.Into2000=1]="Into2000"})(F||(F={}));var aa={Mercury:{OrbitalPeriod:87.969},Venus:{OrbitalPeriod:224.701},Earth:{OrbitalPeriod:365.256},Mars:{OrbitalPeriod:686.98},Jupiter:{OrbitalPeriod:4332.589},Saturn:{OrbitalPeriod:10759.22},Uranus:{OrbitalPeriod:30685.4},Neptune:{OrbitalPeriod:60189},
Pluto:{OrbitalPeriod:90560}};e.PlanetOrbitalPeriod=function(a){if(a in aa)return aa[a].OrbitalPeriod;throw"Unknown orbital period for: "+a;};var M={Mercury:[[[[4.40250710144,0,0],[.40989414977,1.48302034195,26087.9031415742],[.050462942,4.47785489551,52175.8062831484],[.00855346844,1.16520322459,78263.70942472259],[.00165590362,4.11969163423,104351.61256629678],[3.4561897E-4,.77930768443,130439.51570787099],[7.583476E-5,3.71348404924,156527.41884944518]],[[26087.90313685529,0,0],[.01131199811,6.21874197797,
26087.9031415742],[.00292242298,3.04449355541,52175.8062831484],[7.5775081E-4,6.08568821653,78263.70942472259],[1.9676525E-4,2.80965111777,104351.61256629678]]],[[[.11737528961,1.98357498767,26087.9031415742],[.02388076996,5.03738959686,52175.8062831484],[.01222839532,3.14159265359,0],[.0054325181,1.79644363964,78263.70942472259],[.0012977877,4.83232503958,104351.61256629678],[3.1866927E-4,1.58088495658,130439.51570787099],[7.963301E-5,4.60972126127,156527.41884944518]],[[.00274646065,3.95008450011,
26087.9031415742],[9.9737713E-4,3.14159265359,0]]],[[[.39528271651,0,0],[.07834131818,6.19233722598,26087.9031415742],[.00795525558,2.95989690104,52175.8062831484],[.00121281764,6.01064153797,78263.70942472259],[2.1921969E-4,2.77820093972,104351.61256629678],[4.354065E-5,5.82894543774,130439.51570787099]],[[.0021734774,4.65617158665,26087.9031415742],[4.4141826E-4,1.42385544001,52175.8062831484]]]],Venus:[[[[3.17614666774,0,0],[.01353968419,5.59313319619,10213.285546211],[8.9891645E-4,5.30650047764,
20426.571092422],[5.477194E-5,4.41630661466,7860.4193924392],[3.455741E-5,2.6996444782,11790.6290886588],[2.372061E-5,2.99377542079,3930.2096962196],[1.317168E-5,5.18668228402,26.2983197998],[1.664146E-5,4.25018630147,1577.3435424478],[1.438387E-5,4.15745084182,9683.5945811164],[1.200521E-5,6.15357116043,30639.856638633]],[[10213.28554621638,0,0],[9.5617813E-4,2.4640651111,10213.285546211],[7.787201E-5,.6247848222,20426.571092422]]],[[[.05923638472,.26702775812,10213.285546211],[4.0107978E-4,1.14737178112,
20426.571092422],[3.2814918E-4,3.14159265359,0]],[[.00287821243,1.88964962838,10213.285546211]]],[[[.72334820891,0,0],[.00489824182,4.02151831717,10213.285546211],[1.658058E-5,4.90206728031,20426.571092422],[1.378043E-5,1.12846591367,11790.6290886588],[1.632096E-5,2.84548795207,7860.4193924392],[4.98395E-6,2.58682193892,9683.5945811164],[2.21985E-6,2.01346696541,19367.1891622328],[2.37454E-6,2.55136053886,15720.8387848784]],[[3.4551041E-4,.89198706276,10213.285546211]]]],Earth:[[[[1.75347045673,0,
0],[.03341656453,4.66925680415,6283.0758499914],[3.4894275E-4,4.62610242189,12566.1516999828],[3.417572E-5,2.82886579754,3.523118349],[3.497056E-5,2.74411783405,5753.3848848968],[3.135899E-5,3.62767041756,77713.7714681205],[2.676218E-5,4.41808345438,7860.4193924392],[2.342691E-5,6.13516214446,3930.2096962196],[1.273165E-5,2.03709657878,529.6909650946],[1.324294E-5,.74246341673,11506.7697697936],[9.01854E-6,2.04505446477,26.2983197998],[1.199167E-5,1.10962946234,1577.3435424478],[8.57223E-6,3.50849152283,
398.1490034082],[7.79786E-6,1.17882681962,5223.6939198022],[9.9025E-6,5.23268072088,5884.9268465832],[7.53141E-6,2.53339052847,5507.5532386674],[5.05267E-6,4.58292599973,18849.2275499742],[4.92392E-6,4.20505711826,775.522611324],[3.56672E-6,2.91954114478,.0673103028],[2.84125E-6,1.89869240932,796.2980068164],[2.42879E-6,.34481445893,5486.777843175],[3.17087E-6,5.84901948512,11790.6290886588],[2.71112E-6,.31486255375,10977.078804699],[2.06217E-6,4.80646631478,2544.3144198834],[2.05478E-6,1.86953770281,
5573.1428014331],[2.02318E-6,2.45767790232,6069.7767545534],[1.26225E-6,1.08295459501,20.7753954924],[1.55516E-6,.83306084617,213.299095438]],[[6283.0758499914,0,0],[.00206058863,2.67823455808,6283.0758499914],[4.303419E-5,2.63512233481,12566.1516999828]],[[8.721859E-5,1.07253635559,6283.0758499914]]],[[],[[.00227777722,3.4137662053,6283.0758499914],[3.805678E-5,3.37063423795,12566.1516999828]]],[[[1.00013988784,0,0],[.01670699632,3.09846350258,6283.0758499914],[1.3956024E-4,3.05524609456,12566.1516999828],
[3.08372E-5,5.19846674381,77713.7714681205],[1.628463E-5,1.17387558054,5753.3848848968],[1.575572E-5,2.84685214877,7860.4193924392],[9.24799E-6,5.45292236722,11506.7697697936],[5.42439E-6,4.56409151453,3930.2096962196],[4.7211E-6,3.66100022149,5884.9268465832],[8.5831E-7,1.27079125277,161000.6857376741],[5.7056E-7,2.01374292245,83996.84731811189],[5.5736E-7,5.2415979917,71430.69561812909],[1.74844E-6,3.01193636733,18849.2275499742],[2.43181E-6,4.2734953079,11790.6290886588]],[[.00103018607,1.10748968172,
6283.0758499914],[1.721238E-5,1.06442300386,12566.1516999828]],[[4.359385E-5,5.78455133808,6283.0758499914]]]],Mars:[[[[6.20347711581,0,0],[.18656368093,5.0503710027,3340.6124266998],[.01108216816,5.40099836344,6681.2248533996],[9.1798406E-4,5.75478744667,10021.8372800994],[2.7744987E-4,5.97049513147,3.523118349],[1.0610235E-4,2.93958560338,2281.2304965106],[1.2315897E-4,.84956094002,2810.9214616052],[8.926784E-5,4.15697846427,.0172536522],[8.715691E-5,6.11005153139,13362.4497067992],[6.797556E-5,
.36462229657,398.1490034082],[7.774872E-5,3.33968761376,5621.8429232104],[3.575078E-5,1.6618650571,2544.3144198834],[4.161108E-5,.22814971327,2942.4634232916],[3.075252E-5,.85696614132,191.4482661116],[2.628117E-5,.64806124465,3337.0893083508],[2.937546E-5,6.07893711402,.0673103028],[2.389414E-5,5.03896442664,796.2980068164],[2.579844E-5,.02996736156,3344.1355450488],[1.528141E-5,1.14979301996,6151.533888305],[1.798806E-5,.65634057445,529.6909650946],[1.264357E-5,3.62275122593,5092.1519581158],[1.286228E-5,
3.06796065034,2146.1654164752],[1.546404E-5,2.91579701718,1751.539531416],[1.024902E-5,3.69334099279,8962.4553499102],[8.91566E-6,.18293837498,16703.062133499],[8.58759E-6,2.4009381194,2914.0142358238],[8.32715E-6,2.46418619474,3340.5951730476],[8.3272E-6,4.49495782139,3340.629680352],[7.12902E-6,3.66335473479,1059.3819301892],[7.48723E-6,3.82248614017,155.4203994342],[7.23861E-6,.67497311481,3738.761430108],[6.35548E-6,2.92182225127,8432.7643848156],[6.55162E-6,.48864064125,3127.3133312618],[5.50474E-6,
3.81001042328,.9803210682],[5.5275E-6,4.47479317037,1748.016413067],[4.25966E-6,.55364317304,6283.0758499914],[4.15131E-6,.49662285038,213.299095438],[4.72167E-6,3.62547124025,1194.4470102246],[3.06551E-6,.38052848348,6684.7479717486],[3.12141E-6,.99853944405,6677.7017350506],[2.93198E-6,4.22131299634,20.7753954924],[3.02375E-6,4.48618007156,3532.0606928114],[2.74027E-6,.54222167059,3340.545116397],[2.81079E-6,5.88163521788,1349.8674096588],[2.31183E-6,1.28242156993,3870.3033917944],[2.83602E-6,5.7688543494,
3149.1641605882],[2.36117E-6,5.75503217933,3333.498879699],[2.74033E-6,.13372524985,3340.6797370026],[2.99395E-6,2.78323740866,6254.6266625236]],[[3340.61242700512,0,0],[.01457554523,3.60433733236,3340.6124266998],[.00168414711,3.92318567804,6681.2248533996],[2.0622975E-4,4.26108844583,10021.8372800994],[3.452392E-5,4.7321039319,3.523118349],[2.586332E-5,4.60670058555,13362.4497067992],[8.41535E-6,4.45864030426,2281.2304965106]],[[5.8152577E-4,2.04961712429,3340.6124266998],[1.3459579E-4,2.45738706163,
6681.2248533996]]],[[[.03197134986,3.76832042431,3340.6124266998],[.00298033234,4.10616996305,6681.2248533996],[.00289104742,0,0],[3.1365539E-4,4.4465105309,10021.8372800994],[3.4841E-5,4.7881254926,13362.4497067992]],[[.00217310991,6.04472194776,3340.6124266998],[2.0976948E-4,3.14159265359,0],[1.2834709E-4,1.60810667915,6681.2248533996]]],[[[1.53033488271,0,0],[.1418495316,3.47971283528,3340.6124266998],[.00660776362,3.81783443019,6681.2248533996],[4.6179117E-4,4.15595316782,10021.8372800994],[8.109733E-5,
5.55958416318,2810.9214616052],[7.485318E-5,1.77239078402,5621.8429232104],[5.523191E-5,1.3643630377,2281.2304965106],[3.82516E-5,4.49407183687,13362.4497067992],[2.306537E-5,.09081579001,2544.3144198834],[1.999396E-5,5.36059617709,3337.0893083508],[2.484394E-5,4.9254563992,2942.4634232916],[1.960195E-5,4.74249437639,3344.1355450488],[1.167119E-5,2.11260868341,5092.1519581158],[1.102816E-5,5.00908403998,398.1490034082],[8.99066E-6,4.40791133207,529.6909650946],[9.92252E-6,5.83861961952,6151.533888305],
[8.07354E-6,2.10217065501,1059.3819301892],[7.97915E-6,3.44839203899,796.2980068164],[7.40975E-6,1.49906336885,2146.1654164752]],[[.01107433345,2.03250524857,3340.6124266998],[.00103175887,2.37071847807,6681.2248533996],[1.28772E-4,0,0],[1.081588E-4,2.70888095665,10021.8372800994]],[[4.4242249E-4,.47930604954,3340.6124266998],[8.138042E-5,.86998389204,6681.2248533996]]]],Jupiter:[[[[.59954691494,0,0],[.09695898719,5.06191793158,529.6909650946],[.00573610142,1.44406205629,7.1135470008],[.00306389205,
5.41734730184,1059.3819301892],[9.7178296E-4,4.14264726552,632.7837393132],[7.2903078E-4,3.64042916389,522.5774180938],[6.4263975E-4,3.41145165351,103.0927742186],[3.9806064E-4,2.29376740788,419.4846438752],[3.8857767E-4,1.27231755835,316.3918696566],[2.7964629E-4,1.7845459182,536.8045120954],[1.358973E-4,5.7748104079,1589.0728952838],[8.246349E-5,3.5822792584,206.1855484372],[8.768704E-5,3.63000308199,949.1756089698],[7.368042E-5,5.0810119427,735.8765135318],[6.26315E-5,.02497628807,213.299095438],
[6.114062E-5,4.51319998626,1162.4747044078],[4.905396E-5,1.32084470588,110.2063212194],[5.305285E-5,1.30671216791,14.2270940016],[5.305441E-5,4.18625634012,1052.2683831884],[4.647248E-5,4.69958103684,3.9321532631],[3.045023E-5,4.31676431084,426.598190876],[2.609999E-5,1.56667394063,846.0828347512],[2.028191E-5,1.06376530715,3.1813937377],[1.764763E-5,2.14148655117,1066.49547719],[1.722972E-5,3.88036268267,1265.5674786264],[1.920945E-5,.97168196472,639.897286314],[1.633223E-5,3.58201833555,515.463871093],
[1.431999E-5,4.29685556046,625.6701923124],[9.73272E-6,4.09764549134,95.9792272178]],[[529.69096508814,0,0],[.00489503243,4.2208293947,529.6909650946],[.00228917222,6.02646855621,7.1135470008],[3.0099479E-4,4.54540782858,1059.3819301892],[2.072092E-4,5.45943156902,522.5774180938],[1.2103653E-4,.16994816098,536.8045120954],[6.067987E-5,4.42422292017,103.0927742186],[5.433968E-5,3.98480737746,419.4846438752],[4.237744E-5,5.89008707199,14.2270940016]],[[4.7233601E-4,4.32148536482,7.1135470008],[3.0649436E-4,
2.929777887,529.6909650946],[1.4837605E-4,3.14159265359,0]]],[[[.02268615702,3.55852606721,529.6909650946],[.00109971634,3.90809347197,1059.3819301892],[.00110090358,0,0],[8.101428E-5,3.60509572885,522.5774180938],[6.043996E-5,4.25883108339,1589.0728952838],[6.437782E-5,.30627119215,536.8045120954]],[[7.8203446E-4,1.52377859742,529.6909650946]]],[[[5.20887429326,0,0],[.25209327119,3.49108639871,529.6909650946],[.00610599976,3.84115365948,1059.3819301892],[.00282029458,2.57419881293,632.7837393132],
[.00187647346,2.07590383214,522.5774180938],[8.6792905E-4,.71001145545,419.4846438752],[7.2062974E-4,.21465724607,536.8045120954],[6.5517248E-4,5.9799588479,316.3918696566],[2.9134542E-4,1.67759379655,103.0927742186],[3.0135335E-4,2.16132003734,949.1756089698],[2.3453271E-4,3.54023522184,735.8765135318],[2.2283743E-4,4.19362594399,1589.0728952838],[2.3947298E-4,.2745803748,7.1135470008],[1.3032614E-4,2.96042965363,1162.4747044078],[9.70336E-5,1.90669633585,206.1855484372],[1.2749023E-4,2.71550286592,
1052.2683831884],[7.057931E-5,2.18184839926,1265.5674786264],[6.137703E-5,6.26418240033,846.0828347512],[2.616976E-5,2.00994012876,1581.959348283]],[[.0127180152,2.64937512894,529.6909650946],[6.1661816E-4,3.00076460387,1059.3819301892],[5.3443713E-4,3.89717383175,522.5774180938],[3.1185171E-4,4.88276958012,536.8045120954],[4.1390269E-4,0,0]]]],Saturn:[[[[.87401354025,0,0],[.11107659762,3.96205090159,213.299095438],[.01414150957,4.58581516874,7.1135470008],[.00398379389,.52112032699,206.1855484372],
[.00350769243,3.30329907896,426.598190876],[.00206816305,.24658372002,103.0927742186],[7.92713E-4,3.84007056878,220.4126424388],[2.3990355E-4,4.66976924553,110.2063212194],[1.6573588E-4,.43719228296,419.4846438752],[1.4906995E-4,5.76903183869,316.3918696566],[1.582029E-4,.93809155235,632.7837393132],[1.4609559E-4,1.56518472,3.9321532631],[1.3160301E-4,4.44891291899,14.2270940016],[1.5053543E-4,2.71669915667,639.897286314],[1.3005299E-4,5.98119023644,11.0457002639],[1.0725067E-4,3.12939523827,202.2533951741],
[5.863206E-5,.23656938524,529.6909650946],[5.227757E-5,4.20783365759,3.1813937377],[6.126317E-5,1.76328667907,277.0349937414],[5.019687E-5,3.17787728405,433.7117378768],[4.59255E-5,.61977744975,199.0720014364],[4.005867E-5,2.24479718502,63.7358983034],[2.953796E-5,.98280366998,95.9792272178],[3.87367E-5,3.22283226966,138.5174968707],[2.461186E-5,2.03163875071,735.8765135318],[3.269484E-5,.77492638211,949.1756089698],[1.758145E-5,3.2658010994,522.5774180938],[1.640172E-5,5.5050445305,846.0828347512],
[1.391327E-5,4.02333150505,323.5054166574],[1.580648E-5,4.37265307169,309.2783226558],[1.123498E-5,2.83726798446,415.5524906121],[1.017275E-5,3.71700135395,227.5261894396],[8.48642E-6,3.1915017083,209.3669421749]],[[213.2990952169,0,0],[.01297370862,1.82834923978,213.299095438],[.00564345393,2.88499717272,7.1135470008],[9.3734369E-4,1.06311793502,426.598190876],[.00107674962,2.27769131009,206.1855484372],[4.0244455E-4,2.04108104671,220.4126424388],[1.9941774E-4,1.2795439047,103.0927742186],[1.0511678E-4,
2.7488034213,14.2270940016],[6.416106E-5,.38238295041,639.897286314],[4.848994E-5,2.43037610229,419.4846438752],[4.056892E-5,2.92133209468,110.2063212194],[3.768635E-5,3.6496533078,3.9321532631]],[[.0011644133,1.17988132879,7.1135470008],[9.1841837E-4,.0732519584,213.299095438],[3.6661728E-4,0,0],[1.5274496E-4,4.06493179167,206.1855484372]]],[[[.04330678039,3.60284428399,213.299095438],[.00240348302,2.85238489373,426.598190876],[8.4745939E-4,0,0],[3.0863357E-4,3.48441504555,220.4126424388],[3.4116062E-4,
.57297307557,206.1855484372],[1.473407E-4,2.11846596715,639.897286314],[9.916667E-5,5.79003188904,419.4846438752],[6.993564E-5,4.7360468972,7.1135470008],[4.807588E-5,5.43305312061,316.3918696566]],[[.00198927992,4.93901017903,213.299095438],[3.6947916E-4,3.14159265359,0],[1.7966989E-4,.5197943111,426.598190876]]],[[[9.55758135486,0,0],[.52921382865,2.39226219573,213.299095438],[.01873679867,5.2354960466,206.1855484372],[.01464663929,1.64763042902,426.598190876],[.00821891141,5.93520042303,316.3918696566],
[.00547506923,5.0153261898,103.0927742186],[.0037168465,2.27114821115,220.4126424388],[.00361778765,3.13904301847,7.1135470008],[.00140617506,5.70406606781,632.7837393132],[.00108974848,3.29313390175,110.2063212194],[6.9006962E-4,5.94099540992,419.4846438752],[6.1053367E-4,.94037691801,639.897286314],[4.8913294E-4,1.55733638681,202.2533951741],[3.4143772E-4,.19519102597,277.0349937414],[3.2401773E-4,5.47084567016,949.1756089698],[2.0936596E-4,.46349251129,735.8765135318],[9.796004E-5,5.20477537945,
1265.5674786264],[1.1993338E-4,5.98050967385,846.0828347512],[2.08393E-4,1.52102476129,433.7117378768],[1.5298404E-4,3.0594381494,529.6909650946],[6.465823E-5,.17732249942,1052.2683831884],[1.1380257E-4,1.7310542704,522.5774180938],[3.419618E-5,4.94550542171,1581.959348283]],[[.0618298134,.2584351148,213.299095438],[.00506577242,.71114625261,206.1855484372],[.00341394029,5.79635741658,426.598190876],[.00188491195,.47215589652,220.4126424388],[.00186261486,3.14159265359,0],[.00143891146,1.40744822888,
7.1135470008]],[[.00436902572,4.78671677509,213.299095438]]]],Uranus:[[[[5.48129294297,0,0],[.09260408234,.89106421507,74.7815985673],[.01504247898,3.6271926092,1.4844727083],[.00365981674,1.89962179044,73.297125859],[.00272328168,3.35823706307,149.5631971346],[7.0328461E-4,5.39254450063,63.7358983034],[6.8892678E-4,6.09292483287,76.2660712756],[6.1998615E-4,2.26952066061,2.9689454166],[6.1950719E-4,2.85098872691,11.0457002639],[2.646877E-4,3.14152083966,71.8126531507],[2.5710476E-4,6.11379840493,
454.9093665273],[2.107885E-4,4.36059339067,148.0787244263],[1.7818647E-4,1.74436930289,36.6485629295],[1.4613507E-4,4.73732166022,3.9321532631],[1.1162509E-4,5.8268179635,224.3447957019],[1.099791E-4,.48865004018,138.5174968707],[9.527478E-5,2.95516862826,35.1640902212],[7.545601E-5,5.236265824,109.9456887885],[4.220241E-5,3.23328220918,70.8494453042],[4.0519E-5,2.277550173,151.0476698429],[3.354596E-5,1.0654900738,4.4534181249],[2.926718E-5,4.62903718891,9.5612275556],[3.49034E-5,5.48306144511,146.594251718],
[3.144069E-5,4.75199570434,77.7505439839],[2.922333E-5,5.35235361027,85.8272988312],[2.272788E-5,4.36600400036,70.3281804424],[2.051219E-5,1.51773566586,.1118745846],[2.148602E-5,.60745949945,38.1330356378],[1.991643E-5,4.92437588682,277.0349937414],[1.376226E-5,2.04283539351,65.2203710117],[1.666902E-5,3.62744066769,380.12776796],[1.284107E-5,3.11347961505,202.2533951741],[1.150429E-5,.93343589092,3.1813937377],[1.533221E-5,2.58594681212,52.6901980395],[1.281604E-5,.54271272721,222.8603229936],[1.372139E-5,
4.19641530878,111.4301614968],[1.221029E-5,.1990065003,108.4612160802],[9.46181E-6,1.19253165736,127.4717966068],[1.150989E-5,4.17898916639,33.6796175129]],[[74.7815986091,0,0],[.00154332863,5.24158770553,74.7815985673],[2.4456474E-4,1.71260334156,1.4844727083],[9.258442E-5,.4282973235,11.0457002639],[8.265977E-5,1.50218091379,63.7358983034],[9.15016E-5,1.41213765216,149.5631971346]]],[[[.01346277648,2.61877810547,74.7815985673],[6.23414E-4,5.08111189648,149.5631971346],[6.1601196E-4,3.14159265359,
0],[9.963722E-5,1.61603805646,76.2660712756],[9.92616E-5,.57630380333,73.297125859]],[[3.4101978E-4,.01321929936,74.7815985673]]],[[[19.21264847206,0,0],[.88784984413,5.60377527014,74.7815985673],[.03440836062,.32836099706,73.297125859],[.0205565386,1.7829515933,149.5631971346],[.0064932241,4.52247285911,76.2660712756],[.00602247865,3.86003823674,63.7358983034],[.00496404167,1.40139935333,454.9093665273],[.00338525369,1.58002770318,138.5174968707],[.00243509114,1.57086606044,71.8126531507],[.00190522303,
1.99809394714,1.4844727083],[.00161858838,2.79137786799,148.0787244263],[.00143706183,1.38368544947,11.0457002639],[9.3192405E-4,.17437220467,36.6485629295],[7.1424548E-4,4.24509236074,224.3447957019],[8.9806014E-4,3.66105364565,109.9456887885],[3.9009723E-4,1.66971401684,70.8494453042],[4.6677296E-4,1.39976401694,35.1640902212],[3.9025624E-4,3.36234773834,277.0349937414],[3.6755274E-4,3.88649278513,146.594251718],[3.0348723E-4,.70100838798,151.0476698429],[2.9156413E-4,3.180563367,77.7505439839],
[2.2637073E-4,.72518687029,529.6909650946],[1.1959076E-4,1.7504339214,984.6003316219],[2.5620756E-4,5.25656086672,380.12776796]],[[.01479896629,3.67205697578,74.7815985673]]]],Neptune:[[[[5.31188633046,0,0],[.0179847553,2.9010127389,38.1330356378],[.01019727652,.48580922867,1.4844727083],[.00124531845,4.83008090676,36.6485629295],[4.2064466E-4,5.41054993053,2.9689454166],[3.7714584E-4,6.09221808686,35.1640902212],[3.3784738E-4,1.24488874087,76.2660712756],[1.6482741E-4,7.727998E-5,491.5579294568],
[9.198584E-5,4.93747051954,39.6175083461],[8.99425E-5,.27462171806,175.1660598002]],[[38.13303563957,0,0],[1.6604172E-4,4.86323329249,1.4844727083],[1.5744045E-4,2.27887427527,38.1330356378]]],[[[.03088622933,1.44104372644,38.1330356378],[2.7780087E-4,5.91271884599,76.2660712756],[2.7623609E-4,0,0],[1.5355489E-4,2.52123799551,36.6485629295],[1.5448133E-4,3.50877079215,39.6175083461]]],[[[30.07013205828,0,0],[.27062259632,1.32999459377,38.1330356378],[.01691764014,3.25186135653,36.6485629295],[.00807830553,
5.18592878704,1.4844727083],[.0053776051,4.52113935896,35.1640902212],[.00495725141,1.5710564165,491.5579294568],[.00274571975,1.84552258866,175.1660598002],[1.201232E-4,1.92059384991,1021.2488945514],[.00121801746,5.79754470298,76.2660712756],[.00100896068,.3770272493,73.297125859],[.00135134092,3.37220609835,39.6175083461],[7.571796E-5,1.07149207335,388.4651552382]]]]};e.DeltaT_EspenakMeeus=sa;e.DeltaT_JplHorizons=function(a){return sa(Math.min(a,17*365.24217))};var Wb=sa;e.SetDeltaTFunction=function(a){Wb=
a};var O=function(a){if(a instanceof O)this.date=a.date,this.ut=a.ut,this.tt=a.tt;else if(a instanceof Date&&Number.isFinite(a.getTime()))this.date=a,this.ut=(a.getTime()-dd.getTime())/864E5,this.tt=Vb(this.ut);else if(Number.isFinite(a))this.date=new Date(dd.getTime()+864E5*a),this.ut=a,this.tt=Vb(this.ut);else throw"Argument must be a Date object, an AstroTime object, or a numeric UTC Julian date.";};O.FromTerrestrialTime=function(a){for(var b=new O(a);;){var c=a-b.tt;if(1E-12>Math.abs(c))return b;
b=b.AddDays(c)}};O.prototype.toString=function(){return this.date.toISOString()};O.prototype.AddDays=function(a){return new O(this.ut+a)};e.AstroTime=O;e.MakeTime=v;var $a;e.e_tilt=da;e.CalcMoonCount=0;var ed=function(a,b,c,d,f,g){this.elat=a;this.elon=b;this.mlat=c;this.mlon=d;this.dist_km=f;this.diam_deg=g};e.LibrationInfo=ed;e.Libration=function(a){var b=v(a);a=b.tt/36525;var c=a*a,d=c*a,f=c*c,g=ea(b);b=g.geo_eclip_lon;var h=g.geo_eclip_lat;g=g.distance_au*e.KM_PER_AU;var l=1.543*e.DEG2RAD,k=e.DEG2RAD*
Ga(93.272095+483202.0175233*a-.0036539*c-d/3526E3+f/86331E4),n=e.DEG2RAD*Ga(125.0445479-1934.1362891*a+.0020754*c+d/467441-f/60616E3),p=e.DEG2RAD*Ga(357.5291092+35999.0502909*a-1.536E-4*c+d/2449E4),q=e.DEG2RAD*Ga(134.9633964+477198.8675055*a+.0087414*c+d/69699-f/14712E3);d=e.DEG2RAD*Ga(297.8501921+445267.1114034*a-.0018819*c+d/545868-f/113065E3);c=1-.002516*a-7.4E-6*c;var t=b-n;f=Math.atan2(Math.sin(t)*Math.cos(h)*Math.cos(l)-Math.sin(h)*Math.sin(l),Math.cos(t)*Math.cos(h));var y=Fa(e.RAD2DEG*(f-
k));l=Math.asin(-Math.sin(t)*Math.cos(h)*Math.sin(l)-Math.sin(h)*Math.cos(l));t=-.02752*Math.cos(q)+-.02245*Math.sin(k)+.00684*Math.cos(q-2*k)+-.00293*Math.cos(2*k)+-8.5E-4*Math.cos(2*k-2*d)+-5.4E-4*Math.cos(q-2*d)+-2E-4*Math.sin(q+k)+-2E-4*Math.cos(q+2*k)+-2E-4*Math.cos(q-k)+1.4E-4*Math.cos(q+2*k-2*d);var x=-.02816*Math.sin(q)+.02244*Math.cos(k)+-.00682*Math.sin(q-2*k)+-.00279*Math.sin(2*k)+-8.3E-4*Math.sin(2*k-2*d)+6.9E-4*Math.sin(q-2*d)+4E-4*Math.cos(q+k)+-2.5E-4*Math.sin(2*q)+-2.3E-4*Math.sin(q+
2*k)+2E-4*Math.cos(q-k)+1.9E-4*Math.sin(q-k)+1.3E-4*Math.sin(q+2*k-2*d)+-1E-4*Math.cos(q-3*k);return new ed(e.RAD2DEG*l+(x*Math.cos(f)-t*Math.sin(f)),y+(-(.0252*c*Math.sin(p)+.00473*Math.sin(2*q-2*k)+-.00467*Math.sin(q)+.00396*Math.sin(e.DEG2RAD*(119.75+131.849*a))+.00276*Math.sin(2*q-2*d)+.00196*Math.sin(n)+-.00183*Math.cos(q-k)+.00115*Math.sin(q-2*d)+-9.6E-4*Math.sin(q-d)+4.6E-4*Math.sin(2*k-2*d)+-3.9E-4*Math.sin(q-k)+-3.2E-4*Math.sin(q-p-d)+2.7E-4*Math.sin(2*q-p-2*d)+2.3E-4*Math.sin(e.DEG2RAD*
(72.56+20.186*a))+-1.4E-4*Math.sin(2*d)+1.4E-4*Math.cos(2*q-2*k)+-1.2E-4*Math.sin(q-2*k)+-1.2E-4*Math.sin(2*q)+1.1E-4*Math.sin(2*q-2*p-2*d))+(t*Math.cos(f)+x*Math.sin(f))*Math.tan(l)),e.RAD2DEG*h,e.RAD2DEG*b,g,2*e.RAD2DEG*Math.atan(1737.4/Math.sqrt(g*g-1737.4*1737.4)))};var eb;e.SiderealTime=bc;var E=function(a,b,c,d){this.x=a;this.y=b;this.z=c;this.t=d};E.prototype.Length=function(){return Math.hypot(this.x,this.y,this.z)};e.Vector=E;var I=function(a,b,c,d,f,g,h){this.x=a;this.y=b;this.z=c;this.vx=
d;this.vy=f;this.vz=g;this.t=h};e.StateVector=I;var Ba=function(a,b,c){this.lat=w(a);this.lon=w(b);this.dist=w(c)};e.Spherical=Ba;var gb=function(a,b,c,d){this.ra=w(a);this.dec=w(b);this.dist=w(c);this.vec=d};e.EquatorialCoordinates=gb;var J=function(a){this.rot=a};e.RotationMatrix=J;e.MakeRotation=function(a){if(!qd(a))throw"Argument must be a [3][3] array of numbers";return new J(a)};var ec=function(a,b,c,d){this.azimuth=w(a);this.altitude=w(b);this.ra=w(c);this.dec=w(d)};e.HorizontalCoordinates=
ec;var gc=function(a,b,c){this.vec=a;this.elat=w(b);this.elon=w(c)};e.EclipticCoordinates=gc;e.Horizon=hb;var zb=function(a,b,c){this.latitude=a;this.longitude=b;this.height=c;za(this)};e.Observer=zb;e.SunPosition=fc;e.Equator=Pa;e.ObserverVector=function(a,b,c){a=v(a);var d=ca(a);b=xb(b,d).pos;c||(b=fb(b,a,F.Into2000));return yb(b,a)};e.ObserverState=function(a,b,c){a=v(a);var d=ca(a);b=xb(b,d);b=new I(b.pos[0],b.pos[1],b.pos[2],b.vel[0],b.vel[1],b.vel[2],a);return c?b:(c=F.Into2000,c===F.Into2000?
(d=Na(a,c),b=Ea(d,b),a=Ma(a,c),a=Ea(a,b)):(d=Ma(a,c),b=Ea(d,b),a=Na(a,c),a=Ea(a,b)),a)};e.VectorObserver=function(a,b){var c=ca(a.t),d=[a.x,a.y,a.z];b||(d=wa(d,a.t,F.From2000),d=xa(d,a.t,F.From2000));b=d[0]*e.KM_PER_AU;var f=d[1]*e.KM_PER_AU;d=d[2]*e.KM_PER_AU;a=Math.hypot(b,f);if(1E-6>a){c=0;var g=0<d?90:-90;d=Math.abs(d)-6356.751857971648}else{for(c=e.RAD2DEG*Math.atan2(f,b)-15*c;-180>=c;)c+=360;for(;180<c;)c-=360;g=Math.atan2(d,a);for(var h,l=0;;){if(10<++l)throw"inverse_terra failed to converge.";
b=Math.cos(g);f=Math.sin(g);var k=b*b,n=f*f,p=k+.9933056020041345*n;h=Math.sqrt(p);var q=-42.69778487239616*f*b/h-d*b+a*f;if(1E-8>Math.abs(q))break;g-=q/(-42.69778487239616*((k-n)/h-n*k*-.006694397995865464/(-42.69778487239616*p))+d*f+a*b)}g*=e.RAD2DEG;h=6378.1366/h;d=Math.abs(f)>Math.abs(b)?d/f-.9933056020041345*h:a/b-h}return new zb(g,c,1E3*d)};e.ObserverGravity=function(a,b){a=Math.sin(a*e.DEG2RAD);a*=a;return 9.7803253359*(1+.00193185265241*a)/Math.sqrt(1-.00669437999013*a)*(1-(3.15704E-7-2.10269E-9*
a)*b+7.37452E-14*b*b)};e.Ecliptic=Qa;e.GeoMoon=Y;e.EclipticGeoMoon=ib;e.GeoMoonState=Ra;e.GeoEmbState=Bb;var na=[[-73E4,[-26.118207232108,-14.376168177825,3.384402515299],[.0016339372163656,-.0027861699588508,-.0013585880229445]],[-700800,[41.974905202127,-.448502952929,-12.770351505989],[7.3458569351457E-4,.0022785014891658,4.8619778602049E-4]],[-671600,[14.706930780744,44.269110540027,9.353698474772],[-.00210001479998,2.2295915939915E-4,7.0143443551414E-4]],[-642400,[-29.441003929957,-6.43016153057,
6.858481011305],[8.4495803960544E-4,-.0030783914758711,-.0012106305981192]],[-613200,[39.444396946234,-6.557989760571,-13.913760296463],[.0011480029005873,.0022400006880665,3.5168075922288E-4]],[-584E3,[20.2303809507,43.266966657189,7.382966091923],[-.0019754081700585,5.3457141292226E-4,7.5929169129793E-4]],[-554800,[-30.65832536462,2.093818874552,9.880531138071],[6.1010603013347E-5,-.0031326500935382,-9.9346125151067E-4]],[-525600,[35.737703251673,-12.587706024764,-14.677847247563],[.0015802939375649,
.0021347678412429,1.9074436384343E-4]],[-496400,[25.466295188546,41.367478338417,5.216476873382],[-.0018054401046468,8.328308359951E-4,8.0260156912107E-4]],[-467200,[-29.847174904071,10.636426313081,12.297904180106],[-6.3257063052907E-4,-.0029969577578221,-7.4476074151596E-4]],[-438E3,[30.774692107687,-18.236637015304,-14.945535879896],[.0020113162005465,.0019353827024189,-2.0937793168297E-6]],[-408800,[30.243153324028,38.656267888503,2.938501750218],[-.0016052508674468,.0011183495337525,8.3333973416824E-4]],
[-379600,[-27.288984772533,18.643162147874,14.023633623329],[-.0011856388898191,-.0027170609282181,-4.9015526126399E-4]],[-350400,[24.519605196774,-23.245756064727,-14.626862367368],[.0024322321483154,.0016062008146048,-2.3369181613312E-4]],[-321200,[34.505274805875,35.125338586954,.557361475637],[-.0013824391637782,.0013833397561817,8.4823598806262E-4]],[-292E3,[-23.275363915119,25.818514298769,15.055381588598],[-.0016062295460975,-.0023395961498533,-2.4377362639479E-4]],[-262800,[17.050384798092,
-27.180376290126,-13.608963321694],[.0028175521080578,.0011358749093955,-4.9548725258825E-4]],[-233600,[38.093671910285,30.880588383337,-1.843688067413],[-.0011317697153459,.0016128814698472,8.4177586176055E-4]],[-204400,[-18.197852930878,31.932869934309,15.438294826279],[-.0019117272501813,-.0019146495909842,-1.9657304369835E-5]],[-175200,[8.528924039997,-29.618422200048,-11.805400994258],[.0031034370787005,5.139363329243E-4,-7.7293066202546E-4]],[-146E3,[40.94685725864,25.904973592021,-4.256336240499],
[-8.3652705194051E-4,.0018129497136404,8.156422827306E-4]],[-116800,[-12.326958895325,36.881883446292,15.217158258711],[-.0021166103705038,-.001481442003599,1.7401209844705E-4]],[-87600,[-.633258375909,-30.018759794709,-9.17193287495],[.0032016994581737,-2.5279858672148E-4,-.0010411088271861]],[-58400,[42.936048423883,20.344685584452,-6.588027007912],[-5.0525450073192E-4,.0019910074335507,7.7440196540269E-4]],[-29200,[-5.975910552974,40.61180995846,14.470131723673],[-.0022184202156107,-.0010562361130164,
3.3652250216211E-4]],[0,[-9.875369580774,-27.978926224737,-5.753711824704],[.0030287533248818,-.0011276087003636,-.0012651326732361]],[29200,[43.958831986165,14.214147973292,-8.808306227163],[-1.4717608981871E-4,.0021404187242141,7.1486567806614E-4]],[58400,[.67813676352,43.094461639362,13.243238780721],[-.0022358226110718,-6.3233636090933E-4,4.7664798895648E-4]],[87600,[-18.282602096834,-23.30503958666,-1.766620508028],[.0025567245263557,-.0019902940754171,-.0013943491701082]],[116800,[43.873338744526,
7.700705617215,-10.814273666425],[2.3174803055677E-4,.0022402163127924,6.2988756452032E-4]],[146E3,[7.392949027906,44.382678951534,11.629500214854],[-.002193281545383,-2.1751799585364E-4,5.9556516201114E-4]],[175200,[-24.981690229261,-16.204012851426,2.466457544298],[.001819398914958,-.0026765419531201,-.0013848283502247]],[204400,[42.530187039511,.845935508021,-12.554907527683],[6.5059779150669E-4,.0022725657282262,5.1133743202822E-4]],[233600,[13.999526486822,44.462363044894,9.669418486465],[-.0021079296569252,
1.7533423831993E-4,6.9128485798076E-4]],[262800,[-29.184024803031,-7.371243995762,6.493275957928],[9.3581363109681E-4,-.0030610357109184,-.0012364201089345]],[292E3,[39.831980671753,-6.078405766765,-13.909815358656],[.0011117769689167,.0022362097830152,3.6230548231153E-4]],[321200,[20.294955108476,43.417190420251,7.450091985932],[-.0019742157451535,5.3102050468554E-4,7.5938408813008E-4]],[350400,[-30.66999230216,2.318743558955,9.973480913858],[4.5605107450676E-5,-.0031308219926928,-9.9066533301924E-4]],
[379600,[35.626122155983,-12.897647509224,-14.777586508444],[.0016015684949743,.0021171931182284,1.8002516202204E-4]],[408800,[26.133186148561,41.232139187599,5.00640132622],[-.0017857704419579,8.6046232702817E-4,8.0614690298954E-4]],[438E3,[-29.57674022923,11.863535943587,12.631323039872],[-7.2292830060955E-4,-.0029587820140709,-7.08242964503E-4]],[467200,[29.910805787391,-19.159019294,-15.013363865194],[.0020871080437997,.0018848372554514,-3.8528655083926E-5]],[496400,[31.375957451819,38.050372720763,
2.433138343754],[-.0015546055556611,.0011699815465629,8.3565439266001E-4]],[525600,[-26.360071336928,20.662505904952,14.414696258958],[-.0013142373118349,-.0026236647854842,-4.2542017598193E-4]],[554800,[22.599441488648,-24.508879898306,-14.484045731468],[.0025454108304806,.0014917058755191,-3.0243665086079E-4]],[584E3,[35.877864013014,33.894226366071,-.224524636277],[-.0012941245730845,.0014560427668319,8.4762160640137E-4]],[613200,[-21.538149762417,28.204068269761,15.321973799534],[-.001731211740901,
-.0021939631314577,-1.631691327518E-4]],[642400,[13.971521374415,-28.339941764789,-13.083792871886],[.0029334630526035,9.1860931752944E-4,-5.9939422488627E-4]],[671600,[39.526942044143,28.93989736011,-2.872799527539],[-.0010068481658095,.001702113288809,8.3578230511981E-4]],[700800,[-15.576200701394,34.399412961275,15.466033737854],[-.0020098814612884,-.0017191109825989,7.0414782780416E-5]],[73E4,[4.24325283709,-30.118201690825,-10.707441231349],[.0031725847067411,1.609846120227E-4,-9.0672150593868E-4]]],
B=function(a,b,c){this.x=a;this.y=b;this.z=c};B.prototype.clone=function(){return new B(this.x,this.y,this.z)};B.prototype.ToAstroVector=function(a){return new E(this.x,this.y,this.z,a)};B.zero=function(){return new B(0,0,0)};B.prototype.quadrature=function(){return this.x*this.x+this.y*this.y+this.z*this.z};B.prototype.add=function(a){return new B(this.x+a.x,this.y+a.y,this.z+a.z)};B.prototype.sub=function(a){return new B(this.x-a.x,this.y-a.y,this.z-a.z)};B.prototype.incr=function(a){this.x+=a.x;
this.y+=a.y;this.z+=a.z};B.prototype.decr=function(a){this.x-=a.x;this.y-=a.y;this.z-=a.z};B.prototype.mul=function(a){return new B(a*this.x,a*this.y,a*this.z)};B.prototype.div=function(a){return new B(this.x/a,this.y/a,this.z/a)};B.prototype.mean=function(a){return new B((this.x+a.x)/2,(this.y+a.y)/2,(this.z+a.z)/2)};B.prototype.neg=function(){return new B(-this.x,-this.y,-this.z)};var X=function(a,b,c){this.tt=a;this.r=b;this.v=c};X.prototype.clone=function(){return new X(this.tt,this.r,this.v)};
X.prototype.sub=function(a){return new X(this.tt,this.r.sub(a.r),this.v.sub(a.v))};var Da=function(a){var b=new X(a,new B(0,0,0),new B(0,0,0));this.Jupiter=R(b,a,m.Jupiter,2.825345909524226E-7);this.Saturn=R(b,a,m.Saturn,8.459715185680659E-8);this.Uranus=R(b,a,m.Uranus,1.292024916781969E-8);this.Neptune=R(b,a,m.Neptune,1.524358900784276E-8);this.Jupiter.r.decr(b.r);this.Jupiter.v.decr(b.v);this.Saturn.r.decr(b.r);this.Saturn.v.decr(b.v);this.Uranus.r.decr(b.r);this.Uranus.v.decr(b.v);this.Neptune.r.decr(b.r);
this.Neptune.v.decr(b.v);this.Sun=new X(a,b.r.mul(-1),b.v.mul(-1))};Da.prototype.Acceleration=function(a){var b=Ta(a,2.959122082855911E-4,this.Sun.r);b.incr(Ta(a,2.825345909524226E-7,this.Jupiter.r));b.incr(Ta(a,8.459715185680659E-8,this.Saturn.r));b.incr(Ta(a,1.292024916781969E-8,this.Uranus.r));b.incr(Ta(a,1.524358900784276E-8,this.Neptune.r));return b};var Ua=function(a,b,c,d){this.tt=a;this.r=b;this.v=c;this.a=d};Ua.prototype.clone=function(){return new Ua(this.tt,this.r.clone(),this.v.clone(),
this.a.clone())};var ic=function(a,b){this.bary=a;this.grav=b},Ib=[],rd=new J([[.999432765338654,-.0336771074697641,0],[.0303959428906285,.902057912352809,.430543388542295],[-.0144994559663353,-.430299169409101,.902569881273754]]),tb=[{mu:2.82489428433814E-7,al:[1.446213296021224,3.5515522861824],a:[[.0028210960212903,0,0]],l:[[-1.925258348666E-4,4.9369589722645,.01358483658305],[-9.70803596076E-5,4.3188796477322,.01303413843243],[-8.988174165E-5,1.9080016428617,.00305064867158],[-5.53101050262E-5,
1.4936156681569,.01293892891155]],z:[[.0041510849668155,4.089939635545,-.01290686414666],[6.260521444113E-4,1.446188898627,3.5515522949802],[3.52747346169E-5,2.1256287034578,1.2727416567E-4]],zeta:[[3.142172466014E-4,2.7964219722923,-.002315096098],[9.04169207946E-5,1.0477061879627,-5.6920638196E-4]]},{mu:2.82483274392893E-7,al:[-.3735263437471362,1.76932271112347],a:[[.0044871037804314,0,0],[4.324367498E-7,1.819645606291,1.7822295777568]],l:[[8.576433172936E-4,4.3188693178264,.01303413830805],[4.549582875086E-4,
1.4936531751079,.01293892881962],[3.248939825174E-4,1.8196494533458,1.7822295777568],[-3.074250079334E-4,4.9377037005911,.01358483286724],[1.982386144784E-4,1.907986905476,.00305101212869],[1.834063551804E-4,2.1402853388529,.00145009789338],[-1.434383188452E-4,5.622214036663,.89111478887838],[-7.71939140944E-5,4.300272437235,2.6733443704266]],z:[[-.0093589104136341,4.0899396509039,-.01290686414666],[2.988994545555E-4,5.9097265185595,1.7693227079462],[2.13903639035E-4,2.1256289300016,1.2727418407E-4],
[1.980963564781E-4,2.743516829265,6.7797343009E-4],[1.210388158965E-4,5.5839943711203,3.20566149E-5],[8.37042048393E-5,1.6094538368039,-.90402165808846],[8.23525166369E-5,1.4461887708689,3.5515522949802]],zeta:[[.0040404917832303,1.0477063169425,-5.692064054E-4],[2.200421034564E-4,3.3368857864364,-1.2491307307E-4],[1.662544744719E-4,2.4134862374711,0],[5.90282470983E-5,5.9719930968366,-3.056160225E-5]]},{mu:2.82498184184723E-7,al:[.2874089391143348,.878207923589328],a:[[.0071566594572575,0,0],[1.393029911E-6,
1.1586745884981,2.6733443704266]],l:[[2.310797886226E-4,2.1402987195942,.00145009784384],[-1.828635964118E-4,4.3188672736968,.01303413828263],[1.512378778204E-4,4.9373102372298,.01358483481252],[-1.163720969778E-4,4.300265986149,2.6733443704266],[-9.55478069846E-5,1.4936612842567,.01293892879857],[8.15246854464E-5,5.6222137132535,.89111478887838],[-8.01219679602E-5,1.2995922951532,1.0034433456729],[-6.07017260182E-5,.64978769669238,.50172167043264]],z:[[.0014289811307319,2.1256295942739,1.2727413029E-4],
[7.71093122676E-4,5.5836330003496,3.20643411E-5],[5.925911780766E-4,4.0899396636448,-.01290686414666],[2.045597496146E-4,5.2713683670372,-.12523544076106],[1.785118648258E-4,.28743156721063,.8782079244252],[1.131999784893E-4,1.4462127277818,3.5515522949802],[-6.5877816921E-5,2.2702423990985,-1.7951364394537],[4.97058888328E-5,5.9096792204858,1.7693227129285]],zeta:[[.0015932721570848,3.3368862796665,-1.2491307058E-4],[8.533093128905E-4,2.4133881688166,0],[3.513347911037E-4,5.9720789850127,-3.056101771E-5],
[-1.441929255483E-4,1.0477061764435,-5.6920632124E-4]]},{mu:2.82492144889909E-7,al:[-.3620341291375704,.376486233433828],a:[[.0125879701715314,0,0],[3.595204947E-6,.64965776007116,.50172168165034],[2.7580210652E-6,1.808423578151,3.1750660413359]],l:[[5.586040123824E-4,2.1404207189815,.00145009793231],[-3.805813868176E-4,2.7358844897853,2.972965062E-5],[2.205152863262E-4,.649796525964,.5017216724358],[1.877895151158E-4,1.8084787604005,3.1750660413359],[7.66916975242E-5,6.2720114319755,1.3928364636651],
[7.47056855106E-5,1.2995916202344,1.0034433456729]],z:[[.0073755808467977,5.5836071576084,3.206509914E-5],[2.065924169942E-4,5.9209831565786,.37648624194703],[1.589869764021E-4,.28744006242623,.8782079244252],[-1.561131605348E-4,2.1257397865089,1.2727441285E-4],[1.486043380971E-4,1.4462134301023,3.5515522949802],[6.35073108731E-5,5.9096803285954,1.7693227129285],[5.99351698525E-5,4.1125517584798,-2.7985797954589],[5.40660842731E-5,5.5390350845569,.00286834082283],[-4.89596900866E-5,4.6218149483338,
-.62695712529519]],zeta:[[.0038422977898495,2.4133922085557,0],[.0022453891791894,5.9721736773277,-3.056125525E-5],[-2.604479450559E-4,3.3368746306409,-1.2491309972E-4],[3.3211214323E-5,5.5604137742337,.00290037688507]]}],fd=function(a,b,c,d){this.io=a;this.europa=b;this.ganymede=c;this.callisto=d};e.JupiterMoonsInfo=fd;e.JupiterMoons=function(a){a=new O(a);return new fd(kb(a,tb[0]),kb(a,tb[1]),kb(a,tb[2]),kb(a,tb[3]))};e.HelioVector=Z;e.HelioDistance=oa;e.CorrectLightTravel=lc;var nc=function(a,
b,c,d){this.observerBody=a;this.targetBody=b;this.aberration=c;this.observerPos=d};nc.prototype.Position=function(a){this.aberration&&(this.observerPos=Z(this.observerBody,a));var b=Z(this.targetBody,a);return new E(b.x-this.observerPos.x,b.y-this.observerPos.y,b.z-this.observerPos.z,a)};e.BackdatePosition=mc;e.GeoVector=W;e.BaryState=function(a,b){b=v(b);if(a===m.SSB)return new I(0,0,0,0,0,0,b);if(a===m.Pluto)return Hb(b,!1);var c=new Da(b.tt);switch(a){case m.Sun:return pa(c.Sun,b);case m.Jupiter:return pa(c.Jupiter,
b);case m.Saturn:return pa(c.Saturn,b);case m.Uranus:return pa(c.Uranus,b);case m.Neptune:return pa(c.Neptune,b);case m.Moon:case m.EMB:var d=Sa(M[m.Earth],b.tt);a=a===m.Moon?Ra(b):Bb(b);return new I(a.x+c.Sun.r.x+d.r.x,a.y+c.Sun.r.y+d.r.y,a.z+c.Sun.r.z+d.r.z,a.vx+c.Sun.v.x+d.v.x,a.vy+c.Sun.v.y+d.v.y,a.vz+c.Sun.v.z+d.v.z,b)}if(a in M)return a=Sa(M[a],b.tt),new I(c.Sun.r.x+a.r.x,c.Sun.r.y+a.r.y,c.Sun.r.z+a.r.z,c.Sun.v.x+a.v.x,c.Sun.v.y+a.v.y,c.Sun.v.z+a.v.z,b);throw'BaryState: Unsupported body "'+
a+'"';};e.HelioState=mb;e.Search=K;e.SearchSunLongitude=oc;e.PairLongitude=Jb;e.AngleFromSun=Ha;e.EclipticLongitude=qa;var pc=function(a,b,c,d,f,g,h,l){this.time=a;this.mag=b;this.phase_angle=c;this.helio_dist=d;this.geo_dist=f;this.gc=g;this.hc=h;this.ring_tilt=l;this.phase_fraction=(1+Math.cos(e.DEG2RAD*c))/2};e.IlluminationInfo=pc;e.Illumination=nb;e.SearchRelativeLongitude=Ia;e.MoonPhase=Kb;e.SearchMoonPhase=Wa;var rc=function(a,b){this.quarter=a;this.time=b};e.MoonQuarter=rc;e.SearchMoonQuarter=
qc;e.NextMoonQuarter=function(a){a=new Date(a.time.date.getTime()+5184E5);return qc(a)};var tc=function(a,b,c){this.pressure=a;this.temperature=b;this.density=c};e.AtmosphereInfo=tc;e.Atmosphere=sc;e.SearchRiseSet=function(a,b,c,d,f,g){g=void 0===g?0:g;if(!Number.isFinite(g)||0>g)throw"Invalid value for metersAboveGround: "+g;a:switch(a){case m.Sun:var h=Nc;break a;case m.Moon:h=Dd;break a;default:h=0}var l=sc(b.height-g),k=b.latitude*e.DEG2RAD,n=Math.sin(k);k=Math.cos(k);var p=1/Math.hypot(k,.996647180302104*
n),q=(b.height-g)/1E3,t=.175*Math.pow(1-.0065/283.15*(b.height-2/3*g),3.256);return uc(a,b,c,d,f,h,e.RAD2DEG*-(Math.sqrt(2*(1-t)*g/(1E3*Math.hypot((6378.1366*p+q)*k,(6335.438815127603*p+q)*n)))/(1-t))-Ed*l.density)};e.SearchAltitude=function(a,b,c,d,f,g){if(!Number.isFinite(g)||-90>g||90<g)throw"Invalid altitude angle: "+g;return uc(a,b,c,d,f,0,g)};var ud=function(a,b,c,d){this.tx=a;this.ty=b;this.ax=c;this.ay=d},gd=function(a,b){this.time=a;this.hor=b};e.HourAngleEvent=gd;e.SearchHourAngle=function(a,
b,c,d,f){f=void 0===f?1:f;za(b);d=v(d);var g=0;if(a===m.Earth)throw"Cannot search for hour angle of the Earth.";w(c);if(0>c||24<=c)throw"Invalid hour angle "+c;w(f);if(0===f)throw"Direction must be positive or negative.";for(;;){++g;var h=ca(d),l=Pa(a,d,b,!0,!0);h=(c+l.ra-b.longitude/15-h)%24;1===g?0<f?0>h&&(h+=24):0<h&&(h-=24):-12>h?h+=24:12<h&&(h-=24);if(.1>3600*Math.abs(h))return a=hb(d,b,l.ra,l.dec,"normal"),new gd(d,a);d=d.AddDays(h/24*.9972695717592592)}};e.HourAngle=function(a,b,c){var d=v(b);
b=bc(d);a=Pa(a,d,c,!0,!0);c=(c.longitude/15+b-a.ra)%24;0>c&&(c+=24);return c};var hd=function(a,b,c,d){this.mar_equinox=a;this.jun_solstice=b;this.sep_equinox=c;this.dec_solstice=d};e.SeasonInfo=hd;e.Seasons=function(a){function b(h,l,k){l=new Date(Date.UTC(a,l-1,k));h=oc(h,l,20);if(!h)throw"Cannot find season change near "+l.toISOString();return h}a instanceof Date&&Number.isFinite(a.getTime())&&(a=a.getUTCFullYear());if(!Number.isSafeInteger(a))throw"Cannot calculate seasons because year argument "+
a+" is neither a Date nor a safe integer.";var c=b(0,3,10),d=b(90,6,10),f=b(180,9,10),g=b(270,12,10);return new hd(c,d,f,g)};var wc=function(a,b,c,d){this.time=a;this.visibility=b;this.elongation=c;this.ecliptic_separation=d};e.ElongationEvent=wc;e.Elongation=vc;e.SearchMaxElongation=function(a,b){function c(n){var p=n.AddDays(-.005);n=n.AddDays(.005);p=Ha(a,p);n=Ha(a,n);return(p-n)/.01}b=v(b);var d={Mercury:{s1:50,s2:85},Venus:{s1:40,s2:50}}[a];if(!d)throw"SearchMaxElongation works for Mercury and Venus only.";
for(var f=0;2>=++f;){var g=qa(a,b),h=qa(m.Earth,b),l=Fa(g-h),k=g=h=void 0;l>=-d.s1&&l<+d.s1?(k=0,h=+d.s1,g=+d.s2):l>=+d.s2||l<-d.s2?(k=0,h=-d.s2,g=-d.s1):0<=l?(k=-Va(a)/4,h=+d.s1,g=+d.s2):(k=-Va(a)/4,h=-d.s2,g=-d.s1);l=b.AddDays(k);h=Ia(a,h,l);g=Ia(a,g,h);l=c(h);if(0<=l)throw"SearchMaxElongation: internal error: m1 = "+l;k=c(g);if(0>=k)throw"SearchMaxElongation: internal error: m2 = "+k;l=K(c,h,g,{init_f1:l,init_f2:k,dt_tolerance_seconds:10});if(!l)throw"SearchMaxElongation: failed search iter "+
f+" (t1="+h.toString()+", t2="+g.toString()+")";if(l.tt>=b.tt)return vc(a,l);b=g.AddDays(1)}throw"SearchMaxElongation: failed to find event after 2 tries.";};e.SearchPeakMagnitude=function(a,b){function c(k){var n=k.AddDays(-.005);k=k.AddDays(.005);n=nb(a,n).mag;return(nb(a,k).mag-n)/.01}if(a!==m.Venus)throw"SearchPeakMagnitude currently works for Venus only.";b=v(b);for(var d=0;2>=++d;){var f=qa(a,b),g=qa(m.Earth,b),h=Fa(f-g),l=f=g=void 0;-10<=h&&10>h?(l=0,g=10,f=30):30<=h||-30>h?(l=0,g=-30,f=-10):
0<=h?(l=-Va(a)/4,g=10,f=30):(l=-Va(a)/4,g=-30,f=-10);h=b.AddDays(l);g=Ia(a,g,h);f=Ia(a,f,g);h=c(g);if(0<=h)throw"SearchPeakMagnitude: internal error: m1 = "+h;l=c(f);if(0>=l)throw"SearchPeakMagnitude: internal error: m2 = "+l;h=K(c,g,f,{init_f1:h,init_f2:l,dt_tolerance_seconds:10});if(!h)throw"SearchPeakMagnitude: failed search iter "+d+" (t1="+g.toString()+", t2="+f.toString()+")";if(h.tt>=b.tt)return nb(a,h);b=f.AddDays(1)}throw"SearchPeakMagnitude: failed to find event after 2 tries.";};var Ja;
(function(a){a[a.Pericenter=0]="Pericenter";a[a.Apocenter=1]="Apocenter"})(Ja=e.ApsisKind||(e.ApsisKind={}));var Xa=function(a,b,c){this.time=a;this.kind=b;this.dist_au=c;this.dist_km=c*e.KM_PER_AU};e.Apsis=Xa;e.SearchLunarApsis=xc;e.NextLunarApsis=function(a){var b=xc(a.time.AddDays(11));if(1!==b.kind+a.kind)throw"NextLunarApsis INTERNAL ERROR: did not find alternating apogee/perigee: prev="+a.kind+" @ "+a.time.toString()+", next="+b.kind+" @ "+b.time.toString();return b};e.SearchPlanetApsis=zc;
e.NextPlanetApsis=function(a,b){if(b.kind!==Ja.Pericenter&&b.kind!==Ja.Apocenter)throw"Invalid apsis kind: "+b.kind;var c=b.time.AddDays(.25*aa[a].OrbitalPeriod);a=zc(a,c);if(1!==a.kind+b.kind)throw"Internal error: previous apsis was "+b.kind+", but found "+a.kind+" for next apsis.";return a};e.InverseRotation=Ka;e.CombineRotation=ja;e.IdentityMatrix=function(){return new J([[1,0,0],[0,1,0],[0,0,1]])};e.Pivot=function(a,b,c){if(0!==b&&1!==b&&2!==b)throw"Invalid axis "+b+". Must be [0, 1, 2].";var d=
w(c)*e.DEG2RAD;c=Math.cos(d);d=Math.sin(d);var f=(b+1)%3,g=(b+2)%3,h=[[0,0,0],[0,0,0],[0,0,0]];h[f][f]=c*a.rot[f][f]-d*a.rot[f][g];h[f][g]=d*a.rot[f][f]+c*a.rot[f][g];h[f][b]=a.rot[f][b];h[g][f]=c*a.rot[g][f]-d*a.rot[g][g];h[g][g]=d*a.rot[g][f]+c*a.rot[g][g];h[g][b]=a.rot[g][b];h[b][f]=c*a.rot[b][f]-d*a.rot[b][g];h[b][g]=d*a.rot[b][f]+c*a.rot[b][g];h[b][b]=a.rot[b][b];return new J(h)};e.VectorFromSphere=lb;e.EquatorFromVector=Mb;e.SphereFromVector=Nb;e.HorizonFromVector=function(a,b){a=Nb(a);a.lon=
Ac(a.lon);a.lat+=Oa(b,a.lat);return a};e.VectorFromHorizon=function(a,b,c){b=v(b);var d=Ac(a.lon);c=a.lat+Bc(c,a.lat);a=new Ba(c,d,a.dist);return lb(a,b)};e.Refraction=Oa;e.InverseRefraction=Bc;e.RotateVector=Ya;e.RotateState=Ea;e.Rotation_EQJ_ECL=Cc;e.Rotation_ECL_EQJ=function(){return new J([[1,0,0],[0,.9174821430670688,.3977769691083922],[0,-.3977769691083922,.9174821430670688]])};e.Rotation_EQJ_EQD=ob;e.Rotation_EQJ_ECT=function(a){var b=v(a);a=ob(b);b=Jc(b);return ja(a,b)};e.Rotation_ECT_EQJ=
function(a){var b=v(a);a=Ic(b);b=pb(b);return ja(a,b)};e.Rotation_EQD_EQJ=pb;e.Rotation_EQD_HOR=Ob;e.Rotation_HOR_EQD=Dc;e.Rotation_HOR_EQJ=Ec;e.Rotation_EQJ_HOR=function(a,b){a=Ec(a,b);return Ka(a)};e.Rotation_EQD_ECL=Fc;e.Rotation_ECL_EQD=Gc;e.Rotation_ECL_HOR=Hc;e.Rotation_HOR_ECL=function(a,b){a=Hc(a,b);return Ka(a)};e.Rotation_EQJ_GAL=function(){return new J([[-.0548624779711344,.4941095946388765,-.8676668813529025],[-.8734572784246782,-.4447938112296831,-.1980677870294097],[-.483800052994852,
.7470034631630423,.4559861124470794]])};e.Rotation_GAL_EQJ=function(){return new J([[-.0548624779711344,-.8734572784246782,-.483800052994852],[.4941095946388765,-.4447938112296831,.7470034631630423],[-.8676668813529025,-.1980677870294097,.4559861124470794]])};e.Rotation_ECT_EQD=Ic;e.Rotation_EQD_ECT=Jc;var Fd=[["And","Andromeda"],["Ant","Antila"],["Aps","Apus"],["Aql","Aquila"],["Aqr","Aquarius"],["Ara","Ara"],["Ari","Aries"],["Aur","Auriga"],["Boo","Bootes"],["Cae","Caelum"],["Cam","Camelopardis"],
["Cap","Capricornus"],["Car","Carina"],["Cas","Cassiopeia"],["Cen","Centaurus"],["Cep","Cepheus"],["Cet","Cetus"],["Cha","Chamaeleon"],["Cir","Circinus"],["CMa","Canis Major"],["CMi","Canis Minor"],["Cnc","Cancer"],["Col","Columba"],["Com","Coma Berenices"],["CrA","Corona Australis"],["CrB","Corona Borealis"],["Crt","Crater"],["Cru","Crux"],["Crv","Corvus"],["CVn","Canes Venatici"],["Cyg","Cygnus"],["Del","Delphinus"],["Dor","Dorado"],["Dra","Draco"],["Equ","Equuleus"],["Eri","Eridanus"],["For","Fornax"],
["Gem","Gemini"],["Gru","Grus"],["Her","Hercules"],["Hor","Horologium"],["Hya","Hydra"],["Hyi","Hydrus"],["Ind","Indus"],["Lac","Lacerta"],["Leo","Leo"],["Lep","Lepus"],["Lib","Libra"],["LMi","Leo Minor"],["Lup","Lupus"],["Lyn","Lynx"],["Lyr","Lyra"],["Men","Mensa"],["Mic","Microscopium"],["Mon","Monoceros"],["Mus","Musca"],["Nor","Norma"],["Oct","Octans"],["Oph","Ophiuchus"],["Ori","Orion"],["Pav","Pavo"],["Peg","Pegasus"],["Per","Perseus"],["Phe","Phoenix"],["Pic","Pictor"],["PsA","Pisces Austrinus"],
["Psc","Pisces"],["Pup","Puppis"],["Pyx","Pyxis"],["Ret","Reticulum"],["Scl","Sculptor"],["Sco","Scorpius"],["Sct","Scutum"],["Ser","Serpens"],["Sex","Sextans"],["Sge","Sagitta"],["Sgr","Sagittarius"],["Tau","Taurus"],["Tel","Telescopium"],["TrA","Triangulum Australe"],["Tri","Triangulum"],["Tuc","Tucana"],["UMa","Ursa Major"],["UMi","Ursa Minor"],["Vel","Vela"],["Vir","Virgo"],["Vol","Volans"],["Vul","Vulpecula"]],Gd=[[83,0,8640,2112],[83,2880,5220,2076],[83,7560,8280,2068],[83,6480,7560,2064],[15,
0,2880,2040],[10,3300,3840,1968],[15,0,1800,1920],[10,3840,5220,1920],[83,6300,6480,1920],[33,7260,7560,1920],[15,0,1263,1848],[10,4140,4890,1848],[83,5952,6300,1800],[15,7260,7440,1800],[10,2868,3300,1764],[33,3300,4080,1764],[83,4680,5952,1680],[13,1116,1230,1632],[33,7350,7440,1608],[33,4080,4320,1596],[15,0,120,1584],[83,5040,5640,1584],[15,8490,8640,1584],[33,4320,4860,1536],[33,4860,5190,1512],[15,8340,8490,1512],[10,2196,2520,1488],[33,7200,7350,1476],[15,7393.2,7416,1462],[10,2520,2868,1440],
[82,2868,3030,1440],[33,7116,7200,1428],[15,7200,7393.2,1428],[15,8232,8340,1418],[13,0,876,1404],[33,6990,7116,1392],[13,612,687,1380],[13,876,1116,1368],[10,1116,1140,1368],[15,8034,8232,1350],[10,1800,2196,1344],[82,5052,5190,1332],[33,5190,6990,1332],[10,1140,1200,1320],[15,7968,8034,1320],[15,7416,7908,1316],[13,0,612,1296],[50,2196,2340,1296],[82,4350,4860,1272],[33,5490,5670,1272],[15,7908,7968,1266],[10,1200,1800,1260],[13,8232,8400,1260],[33,5670,6120,1236],[62,735,906,1212],[33,6120,6564,
1212],[13,0,492,1200],[62,492,600,1200],[50,2340,2448,1200],[13,8400,8640,1200],[82,4860,5052,1164],[13,0,402,1152],[13,8490,8640,1152],[39,6543,6564,1140],[33,6564,6870,1140],[30,6870,6900,1140],[62,600,735,1128],[82,3030,3300,1128],[13,60,312,1104],[82,4320,4350,1080],[50,2448,2652,1068],[30,7887,7908,1056],[30,7875,7887,1050],[30,6900,6984,1044],[82,3300,3660,1008],[82,3660,3882,960],[8,5556,5670,960],[39,5670,5880,960],[50,3330,3450,954],[0,0,906,882],[62,906,924,882],[51,6969,6984,876],[62,1620,
1689,864],[30,7824,7875,864],[44,7875,7920,864],[7,2352,2652,852],[50,2652,2790,852],[0,0,720,840],[44,7920,8214,840],[44,8214,8232,828],[0,8232,8460,828],[62,924,978,816],[82,3882,3960,816],[29,4320,4440,816],[50,2790,3330,804],[48,3330,3558,804],[0,258,507,792],[8,5466,5556,792],[0,8460,8550,770],[29,4440,4770,768],[0,8550,8640,752],[29,5025,5052,738],[80,870,978,736],[62,978,1620,736],[7,1620,1710,720],[51,6543,6969,720],[82,3960,4320,696],[30,7080,7530,696],[7,1710,2118,684],[48,3558,3780,684],
[29,4770,5025,684],[0,0,24,672],[80,507,600,672],[7,2118,2352,672],[37,2838,2880,672],[30,7530,7824,672],[30,6933,7080,660],[80,690,870,654],[25,5820,5880,648],[8,5430,5466,624],[25,5466,5820,624],[51,6612,6792,624],[48,3870,3960,612],[51,6792,6933,612],[80,600,690,600],[66,258,306,570],[48,3780,3870,564],[87,7650,7710,564],[77,2052,2118,548],[0,24,51,528],[73,5730,5772,528],[37,2118,2238,516],[87,7140,7290,510],[87,6792,6930,506],[0,51,306,504],[87,7290,7404,492],[37,2811,2838,480],[87,7404,7650,
468],[87,6930,7140,460],[6,1182,1212,456],[75,6792,6840,444],[59,2052,2076,432],[37,2238,2271,420],[75,6840,7140,388],[77,1788,1920,384],[39,5730,5790,384],[75,7140,7290,378],[77,1662,1788,372],[77,1920,2016,372],[23,4620,4860,360],[39,6210,6570,344],[23,4272,4620,336],[37,2700,2811,324],[39,6030,6210,308],[61,0,51,300],[77,2016,2076,300],[37,2520,2700,300],[61,7602,7680,300],[37,2271,2496,288],[39,6570,6792,288],[31,7515,7578,284],[61,7578,7602,284],[45,4146,4272,264],[59,2247,2271,240],[37,2496,
2520,240],[21,2811,2853,240],[61,8580,8640,240],[6,600,1182,238],[31,7251,7308,204],[8,4860,5430,192],[61,8190,8580,180],[21,2853,3330,168],[45,3330,3870,168],[58,6570,6718.4,150],[3,6718.4,6792,150],[31,7500,7515,144],[20,2520,2526,132],[73,6570,6633,108],[39,5790,6030,96],[58,6570,6633,72],[61,7728,7800,66],[66,0,720,48],[73,6690,6792,48],[31,7308,7500,48],[34,7500,7680,48],[61,7680,7728,48],[61,7920,8190,48],[61,7800,7920,42],[20,2526,2592,36],[77,1290,1662,0],[59,1662,1680,0],[20,2592,2910,0],
[85,5280,5430,0],[58,6420,6570,0],[16,954,1182,-42],[77,1182,1290,-42],[73,5430,5856,-78],[59,1680,1830,-96],[59,2100,2247,-96],[73,6420,6468,-96],[73,6570,6690,-96],[3,6690,6792,-96],[66,8190,8580,-96],[45,3870,4146,-144],[85,4146,4260,-144],[66,0,120,-168],[66,8580,8640,-168],[85,5130,5280,-192],[58,5730,5856,-192],[3,7200,7392,-216],[4,7680,7872,-216],[58,6180,6468,-240],[54,2100,2910,-264],[35,1770,1830,-264],[59,1830,2100,-264],[41,2910,3012,-264],[74,3450,3870,-264],[85,4260,4620,-264],[58,
6330,6360,-280],[3,6792,7200,-288.8],[35,1740,1770,-348],[4,7392,7680,-360],[73,6180,6570,-384],[72,6570,6792,-384],[41,3012,3090,-408],[58,5856,5895,-438],[41,3090,3270,-456],[26,3870,3900,-456],[71,5856,5895,-462],[47,5640,5730,-480],[28,4530,4620,-528],[85,4620,5130,-528],[41,3270,3510,-576],[16,600,954,-585.2],[35,954,1350,-585.2],[26,3900,4260,-588],[28,4260,4530,-588],[47,5130,5370,-588],[58,5856,6030,-590],[16,0,600,-612],[11,7680,7872,-612],[4,7872,8580,-612],[16,8580,8640,-612],[41,3510,
3690,-636],[35,1692,1740,-654],[46,1740,2202,-654],[11,7200,7680,-672],[41,3690,3810,-700],[41,4530,5370,-708],[47,5370,5640,-708],[71,5640,5760,-708],[35,1650,1692,-720],[58,6030,6336,-720],[76,6336,6420,-720],[41,3810,3900,-748],[19,2202,2652,-792],[41,4410,4530,-792],[41,3900,4410,-840],[36,1260,1350,-864],[68,3012,3372,-882],[35,1536,1650,-888],[76,6420,6900,-888],[65,7680,8280,-888],[70,8280,8400,-888],[36,1080,1260,-950],[1,3372,3960,-954],[70,0,600,-960],[36,600,1080,-960],[35,1392,1536,-960],
[70,8400,8640,-960],[14,5100,5370,-1008],[49,5640,5760,-1008],[71,5760,5911.5,-1008],[9,1740,1800,-1032],[22,1800,2370,-1032],[67,2880,3012,-1032],[35,1230,1392,-1056],[71,5911.5,6420,-1092],[24,6420,6900,-1092],[76,6900,7320,-1092],[53,7320,7680,-1092],[35,1080,1230,-1104],[9,1620,1740,-1116],[49,5520,5640,-1152],[63,0,840,-1156],[35,960,1080,-1176],[40,1470,1536,-1176],[9,1536,1620,-1176],[38,7680,7920,-1200],[67,2160,2880,-1218],[84,2880,2940,-1218],[35,870,960,-1224],[40,1380,1470,-1224],[63,
0,660,-1236],[12,2160,2220,-1260],[84,2940,3042,-1272],[40,1260,1380,-1276],[32,1380,1440,-1276],[63,0,570,-1284],[35,780,870,-1296],[64,1620,1800,-1296],[49,5418,5520,-1296],[84,3042,3180,-1308],[12,2220,2340,-1320],[14,4260,4620,-1320],[49,5100,5418,-1320],[56,5418,5520,-1320],[32,1440,1560,-1356],[84,3180,3960,-1356],[14,3960,4050,-1356],[5,6300,6480,-1368],[78,6480,7320,-1368],[38,7920,8400,-1368],[40,1152,1260,-1380],[64,1800,1980,-1380],[12,2340,2460,-1392],[63,0,480,-1404],[35,480,780,-1404],
[63,8400,8640,-1404],[32,1560,1650,-1416],[56,5520,5911.5,-1440],[43,7320,7680,-1440],[64,1980,2160,-1464],[18,5460,5520,-1464],[5,5911.5,5970,-1464],[18,5370,5460,-1526],[5,5970,6030,-1526],[64,2160,2460,-1536],[12,2460,3252,-1536],[14,4050,4260,-1536],[27,4260,4620,-1536],[14,4620,5232,-1536],[18,4860,4920,-1560],[5,6030,6060,-1560],[40,780,1152,-1620],[69,1152,1650,-1620],[18,5310,5370,-1620],[5,6060,6300,-1620],[60,6300,6480,-1620],[81,7920,8400,-1620],[32,1650,2370,-1680],[18,4920,5310,-1680],
[79,5310,6120,-1680],[81,0,480,-1800],[42,1260,1650,-1800],[86,2370,3252,-1800],[12,3252,4050,-1800],[55,4050,4920,-1800],[60,6480,7680,-1800],[43,7680,8400,-1800],[81,8400,8640,-1800],[81,270,480,-1824],[42,0,1260,-1980],[17,2760,4920,-1980],[2,4920,6480,-1980],[52,1260,2760,-2040],[57,0,8640,-2160]],Tb,id,jd=function(a,b,c,d){this.symbol=a;this.name=b;this.ra1875=c;this.dec1875=d};e.ConstellationInfo=jd;e.Constellation=function(a,b){w(a);w(b);if(-90>b||90<b)throw"Invalid declination angle. Must be -90..+90.";
a%=24;0>a&&(a+=24);Tb||(Tb=ob(new O(-45655.74141261017)),id=new O(0));a=new Ba(b,15*a,1);a=lb(a,id);a=Ya(Tb,a);a=Mb(a);b=10/240;for(var c=b/15,d=$jscomp.makeIterator(Gd),f=d.next();!f.done;f=d.next()){f=f.value;var g=f[1]*c,h=f[2]*c;if(f[3]*b<=a.dec&&g<=a.ra&&a.ra<h)return b=Fd[f[0]],new jd(b[0],b[1],a.ra,a.dec)}throw"Unable to find constellation for given coordinates.";};var S;(function(a){a.Penumbral="penumbral";a.Partial="partial";a.Annular="annular";a.Total="total"})(S=e.EclipseKind||(e.EclipseKind=
{}));var Pc=function(a,b,c,d,f,g){this.kind=a;this.obscuration=b;this.peak=c;this.sd_penum=d;this.sd_partial=f;this.sd_total=g};e.LunarEclipseInfo=Pc;var xd=function(a,b,c,d,f,g,h){this.time=a;this.u=b;this.r=c;this.k=d;this.p=f;this.target=g;this.dir=h};e.SearchLunarEclipse=Oc;var Rc=function(a,b,c,d,f,g){this.kind=a;this.obscuration=b;this.peak=c;this.distance=d;this.latitude=f;this.longitude=g};e.GlobalSolarEclipseInfo=Rc;e.NextLunarEclipse=function(a){a=v(a);a=a.AddDays(10);return Oc(a)};e.SearchGlobalSolarEclipse=
Qc;e.NextGlobalSolarEclipse=function(a){a=v(a);a=a.AddDays(10);return Qc(a)};var Vc=function(a,b){this.time=a;this.altitude=b};e.EclipseEvent=Vc;var Xc=function(a,b,c,d,f,g,h){this.kind=a;this.obscuration=b;this.partial_begin=c;this.total_begin=d;this.peak=f;this.total_end=g;this.partial_end=h};e.LocalSolarEclipseInfo=Xc;e.SearchLocalSolarEclipse=Wc;e.NextLocalSolarEclipse=function(a,b){a=v(a);a=a.AddDays(10);return Wc(a,b)};var $c=function(a,b,c,d){this.start=a;this.peak=b;this.finish=c;this.separation=
d};e.TransitInfo=$c;e.SearchTransit=Zc;e.NextTransit=function(a,b){b=v(b);b=b.AddDays(100);return Zc(a,b)};var ra;(function(a){a[a.Invalid=0]="Invalid";a[a.Ascending=1]="Ascending";a[a.Descending=-1]="Descending"})(ra=e.NodeEventKind||(e.NodeEventKind={}));var bd=function(a,b){this.kind=a;this.time=b};e.NodeEventInfo=bd;e.SearchMoonNode=ad;e.NextMoonNode=function(a){var b=a.time.AddDays(10);b=ad(b);switch(a.kind){case ra.Ascending:if(b.kind!==ra.Descending)throw"Internal error: previous node was ascending, but this node was: "+
b.kind;break;case ra.Descending:if(b.kind!==ra.Ascending)throw"Internal error: previous node was descending, but this node was: "+b.kind;break;default:throw"Previous node has an invalid node kind: "+a.kind;}return b};var Ub=function(a,b,c,d){this.ra=a;this.dec=b;this.spin=c;this.north=d};e.AxisInfo=Ub;e.RotationAxis=function(a,b){b=v(b);var c=b.tt,d=c/36525;switch(a){case m.Sun:a=286.13;var f=63.87;c=84.176+14.1844*c;break;case m.Mercury:a=281.0103-.0328*d;f=61.4155-.0049*d;c=329.5988+6.1385108*c+
.01067257*Math.sin(e.DEG2RAD*(174.7910857+4.092335*c))-.00112309*Math.sin(e.DEG2RAD*(349.5821714+8.18467*c))-1.104E-4*Math.sin(e.DEG2RAD*(164.3732571+12.277005*c))-2.539E-5*Math.sin(e.DEG2RAD*(339.1643429+16.36934*c))-5.71E-6*Math.sin(e.DEG2RAD*(153.9554286+20.461675*c));break;case m.Venus:a=272.76;f=67.16;c=160.2-1.4813688*c;break;case m.Earth:return a=xa([0,0,1],b,F.Into2000),a=wa(a,b,F.Into2000),a=new E(a[0],a[1],a[2],b),c=Mb(a),new Ub(c.ra,c.dec,190.41375788700253+360.9856122880876*b.ut,a);case m.Moon:var g=
e.DEG2RAD*(125.045-.0529921*c),h=e.DEG2RAD*(250.089-.1059842*c),l=e.DEG2RAD*(260.008+13.0120009*c),k=e.DEG2RAD*(176.625+13.3407154*c),n=e.DEG2RAD*(357.529+.9856003*c),p=e.DEG2RAD*(311.589+26.4057084*c),q=e.DEG2RAD*(134.963+13.064993*c),t=e.DEG2RAD*(276.617+.3287146*c),y=e.DEG2RAD*(34.226+1.7484877*c),x=e.DEG2RAD*(15.134-.1589763*c),z=e.DEG2RAD*(119.743+.0036096*c),ab=e.DEG2RAD*(239.961+.1643573*c),va=e.DEG2RAD*(25.053+12.9590088*c);a=269.9949+.0031*d-3.8787*Math.sin(g)-.1204*Math.sin(h)+.07*Math.sin(l)-
.0172*Math.sin(k)+.0072*Math.sin(p)-.0052*Math.sin(x)+.0043*Math.sin(va);f=66.5392+.013*d+1.5419*Math.cos(g)+.0239*Math.cos(h)-.0278*Math.cos(l)+.0068*Math.cos(k)-.0029*Math.cos(p)+9E-4*Math.cos(q)+8E-4*Math.cos(x)-9E-4*Math.cos(va);c=38.3213+(13.17635815-1.4E-12*c)*c+3.561*Math.sin(g)+.1208*Math.sin(h)-.0642*Math.sin(l)+.0158*Math.sin(k)+.0252*Math.sin(n)-.0066*Math.sin(p)-.0047*Math.sin(q)-.0046*Math.sin(t)+.0028*Math.sin(y)+.0052*Math.sin(x)+.004*Math.sin(z)+.0019*Math.sin(ab)-.0044*Math.sin(va);
break;case m.Mars:a=317.269202-.10927547*d+6.8E-5*Math.sin(e.DEG2RAD*(198.991226+19139.4819985*d))+2.38E-4*Math.sin(e.DEG2RAD*(226.292679+38280.8511281*d))+5.2E-5*Math.sin(e.DEG2RAD*(249.663391+57420.7251593*d))+9E-6*Math.sin(e.DEG2RAD*(266.18351+76560.636795*d))+.419057*Math.sin(e.DEG2RAD*(79.398797+.5042615*d));f=54.432516-.05827105*d+5.1E-5*Math.cos(e.DEG2RAD*(122.433576+19139.9407476*d))+1.41E-4*Math.cos(e.DEG2RAD*(43.058401+38280.8753272*d))+3.1E-5*Math.cos(e.DEG2RAD*(57.663379+57420.7517205*
d))+5E-6*Math.cos(e.DEG2RAD*(79.476401+76560.6495004*d))+1.591274*Math.cos(e.DEG2RAD*(166.325722+.5042615*d));c=176.049863+350.891982443297*c+1.45E-4*Math.sin(e.DEG2RAD*(129.071773+19140.0328244*d))+1.57E-4*Math.sin(e.DEG2RAD*(36.352167+38281.0473591*d))+4E-5*Math.sin(e.DEG2RAD*(56.668646+57420.929536*d))+1E-6*Math.sin(e.DEG2RAD*(67.364003+76560.2552215*d))+1E-6*Math.sin(e.DEG2RAD*(104.79268+95700.4387578*d))+.584542*Math.sin(e.DEG2RAD*(95.391654+.5042615*d));break;case m.Jupiter:f=e.DEG2RAD*(99.360714+
4850.4046*d);g=e.DEG2RAD*(175.895369+1191.9605*d);h=e.DEG2RAD*(300.323162+262.5475*d);l=e.DEG2RAD*(114.012305+6070.2476*d);k=e.DEG2RAD*(49.511251+64.3*d);a=268.056595-.006499*d+1.17E-4*Math.sin(f)+9.38E-4*Math.sin(g)+.001432*Math.sin(h)+3E-5*Math.sin(l)+.00215*Math.sin(k);f=64.495303+.002413*d+5E-5*Math.cos(f)+4.04E-4*Math.cos(g)+6.17E-4*Math.cos(h)-1.3E-5*Math.cos(l)+9.26E-4*Math.cos(k);c=284.95+870.536*c;break;case m.Saturn:a=40.589-.036*d;f=83.537-.004*d;c=38.9+810.7939024*c;break;case m.Uranus:a=
257.311;f=-15.175;c=203.81-501.1600928*c;break;case m.Neptune:d=e.DEG2RAD*(357.85+52.316*d);a=299.36+.7*Math.sin(d);f=43.46-.51*Math.cos(d);c=249.978+541.1397757*c-.48*Math.sin(d);break;case m.Pluto:a=132.993;f=-6.163;c=302.695+56.3625225*c;break;default:throw"Invalid body: "+a;}d=f*e.DEG2RAD;g=a*e.DEG2RAD;h=Math.cos(d);b=new E(h*Math.cos(g),h*Math.sin(g),Math.sin(d),b);return new Ub(a/15,f,c,b)};e.LagrangePoint=function(a,b,c,d){var f=v(b);b=C(c);var g=C(d);c===m.Earth&&d===m.Moon?(c=new I(0,0,0,
0,0,0,f),d=Ra(f)):(c=mb(c,f),d=mb(d,f));return cd(a,c,b,d,g)};e.LagrangePointFast=cd;var H=function(a,b,c){b=v(b);this.originBody=a;for(var d=$jscomp.makeIterator(c),f=d.next();!f.done;f=d.next())if(f.value.t.tt!==b.tt)throw"Inconsistent times in bodyStates";d=[];f=H.CalcSolarSystem(b);this.curr=new kd(b,f,d);a=this.InternalBodyState(a);c=$jscomp.makeIterator(c);for(f=c.next();!f.done;f=c.next()){var g=f.value;f=new B(g.x+a.r.x,g.y+a.r.y,g.z+a.r.z);g=new B(g.vx+a.v.x,g.vy+a.v.y,g.vz+a.v.z);var h=
B.zero();d.push(new Ua(b.tt,f,g,h))}this.CalcBodyAccelerations();this.prev=this.Duplicate()};H.prototype.Update=function(a){a=v(a);var b=a.tt-this.curr.time.tt;if(0===b)this.prev=this.Duplicate();else{this.Swap();this.curr.time=a;this.curr.gravitators=H.CalcSolarSystem(a);for(var c=0;c<this.curr.bodies.length;++c){var d=this.prev.bodies[c];this.curr.bodies[c].r=Ca(b,d.r,d.v,d.a)}this.CalcBodyAccelerations();for(c=0;c<this.curr.bodies.length;++c){d=this.prev.bodies[c];var f=this.curr.bodies[c],g=d.a.mean(f.a);
f.tt=a.tt;f.r=Ca(b,d.r,d.v,g);f.v=Eb(b,d.v,g)}this.CalcBodyAccelerations()}b=[];c=this.InternalBodyState(this.originBody);d=$jscomp.makeIterator(this.curr.bodies);for(f=d.next();!f.done;f=d.next())f=f.value,b.push(new I(f.r.x-c.r.x,f.r.y-c.r.y,f.r.z-c.r.z,f.v.x-c.v.x,f.v.y-c.v.y,f.v.z-c.v.z,a));return b};H.prototype.Swap=function(){var a=this.curr;this.curr=this.prev;this.prev=a};H.prototype.SolarSystemBodyState=function(a){a=this.InternalBodyState(a);var b=this.InternalBodyState(this.originBody);
return pa(a.sub(b),this.curr.time)};H.prototype.InternalBodyState=function(a){if(a===m.SSB)return new X(this.curr.time.tt,B.zero(),B.zero());var b=this.curr.gravitators[a];if(b)return b;throw"Invalid body: "+a;};H.CalcSolarSystem=function(a){var b={},c=new X(a.tt,B.zero(),B.zero());b[m.Mercury]=R(c,a.tt,m.Mercury,4.912547451450812E-11);b[m.Venus]=R(c,a.tt,m.Venus,7.243452486162703E-10);b[m.Earth]=R(c,a.tt,m.Earth,8.997011346712498E-10);b[m.Mars]=R(c,a.tt,m.Mars,9.549535105779258E-11);b[m.Jupiter]=
R(c,a.tt,m.Jupiter,2.825345909524226E-7);b[m.Saturn]=R(c,a.tt,m.Saturn,8.459715185680659E-8);b[m.Uranus]=R(c,a.tt,m.Uranus,1.292024916781969E-8);b[m.Neptune]=R(c,a.tt,m.Neptune,1.524358900784276E-8);for(var d in b)b[d].r.decr(c.r),b[d].v.decr(c.v);b[m.Sun]=new X(a.tt,c.r.neg(),c.v.neg());return b};H.prototype.CalcBodyAccelerations=function(){for(var a=$jscomp.makeIterator(this.curr.bodies),b=a.next();!b.done;b=a.next())b=b.value,b.a=B.zero(),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Sun].r,
2.959122082855911E-4),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Mercury].r,4.912547451450812E-11),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Venus].r,7.243452486162703E-10),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Earth].r,8.997011346712498E-10),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Mars].r,9.549535105779258E-11),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Jupiter].r,2.825345909524226E-7),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Saturn].r,8.459715185680659E-8),
H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Uranus].r,1.292024916781969E-8),H.AddAcceleration(b.a,b.r,this.curr.gravitators[m.Neptune].r,1.524358900784276E-8)};H.AddAcceleration=function(a,b,c,d){var f=c.x-b.x,g=c.y-b.y;b=c.z-b.z;c=f*f+g*g+b*b;d/=c*Math.sqrt(c);a.x+=f*d;a.y+=g*d;a.z+=b*d};H.prototype.Duplicate=function(){var a={};for(b in this.curr.gravitators)a[b]=this.curr.gravitators[b].clone();var b=[];for(var c=$jscomp.makeIterator(this.curr.bodies),d=c.next();!d.done;d=c.next())b.push(d.value.clone());
return new kd(this.curr.time,a,b)};$jscomp.global.Object.defineProperties(H.prototype,{OriginBody:{configurable:!0,enumerable:!0,get:function(){return this.originBody}},Time:{configurable:!0,enumerable:!0,get:function(){return this.curr.time}}});e.GravitySimulator=H;var kd=function(a,b,c){this.time=a;this.gravitators=b;this.bodies=c}},{}]},{},[1])(1)});

; return module.exports; })();
var RULES = {"acts":[{"key":"train-hard","label":"Hard training","category":"body","element":"fire","planets":{"Mars":1,"Sun":0.55},"hourRulers":["Mars","Sun"],"aspects":"effort","signs":{"Aries":"fast fire","Leo":"proud fire","Scorpio":"grinding depth","Capricorn":"endurance"},"phase":"waxing","voc":"neutral","gloss":"Mars work — give the force a worthy target.","mvp":"move for ten minutes at any intensity — the streak matters more than the session"},{"key":"endurance","label":"Long run / endurance","category":"body","element":"fire","planets":{"Mars":1,"Saturn":0.55},"hourRulers":["Mars","Saturn"],"aspects":"effort","signs":{"Sagittarius":"far-ranging","Capricorn":"the long climb","Aquarius":"steady air"},"phase":null,"voc":"neutral","gloss":"Mars pointed down a long road, Saturn keeping the pace.","mvp":"go half the distance, slowly"},{"key":"gentle-movement","label":"Yoga / stretch / walk","category":"body","element":"water","planets":{"Venus":1,"Moon":0.55},"hourRulers":["Venus","Moon"],"aspects":"soft","signs":{"Taurus":"the body settled","Pisces":"fluid","Libra":"balance"},"phase":null,"voc":"favor","gloss":"Venus in the body — ease as a practice, not a reward.","mvp":"stretch once, standing where you are"},{"key":"deep-rest","label":"Deep rest / nap","category":"body","element":"water","planets":{"Neptune":1,"Moon":0.55,"Saturn":0.5},"hourRulers":["Moon","Saturn"],"aspects":"soft","signs":{"Cancer":"home water","Pisces":"open sea","Taurus":"slow earth"},"phase":"waning","voc":"favor","gloss":"Slack water is real rest — the void is for this.","mvp":"lie down for ten minutes without your phone"},{"key":"haircut","label":"Haircut / grooming","category":"body","element":"earth","planets":{"Venus":1},"hourRulers":["Venus"],"aspects":"soft","signs":{"Leo":"the mane itself","Libra":"the look","Taurus":"lasting shape"},"phase":"waxing","voc":"avoid","gloss":"Classical: cut waxing for growth and body; a Venus hour flatters.","mvp":null},{"key":"start-regimen","label":"Start a diet / regimen","category":"body","element":"earth","planets":{"Saturn":1,"Moon":0.55},"hourRulers":["Saturn"],"aspects":"soft","signs":{"Virgo":"the regimen","Capricorn":"the discipline"},"phase":"waning","voc":"neutral","gloss":"Begin removals on the waning moon — subtraction runs with the tide.","mvp":null},{"key":"intimacy","label":"Intimacy & sex","category":"body","element":"water","planets":{"Venus":1,"Mars":0.55},"hourRulers":["Venus","Mars"],"aspects":"soft","signs":{"Scorpio":"depth","Taurus":"the senses","Libra":"the pair","Leo":"play"},"phase":"waxing","voc":"neutral","gloss":"Venus and Mars in the same room — evening tides suit them.","mvp":null},{"key":"deep-study","label":"Deep study","category":"mind","element":"air","planets":{"Mercury":1,"Saturn":0.55},"hourRulers":["Mercury","Saturn"],"aspects":"soft","signs":{"Gemini":"quick air","Virgo":"orderly earth","Aquarius":"systems","Capricorn":"the long haul"},"phase":null,"voc":"neutral","gloss":"Mercury's matter at Saturn's pace, for learning that has to stick.","mvp":"read one page properly rather than five badly"},{"key":"first-draft","label":"Write a first draft","category":"mind","element":"air","planets":{"Mercury":1,"Moon":0.55},"hourRulers":["Mercury","Moon"],"aspects":"soft","signs":{"Gemini":"the messenger","Pisces":"the image-well","Sagittarius":"the thesis"},"phase":"waxing","voc":"neutral","gloss":"Drafting classically SUITS the retrograde — only the release doesn't.","mvp":"write three sentences and stop"},{"key":"edit-revise","label":"Edit & revise","category":"mind","element":"earth","planets":{"Mercury":1,"Saturn":0.55},"hourRulers":["Mercury","Saturn"],"aspects":"soft","signs":{"Virgo":"the craftsman's eye","Capricorn":"prune"},"phase":"waning","voc":"neutral","gloss":"The waning moon cuts; Virgo's water shows every pebble.","mvp":"fix one paragraph"},{"key":"learn-skill","label":"Learn a new skill","category":"mind","element":"air","planets":{"Mercury":1,"Jupiter":0.55},"hourRulers":["Mercury","Jupiter"],"aspects":"soft","signs":{"Gemini":"beginner's mind","Sagittarius":"the horizon","Aquarius":"the system"},"phase":"waxing","voc":"neutral","gloss":"Mercury gathers, Jupiter gives it somewhere to go.","mvp":"do the smallest drill once"},{"key":"strategize","label":"Plan & strategize","category":"mind","element":"earth","planets":{"Saturn":1,"Jupiter":0.55,"Mercury":0.55},"hourRulers":["Saturn","Jupiter"],"aspects":"soft","signs":{"Capricorn":"the mountain path","Sagittarius":"the far shore","Aquarius":"the pattern"},"phase":"new","voc":"neutral","gloss":"Saturn frames, Jupiter aims — a New-Moon matter by nature.","mvp":"write down the question you are actually trying to answer"},{"key":"investigate","label":"Research & investigate","category":"mind","element":"water","planets":{"Mercury":1,"Pluto":0.55},"hourRulers":["Mercury","Saturn"],"aspects":"soft","signs":{"Scorpio":"the descent","Virgo":"the fine comb","Capricorn":"the ledger"},"phase":"waning","voc":"neutral","gloss":"What's hidden yields to Scorpio water and a patient Mercury.","mvp":"note what you already know and what is missing"},{"key":"teach-present","label":"Teach / present","category":"mind","element":"fire","planets":{"Mercury":1,"Sun":0.55,"Jupiter":0.55},"hourRulers":["Sun","Mercury","Jupiter"],"aspects":"soft","signs":{"Leo":"the stage","Sagittarius":"the teacher","Gemini":"the words"},"phase":"waxing","voc":"avoid","gloss":"Sun for presence, Mercury for the words, Jupiter for the room.","mvp":null},{"key":"deep-work","label":"Deep work sprint","category":"craft","element":"earth","planets":{"Saturn":1,"Mercury":0.55},"hourRulers":["Saturn","Mercury"],"aspects":"soft","signs":{"Capricorn":"the long climb","Virgo":"precision","Aquarius":"the system","Scorpio":"sealed focus"},"phase":null,"voc":"neutral","gloss":"Close the door; Saturn holds it shut.","mvp":"twenty minutes on the hardest part, then stop"},{"key":"creative-practice","label":"Make art / creative practice","category":"craft","element":"water","planets":{"Venus":1,"Moon":0.55,"Mercury":0.5},"hourRulers":["Venus","Moon","Mercury"],"aspects":"soft","signs":{"Pisces":"the image-well","Taurus":"the hand at work","Libra":"the eye","Leo":"expression"},"phase":null,"voc":"favor","gloss":"Venus gives the form, the Moon the image, and Mercury the hand that carries it through.","mvp":null},{"key":"finish-polish","label":"Finish & ship the last 10%","category":"craft","element":"earth","planets":{"Saturn":1,"Venus":0.55},"hourRulers":["Saturn","Venus"],"aspects":"soft","signs":{"Virgo":"the polish","Taurus":"the finish","Capricorn":"done means done"},"phase":"waning","voc":"neutral","gloss":"Endings belong to the waning half — completion runs with the tide.","mvp":"close one loose end"},{"key":"organize","label":"Organize / declutter","category":"craft","element":"earth","planets":{"Mercury":1,"Saturn":0.55},"hourRulers":["Mercury","Saturn"],"aspects":"soft","signs":{"Virgo":"everything in place","Capricorn":"prune"},"phase":"waning","voc":"favor","gloss":"Clearing suits the void and the waning moon — removal, not launch.","mvp":"clear one surface"},{"key":"repair","label":"Repair & fix","category":"craft","element":"earth","planets":{"Mars":0.8,"Saturn":0.8,"Mercury":0.7},"hourRulers":["Mars","Saturn"],"aspects":"soft","signs":{"Virgo":"the diagnosis","Scorpio":"root cause","Capricorn":"built to last"},"phase":"waning","voc":"neutral","gloss":"Mending what already exists rather than making something new.","mvp":"diagnose it, even if you do not fix it today"},{"key":"admin-errands","label":"Admin & errands","category":"craft","element":"air","planets":{"Mercury":1},"hourRulers":["Mercury"],"aspects":"soft","signs":{"Gemini":"many small currents","Virgo":"the list"},"phase":null,"voc":"avoid","gloss":"Mercury's hour moves the paperwork; the void loses it.","mvp":"do the single one that is blocking something else"},{"key":"negotiate","label":"Negotiate / ask for more","category":"craft","element":"fire","planets":{"Sun":0.9,"Jupiter":0.9,"Venus":0.7},"hourRulers":["Sun","Jupiter","Venus"],"aspects":"soft","signs":{"Leo":"worth, visibly","Libra":"the deal's balance","Capricorn":"the position"},"phase":"waxing","voc":"avoid","gloss":"Moon applying to Jupiter is the classic signature for asking big.","mvp":null},{"key":"hard-conversation","label":"The hard conversation","category":"craft","element":"air","planets":{"Mercury":1,"Venus":0.55,"Saturn":0.5},"hourRulers":["Mercury","Venus"],"aspects":"soft","signs":{"Libra":"both sides held","Scorpio":"the honest depth","Gemini":"the words come"},"phase":null,"voc":"avoid","gloss":"Suits clearing old air; avoid the hours when the Moon and Mars clash.","mvp":null},{"key":"apply-job","label":"Apply / submit","category":"craft","element":"air","planets":{"Mercury":1,"Sun":0.55},"hourRulers":["Mercury","Sun"],"aspects":"soft","signs":{"Capricorn":"the role","Leo":"be seen","Virgo":"the flawless document"},"phase":"waxing","voc":"avoid","gloss":"The document is Mercury's; your visibility is the Sun's.","mvp":null},{"key":"first-date","label":"A date","category":"love","element":"air","planets":{"Venus":1,"Moon":0.55},"hourRulers":["Venus"],"aspects":"soft","signs":{"Libra":"partnered air","Leo":"warm stage-light","Taurus":"the senses","Pisces":"the glow"},"phase":"waxing","voc":"avoid","gloss":"Moon applying to Venus, evening tide — the oldest election there is.","mvp":null},{"key":"romantic-time","label":"Time with your partner","category":"love","element":"water","planets":{"Venus":1,"Moon":0.55},"hourRulers":["Venus","Moon"],"aspects":"soft","signs":{"Cancer":"familiar company","Taurus":"shared comfort","Libra":"time together"},"phase":null,"voc":"neutral","gloss":"Venus and the Moon describe time together in an existing relationship.","mvp":null},{"key":"deepen-bond","label":"Deepen a bond","category":"love","element":"water","planets":{"Venus":1,"Moon":0.55},"hourRulers":["Venus","Moon"],"aspects":"soft","signs":{"Cancer":"the shared shell","Scorpio":"depth","Taurus":"steady warmth"},"phase":null,"voc":"neutral","gloss":"The Moon carries the relationship's own weather.","mvp":"ask one real question"},{"key":"repair-bond","label":"Repair / reconcile","category":"love","element":"water","planets":{"Venus":1,"Moon":0.55,"Neptune":0.5},"hourRulers":["Venus","Moon"],"aspects":"soft","signs":{"Libra":"the balance restored","Cancer":"the soft approach","Pisces":"grace"},"phase":"waning","voc":"neutral","gloss":"A waning moon favors going back over old ground gently.","mvp":null},{"key":"dating-profile","label":"Start a dating profile","category":"love","element":"air","planets":{"Venus":1,"Mercury":0.55,"Sun":0.55},"hourRulers":["Venus","Mercury"],"aspects":"soft","signs":{"Libra":"the meeting-place","Leo":"warm and seen","Gemini":"the words that land","Taurus":"unforced appeal"},"phase":"waxing","voc":"avoid","gloss":"A profile is published, not spoken — Venus for the appeal, Mercury for the words, and not while Mercury is retrograde.","mvp":null},{"key":"ask-someone-out","label":"Ask someone out","category":"love","element":"fire","planets":{"Venus":1,"Mars":0.55,"Mercury":0.55},"hourRulers":["Venus","Mars"],"aspects":"soft","signs":{"Leo":"the nerve","Libra":"the graceful ask","Aries":"first move","Sagittarius":"the open shot"},"phase":"waxing","voc":"avoid","gloss":"Venus carries the asking; Mars supplies the nerve to send it.","mvp":null},{"key":"meet-someone-new","label":"Meet someone new","category":"love","element":"air","planets":{"Venus":1,"Jupiter":0.55,"Moon":0.5},"hourRulers":["Venus","Jupiter"],"aspects":"soft","signs":{"Libra":"the introduction","Gemini":"easy talk","Leo":"the room warm","Sagittarius":"the wider net"},"phase":"waxing","voc":"avoid","gloss":"Jupiter widens the field Venus works in — fifth-house weather with company.","mvp":null},{"key":"define-relationship","label":"Have the where-is-this-going talk","category":"love","element":"air","planets":{"Venus":1,"Mercury":0.55,"Saturn":0.55},"hourRulers":["Venus","Mercury"],"aspects":"soft","signs":{"Libra":"the honest scales","Capricorn":"what will hold","Taurus":"steady ground"},"phase":null,"voc":"avoid","gloss":"Saturn is welcome here — it is the conversation that asks a thing to hold shape.","mvp":null},{"key":"host","label":"Host a gathering","category":"social","element":"fire","planets":{"Jupiter":1,"Venus":0.55,"Sun":0.55},"hourRulers":["Jupiter","Venus","Sun"],"aspects":"soft","signs":{"Leo":"the generous table","Libra":"the room in harmony","Sagittarius":"the feast"},"phase":"waxing","voc":"neutral","gloss":"Jupiter hosts; Venus arranges the room; the Sun warms it.","mvp":null},{"key":"see-friends","label":"Time with friends","category":"social","element":"water","planets":{"Venus":1,"Jupiter":0.55,"Moon":0.55},"hourRulers":["Venus","Jupiter","Moon"],"aspects":"soft","signs":{"Libra":"easy company","Sagittarius":"the long talk","Leo":"the good night out"},"phase":"any","voc":"fine","gloss":"Venus among friends: company you enjoy for its own sake.","mvp":"text one friend and pick a day"},{"key":"network","label":"Meet new people / network","category":"social","element":"air","planets":{"Mercury":0.9,"Venus":0.8,"Jupiter":0.7},"hourRulers":["Mercury","Venus","Jupiter"],"aspects":"soft","signs":{"Gemini":"the exchange","Aquarius":"the network","Libra":"the introduction"},"phase":"waxing","voc":"avoid","gloss":"Eleventh-house weather: friends you haven't met.","mvp":"reply to the message you have been leaving"},{"key":"call-family","label":"Family time / call home","category":"social","element":"water","planets":{"Moon":1,"Venus":0.5},"hourRulers":["Moon","Venus"],"aspects":"soft","signs":{"Cancer":"the hearth","Taurus":"the meal","Pisces":"the old tie"},"phase":null,"voc":"neutral","gloss":"The Moon's own matter — home is wherever it's tended.","mvp":"send a message saying you will call"},{"key":"cook","label":"Cook & provision","category":"home","element":"water","planets":{"Moon":1,"Venus":0.55},"hourRulers":["Moon","Venus"],"aspects":"soft","signs":{"Cancer":"the kitchen's house","Taurus":"abundance","Virgo":"the prep"},"phase":null,"voc":"favor","gloss":"Nourishment is lunar work — a void afternoon cooks beautifully.","mvp":"make one component you can build on tomorrow"},{"key":"beautify","label":"Beautify the space","category":"home","element":"earth","planets":{"Venus":1},"hourRulers":["Venus"],"aspects":"soft","signs":{"Taurus":"Venus at home","Libra":"the eye","Leo":"the flourish"},"phase":"waxing","voc":"neutral","gloss":"Venus's hour makes the same room land differently.","mvp":"put one thing back where it belongs"},{"key":"garden","label":"Garden / plant","category":"home","element":"earth","planets":{"Moon":1,"Venus":0.55,"Saturn":0.5},"hourRulers":["Moon","Venus"],"aspects":"soft","signs":{"Taurus":"the fertile field","Cancer":"the watered bed","Capricorn":"the pruning"},"phase":"waxing","voc":"neutral","gloss":"Oldest election of all: sow waxing, weed and prune waning.","mvp":"water what is already planted"},{"key":"deep-clean","label":"Deep clean","category":"home","element":"earth","planets":{"Saturn":0.9,"Mars":0.7},"hourRulers":["Saturn","Mars"],"aspects":"effort","signs":{"Virgo":"the standard","Scorpio":"the purge","Aries":"the blitz"},"phase":"waning","voc":"favor","gloss":"Removal work — the waning moon and even the void carry it.","mvp":"one room, or one drawer"},{"key":"budget","label":"Budget & ledger","category":"money","element":"earth","planets":{"Saturn":1,"Mercury":0.55},"hourRulers":["Saturn","Mercury"],"aspects":"soft","signs":{"Capricorn":"the accounting","Virgo":"the reconciliation","Taurus":"what you have"},"phase":"waning","voc":"neutral","gloss":"Going over the numbers rather than committing new money.","mvp":"record what you spent, without deciding anything"},{"key":"big-purchase","label":"A considered purchase","category":"money","element":"earth","planets":{"Venus":1,"Jupiter":0.55},"hourRulers":["Venus","Jupiter"],"aspects":"soft","signs":{"Taurus":"value that lasts","Libra":"the right choice","Capricorn":"the durable"},"phase":"waxing","voc":"avoid","gloss":"Venus governs worth; the void famously mis-buys.","mvp":null},{"key":"settle-debts","label":"Settle / restructure debts","category":"money","element":"water","planets":{"Saturn":1,"Pluto":0.55},"hourRulers":["Saturn"],"aspects":"soft","signs":{"Scorpio":"shared ledgers","Capricorn":"the obligation kept"},"phase":"waning","voc":"neutral","gloss":"Eighth-house work: what's entangled gets patiently unwound.","mvp":null},{"key":"meditate","label":"Meditate / pray","category":"spirit","element":"water","planets":{"Neptune":1,"Moon":0.55},"hourRulers":["Moon","Saturn"],"aspects":"soft","signs":{"Pisces":"the open sea","Cancer":"the inner shore","Aquarius":"the witness"},"phase":null,"voc":"favor","gloss":"The void's slack water is the tradition's gift to this.","mvp":"three breaths, counted"},{"key":"journal","label":"Journal from feeling","category":"spirit","element":"water","planets":{"Moon":1,"Mercury":0.55},"hourRulers":["Moon","Mercury"],"aspects":"soft","signs":{"Cancer":"memory's house","Pisces":"the underside","Scorpio":"the true entry"},"phase":null,"voc":"favor","gloss":"Moon writes, Mercury holds the pen.","mvp":"one line about today"},{"key":"divination","label":"Reflection / divination","category":"spirit","element":"water","planets":{"Neptune":0.9,"Mercury":0.8,"Moon":0.7},"hourRulers":["Moon","Mercury","Saturn"],"aspects":"soft","signs":{"Scorpio":"the veil thin","Pisces":"the image-stream","Aquarius":"the pattern read"},"phase":"new","voc":"favor","gloss":"Dark-moon days read deepest; the balsamic hush is the classic window.","mvp":null},{"key":"set-intention","label":"Set an intention / begin a cycle","category":"spirit","element":"fire","planets":{"Sun":1,"Moon":1},"hourRulers":["Sun","Moon"],"aspects":"soft","signs":{"Aries":"the first spark","Cancer":"rooted in feeling","Capricorn":"vow-grade"},"phase":"new","voc":"avoid","gloss":"Seed at the New Moon; the whole app's cycle rhythm begins here.","mvp":null},{"key":"release","label":"Grieve & release","category":"spirit","element":"water","planets":{"Pluto":0.8,"Moon":0.8,"Neptune":0.6},"hourRulers":["Moon","Saturn"],"aspects":"soft","signs":{"Scorpio":"the descent","Pisces":"dissolution","Virgo":"the sorting-through"},"phase":"waning","voc":"favor","gloss":"Waning to balsamic — release work rides the emptying tide.","mvp":null},{"key":"retreat","label":"Solitude / retreat","category":"spirit","element":"water","planets":{"Saturn":0.9,"Neptune":0.9},"hourRulers":["Saturn","Moon"],"aspects":"soft","signs":{"Capricorn":"the hermitage","Pisces":"the dissolve","Virgo":"the quiet order"},"phase":"waning","voc":"favor","gloss":"Saturn's monastic gift — containment as kindness.","mvp":"take one hour off the grid instead of the day"},{"key":"publish","label":"Publish / release","category":"launch","element":"fire","planets":{"Mercury":0.9,"Jupiter":0.9,"Sun":0.8},"hourRulers":["Sun","Jupiter","Mercury"],"aspects":"soft","signs":{"Leo":"seen","Sagittarius":"carried far","Gemini":"the word out"},"phase":"waxing","voc":"avoid","gloss":"Timing matters most for the moment the work goes public.","mvp":null},{"key":"launch-venture","label":"Launch a venture / product","category":"launch","element":"fire","planets":{"Sun":1,"Jupiter":0.55,"Saturn":0.55},"hourRulers":["Sun","Jupiter"],"aspects":"soft","signs":{"Leo":"the identity lit","Capricorn":"built to hold","Aries":"first out"},"phase":"waxing","voc":"avoid","gloss":"Wants the part of the chart that governs public standing to be strong and unafflicted.","mvp":null},{"key":"sign-contract","label":"Sign a contract","category":"launch","element":"air","planets":{"Mercury":1,"Saturn":0.55},"hourRulers":["Mercury","Jupiter"],"aspects":"soft","signs":{"Libra":"the accord","Capricorn":"the binding","Taurus":"what endures"},"phase":"waxing","voc":"avoid","gloss":"Two firm rules here: not while Mercury is retrograde, and never while the Moon is void.","mvp":null},{"key":"move-home","label":"Move / sign for a home","category":"launch","element":"water","planets":{"Moon":1,"Saturn":0.55,"Venus":0.5},"hourRulers":["Moon","Venus"],"aspects":"soft","signs":{"Cancer":"the Moon's own house","Taurus":"settled ground","Capricorn":"the foundation"},"phase":"waxing","voc":"avoid","gloss":"Fourth-house election — the Moon strong and building.","mvp":null},{"key":"begin-partnership","label":"Begin a partnership","category":"launch","element":"air","planets":{"Venus":1,"Moon":0.55,"Saturn":0.55},"hourRulers":["Venus","Jupiter"],"aspects":"soft","signs":{"Libra":"the scales' own matter","Taurus":"lasting Venus","Cancer":"the shared shell"},"phase":"waxing","voc":"avoid","gloss":"The tradition's most scrutinized election — Venus clean, Moon applying soft.","mvp":null}],"pis":{"Sun":{"Aries":{"does":"starts at full brightness — first, early, loud","misses":"wants the beginning more than the finish"},"Taurus":{"does":"steady output; the work shows up the same way daily","misses":"digs in long after the plan changed"},"Gemini":{"does":"shines by explaining — connects things, gets quoted","misses":"visible in six places, finished in none"},"Cancer":{"does":"warmth turned inward — home, and the few who count","misses":"praise from strangers stops registering"},"Leo":{"does":"whatever you make, you can stand behind in public","misses":"the audience quietly becomes the point"},"Virgo":{"does":"pride in the craft itself, seen or not","misses":"nothing ships, because nothing is finished"},"Libra":{"does":"shines through others — the partner, the collaboration","misses":"your own aim goes missing while you weigh theirs"},"Scorpio":{"does":"burns narrow and deep; one thing, all the way down","misses":"kept so private that nobody can help"},"Sagittarius":{"does":"purpose looks like distance — the further reach","misses":"the pitch outruns what is actually built"},"Capricorn":{"does":"recognition earned in public and on the record","misses":"waits for permission nobody formally gives"},"Aquarius":{"does":"stands out by standing apart","misses":"contrary on reflex, even when the room is right"},"Pisces":{"does":"purpose felt before it can be argued","misses":"dissolves into whoever else is present"}},"Moon":{"Aries":{"does":"needs met fast — act on the feeling, examine it after","misses":"the mood arrives already dressed as a decision"},"Taurus":{"does":"settled by food, warmth, and the same chair","misses":"comfort hardens into refusal to move"},"Gemini":{"does":"feelings get processed by saying them out loud","misses":"talked about so thoroughly they never land"},"Cancer":{"does":"you know what you need without having to ask","misses":"the past gets re-felt as though it were now"},"Leo":{"does":"needs to be delighted in, not merely tolerated","misses":"sulks when the room fails to notice"},"Virgo":{"does":"care shows up as usefulness — you fix what is wrong","misses":"worry doing an impression of planning"},"Libra":{"does":"steadied by good company and a pleasant room","misses":"own needs postponed until they surface as grievance"},"Scorpio":{"does":"feels it at full volume and shows none of it","misses":"holds the grudge long past its cause"},"Sagittarius":{"does":"cheered by motion — a trip, a plan, any horizon","misses":"restless the moment things turn ordinary"},"Capricorn":{"does":"comfort comes from being on top of it","misses":"feelings deferred until there is time, and there never is"},"Aquarius":{"does":"needs room — company you choose, at a distance you set","misses":"detached from your own state until it gets loud"},"Pisces":{"does":"reads the room before anyone has spoken","misses":"someone else's mood, wearing your name"}},"Mercury":{"Aries":{"does":"fast and blunt; decides mid-sentence","misses":"says it before it is true"},"Taurus":{"does":"slow, thorough, and it stays learned","misses":"will not reopen a settled opinion"},"Gemini":{"does":"quick, curious, good in any conversation","misses":"interested in everything, committed to nothing"},"Cancer":{"does":"thinks in images and memory; explains by story","misses":"the mood decides what counts as true"},"Leo":{"does":"speaks with conviction — people remember the line","misses":"style outruns the argument underneath"},"Virgo":{"does":"precise; sorts the real from the noise","misses":"corrects what did not need correcting"},"Libra":{"does":"states both sides fairly and means it","misses":"never lands on one"},"Scorpio":{"does":"research mind — finds what was meant to stay buried","misses":"reads motive into ordinary things"},"Sagittarius":{"does":"the shape first, before the parts","misses":"confident about details it never checked"},"Capricorn":{"does":"plans that survive contact with the week","misses":"dismisses what cannot be proven yet"},"Aquarius":{"does":"sees the pattern above the individual case","misses":"loyal to the theory over the evidence"},"Pisces":{"does":"the answer arrives sideways, and it is often right","misses":"cannot reconstruct how it got there"}},"Venus":{"Aries":{"does":"direct about wanting; makes the first move","misses":"wants it most in the moment before having it"},"Taurus":{"does":"real pleasure, real comfort, no apology for either","misses":"spends on comfort past what it is worth"},"Gemini":{"does":"charmed by wit; likes people who are interesting","misses":"interest wanders as soon as someone is known"},"Cancer":{"does":"loves by feeding people and remembering things","misses":"care with a small hook in it"},"Leo":{"does":"generous and warm; makes people feel chosen","misses":"needs the gesture returned where others can see"},"Virgo":{"does":"love shown by doing the useful thing","misses":"affection that arrives shaped like a critique"},"Libra":{"does":"fairness, grace, and the room made pleasant","misses":"peace kept at the cost of the true thing"},"Scorpio":{"does":"all or nothing — intensity is the point","misses":"closeness tested rather than trusted"},"Sagittarius":{"does":"warm and easy; likes the adventure of a person","misses":"leaves just as it turns ordinary"},"Capricorn":{"does":"commitment as the proof; shows up for years","misses":"warmth withheld until it has been earned"},"Aquarius":{"does":"loves people as they actually are, oddities included","misses":"distance mistaken for freedom"},"Pisces":{"does":"forgives more than most people can","misses":"loves the version of them you imagined"}},"Mars":{"Aries":{"does":"acts first, and the nerve holds","misses":"fights the nearest thing rather than the right one"},"Taurus":{"does":"slow to start, then impossible to stop","misses":"digs in at the moment moving would win"},"Gemini":{"does":"argues well and quickly","misses":"energy split across too many fronts"},"Cancer":{"does":"defends people rather than attacking them","misses":"anger goes sideways instead of straight"},"Leo":{"does":"bold in the open; performs under pressure","misses":"will not back down while anyone is watching"},"Virgo":{"does":"effort aimed precisely — the exact fix","misses":"picks the fight over the small wrong thing"},"Libra":{"does":"pushes through persuasion instead of force","misses":"conflict avoided until it becomes a rupture"},"Scorpio":{"does":"sustained, strategic, does not let go","misses":"waits to strike rather than saying it now"},"Sagittarius":{"does":"energy with a direction; goes far and fast","misses":"overcommits, then resents the load"},"Capricorn":{"does":"disciplined force, applied for as long as it takes","misses":"drives the body past what it can pay back"},"Aquarius":{"does":"fights for the principle rather than the person","misses":"cold exactly where heat was needed"},"Pisces":{"does":"acts on feeling, and best on someone else's behalf","misses":"effort leaks away with no clear target"}},"Jupiter":{"Aries":{"does":"grows by going first; luck follows the nerve","misses":"bets large on the untested"},"Taurus":{"does":"growth you can bank — slow, material, real","misses":"comfort inflates into too much of it"},"Gemini":{"does":"connects fields nobody had joined","misses":"knows a little about far too much"},"Cancer":{"does":"generous and protective; makes people safe","misses":"takes on more people than you can hold"},"Leo":{"does":"big-hearted in the open; brings others up with you","misses":"generosity that needs to be witnessed"},"Virgo":{"does":"growth through craft, better by increments","misses":"shrinks the ambition to fit the checklist"},"Libra":{"does":"expands through people — the introduction, the alliance","misses":"agrees to more than is possible"},"Scorpio":{"does":"goes where others will not, and grows there","misses":"mistakes intensity for depth"},"Sagittarius":{"does":"the wider view, and the nerve to act on it","misses":"promises the horizon and skips the ground"},"Capricorn":{"does":"growth that has to be built, on the record","misses":"talks yourself out of the larger version"},"Aquarius":{"does":"expands by including who was left out","misses":"loyal to the idea over the person in front of you"},"Pisces":{"does":"generous without accounting; meaning without argument","misses":"says yes well past your own capacity"}},"Saturn":{"Aries":{"does":"discipline in hard bursts","misses":"impatient with the slow part, which is the part"},"Taurus":{"does":"builds what lasts; will do the same thing for years","misses":"will not rebuild what is already standing wrong"},"Gemini":{"does":"checks the claim before repeating it","misses":"doubt where a decision was what was needed"},"Cancer":{"does":"duty to your people, kept quietly","misses":"care given as obligation rather than warmth"},"Leo":{"does":"takes responsibility in public and carries it","misses":"authority held too tightly to share"},"Virgo":{"does":"standards that hold; the work actually finishes","misses":"good enough never is"},"Libra":{"does":"fairness made durable — the agreement that holds","misses":"weighed so long that nothing gets decided"},"Scorpio":{"does":"endures what would break most people","misses":"control mistaken for safety"},"Sagittarius":{"does":"beliefs tested before they are kept","misses":"the frame hardens into dogma"},"Capricorn":{"does":"builds the structure, then maintains it","misses":"the work becomes the whole life"},"Aquarius":{"does":"the rule that serves everyone, not just you","misses":"enforced without the exception it needed"},"Pisces":{"does":"gives form to what was only felt","misses":"boundaries that dissolve the moment they are tested"}}}};
var MODES = {"train-hard":"execution","endurance":"execution","gentle-movement":"recovery","deep-rest":"recovery","haircut":"inception","start-regimen":"inception","intimacy":"execution","deep-study":"execution","first-draft":"execution","edit-revise":"revision","learn-skill":"execution","strategize":"execution","investigate":"revision","teach-present":"execution","deep-work":"execution","creative-practice":"execution","finish-polish":"revision","organize":"maintenance","repair":"revision","admin-errands":"maintenance","negotiate":"execution","hard-conversation":"execution","apply-job":"inception","first-date":"inception","romantic-time":"execution","deepen-bond":"execution","repair-bond":"revision","dating-profile":"inception","ask-someone-out":"inception","meet-someone-new":"execution","define-relationship":"execution","host":"execution","network":"execution","call-family":"execution","cook":"execution","beautify":"execution","garden":"execution","deep-clean":"maintenance","budget":"maintenance","big-purchase":"inception","settle-debts":"maintenance","meditate":"recovery","journal":"recovery","divination":"execution","set-intention":"inception","release":"recovery","retreat":"recovery","publish":"inception","launch-venture":"inception","sign-contract":"inception","move-home":"inception","begin-partnership":"inception","see-friends":"execution"};
var DOC = {"voids":{"Aries":{"feel":"The appetite to start is sharp, and nothing started will take hold.","instead":"Spend it physically: train, walk fast, clear something out of the way.","benign":false},"Taurus":{"feel":"Nothing is moving, and in Taurus that is rest rather than drift.","instead":"Eat properly, sit somewhere comfortable, do the slow familiar thing.","provenance":"Lilly holds the void Moon less malevolent here, where she is exalted.","benign":true},"Gemini":{"feel":"Conversations circle without landing, however many of them you have.","instead":"Answer the easy messages, take notes, clear the inbox; save the conversation that has to reach a decision.","benign":false},"Cancer":{"feel":"Empty, but she is in her own house, so the quiet is comfortable.","instead":"Cook, tend, be with the people you don't have to perform for.","provenance":"Lilly holds the void Moon less malevolent here, her own sign.","benign":true},"Leo":{"feel":"The wish to be seen meets a room that isn't watching, and gestures go unanswered.","instead":"Make the thing; the announcement will carry further on another day.","benign":false},"Virgo":{"feel":"Virgo's precision is running high, and it settles most naturally on work that already exists.","instead":"A strong stretch for editing, admin, and the careful second pass — the kind of work that gets better the more attention it gets.","benign":false},"Libra":{"feel":"Nothing settles the scale, and agreements made now tend not to hold.","instead":"Be sociable and don't sign; repair something rather than negotiate something.","benign":false},"Scorpio":{"feel":"Feeling turns inward and finds nothing to resolve itself against.","instead":"Research rather than confrontation; whatever surfaces, look at it and leave acting on it for later.","provenance":"The Moon is in fall in Scorpio, her least resourced placement in the tradition.","benign":false},"Sagittarius":{"feel":"The aimlessness here is the pleasant kind.","instead":"Wander: read something wide, go somewhere, plan loosely without booking it.","provenance":"Lilly holds the void Moon less malevolent here, in Jupiter's sign.","benign":true},"Capricorn":{"feel":"Effort finds no purchase, so work costs more than it returns.","instead":"Do the maintenance already on the list; it needs no traction to be worth doing.","provenance":"The Moon is in detriment in Capricorn, and void on top of it.","benign":false},"Aquarius":{"feel":"Detachment goes further out than usual, and ideas find nobody to bring them to.","instead":"Solitary, abstract work: think, sketch, read, and rejoin people when she does.","benign":false},"Pisces":{"feel":"Dissolving is what this sign does anyway, so the emptiness suits it better than any other.","instead":"Rest, music, making things that need no outcome; sleep counts.","provenance":"Lilly holds the void Moon less malevolent here, Jupiter's other sign.","benign":true}},"scope":"Good for finishing, refining, and work already underway; thin for beginnings meant to last.","exempt":["Taurus","Cancer","Sagittarius","Pisces"],"roads":{"Sun":{"gift":"warmth, and the nerve to be seen","shadow":"needing to be the centre of it","work":"put the wanting-to-be-seen into making one thing worth seeing"},"Moon":{"gift":"care, and reading the room","shadow":"the mood running the day sideways","work":"feel it on purpose for ten minutes, so it doesn't leak into everything"},"Mercury":{"gift":"quickness, and real curiosity","shadow":"the thought that keeps circling","work":"write the loop down — it stops circling once it's on paper"},"Venus":{"gift":"ease, and warmth toward people","shadow":"smoothing it over instead of saying the hard thing","work":"have the pleasant thing, then say the true thing — in that order"},"Mars":{"gift":"nerve, and the will to finish","shadow":"the short fuse, the rush","work":"spend the edge on something physical with an end, before it finds a person"},"Jupiter":{"gift":"generosity, and the wider view","shadow":"saying yes too big, skipping the detail","work":"say yes to the size, then check the one detail you'd rather skip"},"Saturn":{"gift":"patience, and the long haul","shadow":"the gloom, the stiffening, the fear","work":"do the smallest real piece — it lifts by moving, not by solving"},"Uranus":{"gift":"fresh air, honest change","shadow":"restlessness, the break for its own sake","work":"change one real thing on purpose, so the restlessness has somewhere to land"},"Neptune":{"gift":"imagination, and a softer heart","shadow":"fog, drift, the story you tell yourself","work":"make something, or rest — both use the fog; deciding in it doesn't"},"Pluto":{"gift":"depth, and the nerve to begin again","shadow":"the grip, the fixation","work":"name what you're actually trying to control, then loosen one hand"}},"moonRules":{"moon_void_of_course":{"display":"Void-of-course Moon","supportiveFor":["rest","cleanup","review","maintenance","finishing","routine admin","spiritual practice","letting something dissolve"],"cautionFor":["major launch","important beginning","high-stakes commitment","irreversible decision","first message where momentum matters","contract signing","ask/request/pitch","travel departure"],"userFacing":"This is not the cleanest window for beginning something that needs momentum. It may be better for tending what is already in motion, resting, reviewing, or clearing loose ends."},"moon_applying_venus":{"display":"Moon applying to Venus","supportiveFor":["relationship","design","client care","social outreach","date","art","soft marketing","repair","request requiring warmth"],"userFacing":"This window has more relational and aesthetic support. Good for softening, connecting, beautifying, or making an invitation."},"moon_applying_jupiter":{"display":"Moon applying to Jupiter","supportiveFor":["teaching","publishing","launching","applications","client sessions","outreach","big-picture planning","spiritual study","asking for support"],"userFacing":"This window has a more expansive quality. Good for teaching, publishing, outreach, or taking a generous next step, as long as you do not overextend."},"moon_applying_mars":{"display":"Moon applying to Mars","supportiveFor":["exercise","decisive action","boundary","physical work","hard edits","errands","cutting through avoidance"],"cautionFor":["delicate relationship","soft invitation","reactive message","high-stakes diplomacy","asks requiring receptivity"],"userFacing":"This window has more heat and urgency. Use it for movement, action, or cutting through avoidance; be careful with reactive communication."},"moon_applying_saturn":{"display":"Moon applying to Saturn","supportiveFor":["admin","accounting","study","commitment","boundary","maintenance","finishing","structure"],"cautionFor":["easeful romance","play","high-inspiration creativity","tender asks without support","requests needing generosity"],"userFacing":"This window may feel heavier or more constrained. It can support discipline, structure, and finishing, but may not be the easiest time for softness or ease."}},"hourPrompts":{"moon":"What needs care, nourishment, or a gentler rhythm?","mercury":"What needs to be named, written, sorted, or communicated?","venus":"What would become easier if you softened, beautified, or connected?","mars":"What needs courage, movement, or a clean cut?","jupiter":"What wants to grow, be shared, or be understood in a larger frame?","saturn":"What needs structure, patience, or maintenance?","sun":"What needs to be seen, clarified, or led?"},"policies":{"userCapacityOverridesAstrology":true,"practicalConstraintsOverrideIdealTiming":true,"emptyTimeIsNotAutomaticallyAvailable":true,"neverFillEveryOpenSlot":true,"alwaysIncludeGentlerVersion":true,"suggestionCount":{"min":2,"max":4},"doNotElectEverything":true,"formalElectionOnlyForLevels":[3,4],"avoidLanguage":["bad time","do not do this","this will fail","the astrology says no","you are behind","maximize productivity","optimize your day","wasted the window"],"preferredLanguage":["this may be better for","this window supports","this is workable, but","not the cleanest window for","a lighter version may fit better","consider protecting this space","this may want less force","a supportive window is enough","best available, not perfect"]}};
// Sky model for the Compass widget prototype. Needs global `Astronomy` (astronomy-engine).
var Sky = (function () {
  var A = Astronomy;
  var CHALDEAN = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'];
  var WEEKDAY_RULER = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  var SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  var DAY = 86400000;

  // Search checks many minutes in one place. Reuse the zone formatter
  // without caching its offset, which can change within a single result.
  var offsetClock, offsetZone;
  function offsetMin(date, tz) {
    var p = {};
    if (!offsetClock || offsetZone !== tz) {
      offsetClock = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      offsetZone = tz;
    }
    offsetClock.formatToParts(date).forEach(function (x) { p[x.type] = +x.value; });
    var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return Math.round((asUTC - date.getTime()) / 60000);
  }
  function localYMD(date, tz) {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(date).forEach(function (x) { p[x.type] = +x.value; });
    return { y: p.year, m: p.month, d: p.day };
  }
  function localMidnight(y, m, d, tz) {
    var guess = Date.UTC(y, m - 1, d);
    var t = guess - offsetMin(new Date(guess), tz) * 60000;
    return new Date(guess - offsetMin(new Date(t), tz) * 60000);
  }
  // A civil hour can be on a later day (31 = tomorrow at 7 am).
  // Resolve the zone at the requested hour, including a skipped hour
  // in spring and the earlier occurrence of a repeated hour in fall.
  function localAt(date, tz, hour) {
    var base = localYMD(date, tz), minute = Math.round(hour * 60);
    var y = base.y, m = base.m, d = base.d + Math.floor(minute / 1440);
    var midnight = localMidnight(y, m, d, tz);
    if (minute % 1440 === 0) return midnight;
    var wall = Date.UTC(y, m - 1, base.d, 0, minute);
    var first = wall - offsetMin(midnight, tz) * 60000;
    var next = wall - offsetMin(new Date(first), tz) * 60000;
    return new Date(next + offsetMin(new Date(next), tz) * 60000 === wall ? next : first);
  }
  function weekday(y, m, d) { return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }

  function sunrise(obs, from) { var r = A.SearchRiseSet('Sun', obs, +1, from, 2); return r && r.date; }
  function sunset(obs, from) { var r = A.SearchRiseSet('Sun', obs, -1, from, 2); return r && r.date; }

  // Planetary hours for the astrological day that starts at sunrise on local date (y,m,d).
  function hoursFor(obs, tz, y, m, d) {
    var mid = localMidnight(y, m, d, tz);
    var rise = sunrise(obs, mid);
    if (!rise) return [];
    var set = sunset(obs, rise);
    var next = sunrise(obs, set);
    if (!set || !next) return [];
    var ruler = WEEKDAY_RULER[weekday(y, m, d)];
    var idx = CHALDEAN.indexOf(ruler);
    var out = [];
    for (var i = 0; i < 24; i++) {
      var day = i < 12;
      var a = day ? rise : set, b = day ? set : next;
      var len = (b - a) / 12, k = day ? i : i - 12;
      out.push({ type: 'hour', planet: CHALDEAN[(idx + i) % 7], start: new Date(+a + k * len), end: new Date(+a + (k + 1) * len), dayRuler: ruler, night: !day, n: i + 1, rise: rise, set: set, next: next, len: len });
    }
    return out;
  }

  // Rise, culmination, set and lower culmination for a body between two dates.
  function angles(body, obs, from, to) {
    var out = [];
    function collect(kind, finder) {
      var t = from;
      for (var guard = 0; guard < 6; guard++) {
        var hit = finder(t);
        if (!hit || hit > to) break;
        out.push({ type: 'angle', planet: body, kind: kind, start: hit, end: hit });
        t = new Date(+hit + 3600000);
      }
    }
    collect('rise', function (t) { var r = A.SearchRiseSet(body, obs, +1, t, 3); return r && r.date; });
    collect('set', function (t) { var r = A.SearchRiseSet(body, obs, -1, t, 3); return r && r.date; });
    collect('mc', function (t) { var r = A.SearchHourAngle(body, obs, 0, t); return r && r.time.date; });
    collect('ic', function (t) { var r = A.SearchHourAngle(body, obs, 12, t); return r && r.time.date; });
    return out;
  }

  function moon(date) {
    // Match the apparent longitudes and one-second clock used by
    // Compass moonPhase. The phase name covers an eighth of a cycle.
    var instant = new Date(Math.round(+date / 1000) * 1000);
    var lon = A.Ecliptic(A.GeoVector('Moon', instant, true)).elon;
    var phase = norm(lon - eclon('Sun', instant));
    var names = ['New Moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full Moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    var name = names[Math.floor(((phase + 22.5) % 360) / 45)];
    var illum = A.Illumination('Moon', date).phase_fraction;
    return { phase: phase, name: name, sign: SIGNS[Math.floor(lon / 30)], illum: illum, lon: lon };
  }

  // Everything from `now` to the end of tomorrow (local), for the given observer.
  function scan(lat, lon, tz, now) {
    var obs = new A.Observer(lat, lon, 0);
    var t = localYMD(now, tz);
    var today = localMidnight(t.y, t.m, t.d, tz);
    var dayAfter = localYMD(new Date(+today + 2 * DAY + 3 * 3600000), tz);
    var end = localMidnight(dayAfter.y, dayAfter.m, dayAfter.d, tz);
    var hours = [];
    [-1, 0, 1].forEach(function (off) {
      var p = localYMD(new Date(+today + off * DAY + 12 * 3600000), tz);
      hours = hours.concat(hoursFor(obs, tz, p.y, p.m, p.d));
    });
    var current = hours.filter(function (h) { return h.start <= now && h.end > now; })[0];
    var dayHours = current ? hours.filter(function (h) { return +h.rise === +current.rise; }) : [];
    hours = hours.filter(function (h) { return h.end > now && h.start < end; });
    var from = new Date(+now - 45 * 60000);
    var bodies = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    var ang = [];
    bodies.forEach(function (b) { ang = ang.concat(angles(b, obs, from, end)); });
    var tomorrow = localYMD(new Date(+today + DAY + 12 * 3600000), tz);
    return { now: now, end: end, hours: hours, dayHours: dayHours, angles: ang, current: current, moon: moon(now), dayRuler: current ? current.dayRuler : null, tomorrow: tomorrow };
  }

  // Zodiacal angles: the ecliptic degree on the Ascendant and Midheaven (tropical, true equinox of date).
  function chartAngles(date, lat, lon) {
    var r = Math.PI / 180, t = A.MakeTime(date);
    var ramc = ((A.SiderealTime(t) * 15 + lon) % 360 + 360) % 360;
    var eps = A.e_tilt(t).tobl * r;
    var mc = (Math.atan2(Math.sin(ramc * r), Math.cos(ramc * r) * Math.cos(eps)) / r + 360) % 360;
    var asc = (Math.atan2(Math.cos(ramc * r), -(Math.sin(ramc * r) * Math.cos(eps) + Math.tan(lat * r) * Math.sin(eps))) / r + 360) % 360;
    return { asc: asc, mc: mc, dsc: (asc + 180) % 360, ic: (mc + 180) % 360 };
  }
  function eclon(body, date) { return body === 'Moon' ? A.EclipticGeoMoon(date).lon : A.Ecliptic(A.GeoVector(body, date, true)).elon; }
  // When does the body's degree sit exactly on the chart angle? Searched minute by minute near the sky crossing.
  function zodiacal(body, kind, near, lat, lon) {
    var key = { rise: 'asc', set: 'dsc', mc: 'mc', ic: 'ic' }[kind], prev = null;
    function dAt(t) { return ((chartAngles(t, lat, lon)[key] - eclon(body, t)) + 540) % 360 - 180; }
    for (var m = -90; m <= 90; m += 5) {
      var t = new Date(+near + m * 60000);
      var diff = dAt(t);
      if (prev !== null && prev < 0 && diff >= 0 && Math.abs(diff) < 10) {
        var lo = +t - 300000, hi = +t;
        for (var k = 0; k < 9; k++) { var mid = (lo + hi) / 2; if (dAt(new Date(mid)) >= 0) hi = mid; else lo = mid; }
        return new Date(Math.ceil(hi / 60000) * 60000);
      }
      prev = diff;
    }
    return null;
  }
  function dms(lon) { var s = Math.floor(lon / 30), d = lon - s * 30, deg = Math.floor(d), min = Math.floor((d - deg) * 60); return deg + '\u00B0' + (min < 10 ? '0' : '') + min + '\u2032 ' + SIGNS[s]; }


  // ---- Testimony layer: positions, aspects, void Moon --------------------------------
  var BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  var CLASSICAL = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  var ASPECTS = [
    { name: 'conjunction', a: 0, sym: '☌' }, { name: 'sextile', a: 60, sym: '⚹', hard: false },
    { name: 'square', a: 90, sym: '□', hard: true }, { name: 'trine', a: 120, sym: '△', hard: false },
    { name: 'opposition', a: 180, sym: '☍', hard: true }];
  var MALEFIC = { Mars: 1, Saturn: 1, Uranus: 1, Pluto: 1 };
  function positions(date) { var o = {}; BODIES.forEach(function (b) { o[b] = eclon(b, date); }); return o; }
  function signOf(lon) { return SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)]; }
  function sep(a, b) { return Math.abs((((a - b) % 360) + 540) % 360 - 180); }
  function aspectOf(l1, l2, orb, p1, p2) {
    var s = sep(l1, l2);
    for (var i = 0; i < ASPECTS.length; i++) {
      var x = ASPECTS[i], o = Math.abs(s - x.a);
      if (o <= orb) return { name: x.name, sym: x.sym, angle: x.a, orb: o, hard: x.hard === undefined ? !!(MALEFIC[p1] || MALEFIC[p2]) : x.hard };
    }
    return null;
  }
  // The Moon's aspects within 8 degrees, with whether each is applying and roughly when it perfects.
  function moonAspects(date) {
    var p = positions(date), q = positions(new Date(+date + 3600000)), out = [];
    BODIES.forEach(function (b) {
      if (b === 'Moon') return;
      var x = aspectOf(p.Moon, p[b], 8, 'Moon', b); if (!x) return;
      var o2 = Math.abs(sep(q.Moon, q[b]) - x.angle);
      x.planet = b; x.applying = o2 < x.orb;
      x.hoursToExact = x.applying ? x.orb / (x.orb - o2) : null;
      out.push(x);
    });
    return out.sort(function (a, b) { return a.orb - b.orb; });
  }
  // Planet-to-planet aspects within 2 degrees (the Moon excluded): the standing sky of the day.
  function skyAspects(date) {
    var p = positions(date), q = positions(new Date(+date + 6 * 3600000)), out = [];
    for (var i = 0; i < BODIES.length; i++) for (var j = i + 1; j < BODIES.length; j++) {
      var a = BODIES[i], b = BODIES[j]; if (a === 'Moon' || b === 'Moon') continue;
      var x = aspectOf(p[a], p[b], 2, a, b); if (!x) continue;
      x.p1 = a; x.p2 = b; x.applying = Math.abs(sep(q[a], q[b]) - x.angle) < x.orb; out.push(x);
    }
    return out.sort(function (a, b) { return a.orb - b.orb; });
  }
  // Void of course, traditional: no Ptolemaic aspect to the six other classical planets before the Moon leaves its sign.
  // Planets are held still while the Moon moves, which is close enough for a prototype.
  function voidMoon(date) {
    var p = positions(date), m = p.Moon, end = (Math.floor(m / 30) + 1) * 30;
    var nextLast = null;
    CLASSICAL.forEach(function (b) {
      if (b === 'Moon') return;
      [0, 60, 90, 120, 180, 240, 270, 300].forEach(function (a) {
        var t = ((p[b] + a) % 360 + 360) % 360; if (t < m) t += 360;
        if (t > m && t < end + (end < m ? 360 : 0)) nextLast = nextLast === null ? t : Math.min(nextLast, t);
      });
    });
    var speed = sep(positions(new Date(+date + 3600000)).Moon, m);
    return { isVoid: nextLast === null, entersIn: (end - m) / speed, nextSign: SIGNS[(Math.floor(m / 30) + 1) % 12] };
  }

  // Lunar timeline, matching Compass's production rule (astro.ts voidOfCourse, dayarc.ts):
  // every Moon perfection to the planets, every ingress, and void windows running from the
  // Moon's last perfection to a classical planet (Sun to Saturn) until she leaves the sign.
  var VOC_PLANETS = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  var ANG_NAME = { 0: 'conjunction', 60: 'sextile', 300: 'sextile', 90: 'square', 270: 'square', 120: 'trine', 240: 'trine', 180: 'opposition' };
  var ANGLES8 = [0, 60, 90, 120, 180, 240, 270, 300];
  var OTHERS = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  function norm(x) { return ((x % 360) + 360) % 360; }
  function lunarTimeline(from, to, stepMin) {
    var STEP = (stepMin || 20) * 60000, perf = [], ingress = [];
    var t = +from, m0 = eclon('Moon', new Date(t)), prev = {};
    OTHERS.forEach(function (b) { prev[b] = norm(m0 - eclon(b, new Date(t))); });
    var prevSign = Math.floor(norm(m0) / 30);
    for (t = +from + STEP; t <= +to; t += STEP) {
      var d = new Date(t), m = eclon('Moon', d), sg = Math.floor(norm(m) / 30);
      if (sg !== prevSign) {
        var lo = t - STEP, hi = t;
        for (var k = 0; k < 12; k++) { var mid = (lo + hi) / 2; if (Math.floor(norm(eclon('Moon', new Date(mid))) / 30) !== prevSign) hi = mid; else lo = mid; }
        ingress.push({ t: new Date(hi), sign: SIGNS[sg], from: SIGNS[prevSign] }); prevSign = sg;
      }
      OTHERS.forEach(function (b) {
        var dd = norm(m - eclon(b, d)), p = prev[b];
        ANGLES8.forEach(function (A) {
          var crossed = dd >= p ? (p < A && A <= dd) : (A > p || A <= dd);
          if (crossed) {
            var span = dd >= p ? dd - p : dd + 360 - p, part = (norm(A - p)) / (span || 1);
            perf.push({ t: new Date(t - STEP + part * STEP), planet: b, aspect: ANG_NAME[A], angle: A % 180 === 0 ? A : (A > 180 ? 360 - A : A) });
          }
        });
        prev[b] = dd;
      });
    }
    perf.sort(function (a, b) { return a.t - b.t; });
    // Void windows: within each sign stretch, from the last classical perfection to the ingress.
    var voids = [], marks = [{ t: new Date(+from) }].concat(ingress);
    for (var i = 1; i < marks.length; i++) {
      var a = marks[i - 1].t, b = marks[i].t;
      var last = perf.filter(function (x) { return VOC_PLANETS.indexOf(x.planet) >= 0 && x.t >= a && x.t < b; }).pop();
      if (last) voids.push({ start: last.t, end: b, sign: marks[i].from, next: marks[i].sign, lastAspect: last });
    }
    return { perfections: perf, ingresses: ingress, voids: voids };
  }
  function mercuryRx(date) { return norm(eclon('Mercury', new Date(+date + 864e5)) - eclon('Mercury', date) + 180) - 180 < 0; }

  return { moon: moon, chartAngles: chartAngles, lunarTimeline: lunarTimeline, mercuryRx: mercuryRx, positions: positions, signOf: signOf, moonAspects: moonAspects, skyAspects: skyAspects, voidMoon: voidMoon, CLASSICAL: CLASSICAL, scan: scan, zodiacal: zodiacal, eclon: eclon, dms: dms, CHALDEAN: CHALDEAN, offsetMin: offsetMin, localYMD: localYMD, localAt: localAt, SIGNS: SIGNS };
})();

// Rulebook data for the Compass daily prototype. Mirrors the Daily Orientation Rulebook doc (draft, Oct 31 2026).
var RB = {
  clusters: {
    drive: { label: 'Drive', gloss: 'effort, structure, beginnings', modes: ['Put your energy behind one clear effort.', 'Pick the hardest useful thing and give it your best hour.'] },
    care: { label: 'Care', gloss: 'body, home, rest', modes: ['Make looking after yourself the real work today.', 'Let your body and your home set the pace.'] },
    exchange: { label: 'Exchange', gloss: 'people, voice, making', modes: ['Let other people into what you’re doing.', 'Share what you’re making while it’s still in progress.'] },
    depth: { label: 'Depth', gloss: 'inquiry, return, letting go', modes: ['Go below the surface of one thing.', 'Give your attention to what’s unfinished or unexamined.'] }
  },
  motifs: {
    activate: { cluster: 'drive', label: 'Activate', modes: ['Start before you feel ready.', 'Get your body moving, even for five minutes.', 'Do the first physical step of whatever you’ve been putting off.', 'Let momentum carry you into the next thing.'] },
    sustain: { cluster: 'drive', label: 'Sustain', modes: ['Pace yourself for the long version.', 'Keep going at a speed you could hold all day.', 'Stay with one effort longer than feels necessary.', 'Choose steady over impressive today.'] },
    commit: { cluster: 'drive', label: 'Commit', modes: ['Choose one thing and stand by it.', 'Make the decision you’ve been circling.', 'Say yes to one thing out loud so it becomes real.', 'Begin, and let the beginning count.'] },
    order: { cluster: 'drive', label: 'Order', modes: ['Put one thing where it belongs.', 'Clear a surface and notice how your head follows.', 'Write the list before you start the day’s work.', 'Account for something you’ve been avoiding looking at.'] },
    nourish: { cluster: 'care', label: 'Nourish', modes: ['Feed yourself properly today.', 'Eat something warm, and sit down for it.', 'Let a meal be the main event for once.', 'Take in something that restores you, whether food, music or sunlight.'] },
    tend: { cluster: 'care', label: 'Tend', modes: ['Look after what’s already yours.', 'Care for the space you live in.', 'Check in on someone who would be glad to hear from you.', 'Treat your body like someone you love.'] },
    soften: { cluster: 'care', label: 'Soften', modes: ['Do less, and do it gently.', 'Let your shoulders drop and go a little slower.', 'Meet whatever comes up with a softer first response.', 'Leave room in the day for nothing in particular.'] },
    withdraw: { cluster: 'care', label: 'Withdraw', modes: ['Step back from the noise for a while.', 'Take an hour that belongs to no one else.', 'Rest before you’ve earned it.', 'Turn down one invitation without explaining.'] },
    connect: { cluster: 'exchange', label: 'Connect', modes: ['Reach out first.', 'Reply to the message you’ve been sitting on.', 'Spend time with someone without an agenda.', 'Ask someone a real question and listen to the whole answer.'] },
    express: { cluster: 'exchange', label: 'Express', modes: ['Say the thing out loud.', 'Let people see what you’ve been working on.', 'Speak up early in the conversation rather than at the end.', 'Put a feeling into words before it hardens.'] },
    play: { cluster: 'exchange', label: 'Play', modes: ['Take something less seriously.', 'Do one thing today purely because it’s fun.', 'Let a plan go sideways and enjoy where it goes.', 'Laugh at the thing that’s been bothering you.'] },
    make: { cluster: 'exchange', label: 'Make', modes: ['Make something small with no plan for it.', 'Use your hands for something other than a screen.', 'Finish a small piece rather than start a big one.', 'Arrange, cook, draw or build something just to see it exist.'] },
    explore: { cluster: 'depth', label: 'Explore', modes: ['Follow your curiosity somewhere unfamiliar.', 'Take a different route than usual.', 'Read about something you know nothing about.', 'Say yes to the slightly strange option.'] },
    investigate: { cluster: 'depth', label: 'Investigate', modes: ['Ask one more question than usual.', 'Look underneath the obvious explanation.', 'Read the thing properly instead of skimming it.', 'Write down what you actually know and what you’re guessing.'] },
    revise: { cluster: 'depth', label: 'Revise', modes: ['Return to something unfinished.', 'Fix the small thing that’s been bugging you.', 'Read your own work back with fresh eyes.', 'Go back to a conversation that didn’t land right.'] },
    release: { cluster: 'depth', label: 'Release', modes: ['Let one thing go.', 'Clear out what you’re keeping out of habit.', 'Forgive the version of today that didn’t happen.', 'Write it down and then close the notebook.'] }
  },
  planets: {
    Sun: { base: ['express', 'commit', 'activate'], verb: 'spotlights', adds: ['express', 'commit'], signReading: true },
    Moon: { base: ['nourish', 'tend', 'connect'], verb: 'brings feeling and the body', adds: ['nourish', 'tend'], signReading: true },
    Mercury: { base: ['investigate', 'explore', 'order'], verb: 'articulates', adds: ['investigate', 'express'], signReading: true },
    Venus: { base: ['make', 'connect', 'soften', 'play'], verb: 'sweetens', adds: ['soften', 'connect', 'make'], signReading: true },
    Mars: { base: ['activate', 'sustain', 'revise'], verb: 'quickens', adds: ['activate'], signReading: true },
    Jupiter: { base: ['explore', 'connect', 'play'], verb: 'widens', adds: ['explore', 'connect'], signReading: true },
    Saturn: { base: ['order', 'sustain', 'withdraw', 'commit'], verb: 'slows and concentrates', adds: ['sustain', 'order'], signReading: true },
    Uranus: { base: ['explore', 'release'], verb: 'jolts', adds: ['explore', 'release'], signReading: false, outer: true },
    Neptune: { base: ['soften', 'make', 'withdraw'], verb: 'blurs and dreams', adds: ['make', 'withdraw'], signReading: false, outer: true },
    Pluto: { base: ['investigate', 'release'], verb: 'deepens', adds: ['investigate', 'release'], signReading: false, outer: true }
  },
  element: { fire: ['activate', 'express'], earth: ['order', 'tend'], air: ['connect', 'explore'], water: ['nourish', 'soften'] },
  modality: { cardinal: 'commit', fixed: 'sustain', mutable: 'revise' },
  holdBack: ['soften', 'play'],
  guardPlanets: ['Mars', 'Saturn', 'Jupiter', 'Uranus', 'Mercury', 'Neptune', 'Pluto'],
  personal: ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'],
  guards: {
    Mars: { topic: 'tempers and haste', line: 'Tempers run shorter, so give a sharp reply an extra minute before you send it.' },
    Saturn: { topic: 'heavy conclusions', line: 'Things feel heavier than they are, so wait until tomorrow to decide what this means.' },
    Jupiter: { topic: 'the easy yes', line: 'Watch for the easy yes, the promise that feels light now and heavy next week.' },
    Uranus: { topic: 'sudden urges', line: 'If you feel the urge to quit, buy or blurt something, give it an hour first.' },
    Mercury: { topic: 'hasty words', line: 'Words come quickly, so read a message twice before you send it.' },
    Neptune: { topic: 'blurred lines', line: 'Lines blur easily, so check the details before you agree to anything.' },
    Pluto: { topic: 'pushing too hard', line: 'Feelings run deep and can turn into control, so notice when you’re pushing for one particular outcome.' }
  },
  attends: {
    Sun: 'Notice where you want to be seen and where you’d rather stay out of view.',
    Moon: 'Notice what your body is asking for underneath the plans.',
    Mercury: 'Notice which thought keeps coming back.',
    Venus: 'Notice what you’re drawn to, and what you’re smoothing over.',
    Mars: 'Notice where you feel friction, because it points at what you care about.',
    Jupiter: 'Notice where you’re tempted to take on more than you need.',
    Saturn: 'Notice which obligation is quietly running the day.',
    Uranus: 'Notice what feels suddenly urgent, and whether it still does in an hour.',
    Neptune: 'Notice the images, dreams and moods that drift in today.',
    Pluto: 'Notice what you’re holding onto tightly.'
  },
  // Activity key -> motifs, safety class, tier, extra small versions. Labels, hours, signs and phases come from Compass's table.
  acts: {
    'train-hard': { motifs: ['activate', 'sustain'], safety: 'context', small: ['move for ten minutes at any intensity'] },
    'endurance': { motifs: ['sustain', 'activate'], safety: 'context', small: ['go half the distance, slowly'] },
    'gentle-movement': { motifs: ['soften', 'activate'], safety: 'ordinary', small: ['stretch once, standing where you are', 'walk around the block'] },
    'deep-rest': { motifs: ['withdraw', 'soften'], safety: 'ordinary', small: ['lie down for ten minutes without your phone'] },
    'deep-study': { motifs: ['investigate', 'sustain'], safety: 'ordinary', small: ['read one page properly rather than five badly'] },
    'first-draft': { motifs: ['express', 'make'], safety: 'ordinary', small: ['write three sentences and stop'] },
    'edit-revise': { motifs: ['revise', 'order'], safety: 'ordinary', small: ['fix one paragraph'] },
    'learn-skill': { motifs: ['explore', 'investigate'], safety: 'ordinary', small: ['do the smallest drill once'] },
    'strategize': { motifs: ['order', 'commit'], safety: 'ordinary', small: ['write down the question you’re actually trying to answer'] },
    'investigate': { motifs: ['investigate', 'explore'], safety: 'ordinary', small: ['note what you already know and what’s missing'] },
    'deep-work': { motifs: ['sustain', 'order'], safety: 'ordinary', small: ['twenty minutes on the hardest part, then stop'] },
    'creative-practice': { motifs: ['make', 'play'], safety: 'ordinary', small: ['make something for ten minutes with no goal', 'sketch what’s in front of you'] },
    'finish-polish': { motifs: ['revise', 'commit'], safety: 'ordinary', small: ['close one loose end'] },
    'organize': { motifs: ['order', 'release'], safety: 'ordinary', small: ['clear one surface'] },
    'repair': { motifs: ['revise', 'activate'], safety: 'ordinary', small: ['diagnose it, even if you don’t fix it today'] },
    'admin-errands': { motifs: ['order'], safety: 'ordinary', small: ['do the one errand that’s blocking something else'] },
    'romantic-time': { motifs: ['connect', 'play'], safety: 'ordinary', small: ['put both phones away for one meal together'] },
    'deepen-bond': { motifs: ['connect', 'tend'], safety: 'ordinary', small: ['ask one real question'] },
    'repair-bond': { motifs: ['revise', 'connect', 'tend'], safety: 'ordinary', small: ['send one honest line'] },
    'host': { motifs: ['connect', 'play', 'nourish'], safety: 'ordinary', tier: 'plan', small: ['invite one person over'] },
    'network': { motifs: ['connect', 'explore'], safety: 'ordinary', small: ['reply to the message you’ve been leaving'] },
    'call-family': { motifs: ['connect', 'tend'], safety: 'ordinary', small: ['send a message saying you’ll call'] },
    'cook': { motifs: ['nourish', 'tend', 'make'], safety: 'ordinary', small: ['make one thing you can build on tomorrow'] },
    'beautify': { motifs: ['make', 'tend'], safety: 'ordinary', small: ['put one thing back where it belongs'] },
    'garden': { motifs: ['tend', 'nourish'], safety: 'ordinary', small: ['water what’s already planted'] },
    'deep-clean': { motifs: ['release', 'order', 'activate'], safety: 'ordinary', small: ['one room, or one drawer'] },
    'budget': { motifs: ['order'], safety: 'ordinary', small: ['record what you spent, without deciding anything'] },
    'meditate': { motifs: ['withdraw', 'soften'], safety: 'ordinary', small: ['three breaths, counted'] },
    'journal': { motifs: ['investigate', 'release'], safety: 'ordinary', small: ['one line about today'] },
    'divination': { motifs: ['investigate', 'withdraw'], safety: 'ordinary', small: ['pull one card or cast one hexagram'] },
    'release': { motifs: ['release', 'withdraw'], safety: 'ordinary', small: ['write down one thing you’re done carrying'] },
    'retreat': { motifs: ['withdraw'], safety: 'ordinary', tier: 'plan', small: ['take one hour off the grid instead of the day'] }
  },
  focuses: {
    day: { name: 'Whole day', glyph: 'Sun', motifs: null, kinds: ['mode', 'do', 'attend', 'guard'], allowContext: false, desc: 'The shape of the day, its best openings, and any real caution.' },
    move: { name: 'Move', glyph: 'Mars', motifs: ['activate', 'sustain', 'soften'], kinds: ['mode', 'do', 'guard'], allowContext: true, desc: 'Getting active, from a hard session to a walk.' },
    rest: { name: 'Nourish & rest', glyph: 'Moon', motifs: ['nourish', 'tend', 'soften', 'withdraw'], kinds: ['mode', 'do'], allowContext: false, desc: 'Food, company, rest and slowing down.' },
    still: { name: 'Stillness', glyph: 'Neptune', motifs: ['withdraw', 'make', 'release', 'soften', 'investigate'], kinds: ['mode', 'do', 'attend'], allowContext: false, desc: 'Meditation, reflection and making things.' },
    edges: { name: 'Watch your edges', glyph: 'Uranus', motifs: [], kinds: ['guard', 'attend'], allowContext: false, desc: 'Only speaks when a planet is pressing on you.' }
  },
  numbers: {
    moonOrb: 6, strongOrb: 2, presentOrb: 4, skyOrb: 2, skyStrongOrb: 1, angleLive: 20,
    strength: { strong: 1, present: 0.6, faint: 0.3 }, signAdd: 0.5, backgroundTie: 0.15
  }
};

// ---- Inherited doctrine (Compass repo, Oct 2026) ----------------------------------------
// Moon contacts, from Auspice seed rules v1 (moonConditionRules, planetaryFamilies) and dayarc.ts.
RB.contacts = {
  Sun: { adds: ['express', 'commit'] },
  Mercury: { adds: ['investigate', 'express', 'order'] },
  Venus: { adds: ['connect', 'make', 'soften', 'tend'], benefic: true },
  Mars: { adds: ['activate', 'revise', 'order'], holdAny: ['soften'], holdHard: ['connect'] },
  Jupiter: { adds: ['explore', 'express', 'connect'], benefic: true },
  Saturn: { adds: ['order', 'sustain', 'revise', 'commit'], holdAny: ['play', 'make'], holdHard: ['connect', 'express'], dampener: 'quiet' },
  Uranus: { adds: ['explore', 'release'] },
  Neptune: { adds: ['make', 'withdraw', 'soften'], holdHard: ['commit', 'order'], dampener: 'fog' },
  Pluto: { adds: ['investigate', 'release'] }
};
RB.beginnings = ['commit', 'activate', 'explore', 'express'];
RB.states = {
  void: { label: 'Void Moon', motifs: ['revise', 'order', 'withdraw', 'release', 'soften'] },
  quiet: { label: 'Quiet stretch', motifs: ['order', 'sustain', 'revise', 'commit', 'withdraw', 'release'] },
  fog: { label: 'Soft-focus stretch', motifs: ['withdraw', 'make', 'soften', 'release'], line: 'Edges blur for a few hours, which suits rest and making things more than deciding.' }
};
RB.phaseMotifs = { new: ['withdraw', 'commit'], waxing: ['activate', 'make'], full: ['express', 'connect'], waning: ['release', 'revise'] };
RB.slow = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
RB.angleTestimony = ['Sun', 'Moon', 'Venus', 'Jupiter', 'Mars', 'Saturn'];
RB.graced = {
  Venus: 'The Moon is gathering Venus, a warm window for connection, beauty and the gentle ask.',
  Jupiter: 'The Moon is gathering Jupiter, an open window for the reach, the teaching and the bigger ask.'
};


// Weather-first copy layer (Nov 2 2026). Each card leads with how the hour feels; activities follow as examples.
RB.weather = {
  motifs: {
    activate: ['There’s heat in this hour, and it wants somewhere to go.', 'The body runs a little ahead of the mind for a while.', 'A restless, forward-leaning stretch of the day.'],
    sustain: ['A long, even stride of an hour.', 'Steady and unglamorous, good at staying with things.', 'The kind of stamina that doesn’t announce itself.'],
    commit: ['The air firms up, as if a door wants closing behind you.', 'Decisions feel lighter to carry right now.', 'A clear-edged hour that likes a yes or a no.'],
    order: ['There’s a quiet pleasure in cleared surfaces right now.', 'The mind sorts things into piles without being asked.', 'Tidy and sober, and a little satisfying.'],
    nourish: ['Warm kitchens and second helpings.', 'Appetite comes forward, for food and for comfort.', 'The body asks to be fed before it asks for anything else.'],
    tend: ['There’s an urge to water things, people included.', 'Homeward, and attentive to what’s already yours.', 'Small kinds of care feel bigger than they are.'],
    soften: ['Shoulders drop an inch.', 'A slow, unhurried stretch with soft edges.', 'Gentleness costs less than usual.'],
    withdraw: ['The lamp-lit corner calls, phone face down.', 'Company feels louder than it is.', 'A turning-inward hour.'],
    connect: ['The hour leans toward people.', 'Warm toward whoever is nearest.', 'Conversations open easily and run long.'],
    express: ['Something wants to be said out loud.', 'Bright and a little theatrical, happy to be seen.', 'Words arrive before you reach for them.'],
    play: ['Lightness, and a little mischief.', 'Seriousness slides right off this hour.', 'Loose and sideways, and good at fun.'],
    make: ['Restless hands.', 'Ideas want a shape you can hold.', 'A crafty, absorbed hour.'],
    explore: ['The road you haven’t taken is calling.', 'Curious and wide-angled.', 'Unfamiliar things look friendlier than usual.'],
    investigate: ['A question won’t leave you alone.', 'Attention sinks below the surface easily.', 'Sharp-eyed and a little suspicious, in a useful way.'],
    revise: ['Old work looks newly interesting.', 'A good hour for second looks.', 'The past sits closer than usual, and is easier to mend.'],
    release: ['An exhale you’ve been holding.', 'Things loosen their grip.', 'Clearing out feels like relief.']
  },
  clusters: {
    drive: ['Energy runs forward and wants a job.', 'A purposeful, get-on-with-it stretch.'],
    care: ['The hour turns homeward and bodily.', 'Slow, warm and close to home.'],
    exchange: ['The hour leans toward other people.', 'Sociable and talkative, with things to share.'],
    depth: ['Attention goes below the surface.', 'A thoughtful, backward-glancing stretch.']
  },
  nouns: {
    'train-hard': 'a hard session', 'endurance': 'the long run or ride', 'gentle-movement': 'a walk or a slow stretch', 'deep-rest': 'a proper lie-down',
    'deep-study': 'reading something properly', 'first-draft': 'a first draft', 'edit-revise': 'the edit', 'learn-skill': 'practicing something new',
    'strategize': 'the plan', 'investigate': 'digging into a question', 'deep-work': 'the hard part of the work', 'creative-practice': 'making something for its own sake',
    'finish-polish': 'finishing touches', 'organize': 'clearing a surface', 'repair': 'fixing the broken thing', 'admin-errands': 'the errands',
    'romantic-time': 'time with your person', 'deepen-bond': 'a real conversation', 'repair-bond': 'mending things with someone', 'host': 'having people over',
    'network': 'the message you’ve been sitting on', 'call-family': 'a call home', 'cook': 'something warm on the stove', 'beautify': 'making a room nicer',
    'garden': 'hands in the soil', 'deep-clean': 'a deep clean', 'budget': 'the accounts', 'meditate': 'sitting quietly',
    'journal': 'a page in the journal', 'divination': 'a card or a hexagram', 'release': 'letting something go', 'retreat': 'time off the grid'
  },
  guards: {
    Mars: 'Tempers run short and quick for a while.',
    Saturn: 'Everything weighs more than it should for a while.',
    Jupiter: 'Yes comes too easily right now.',
    Uranus: 'Sudden urges flicker through, to quit, to buy, to blurt.',
    Mercury: 'Words come fast and land sharper than you meant them.',
    Neptune: 'Lines blur, and details slip past.',
    Pluto: 'Feelings run deep and want to hold on hard.'
  },
  attends: {
    Sun: 'The wish to be seen sits close to the surface.',
    Moon: 'The body has its own opinions underneath the plans.',
    Mercury: 'One thought keeps circling back.',
    Venus: 'Attraction and smoothing-over run side by side.',
    Mars: 'Friction shows up wherever you care most.',
    Jupiter: 'More looks easy; it may not be.',
    Saturn: 'An obligation is quietly setting the pace.',
    Uranus: 'Things feel suddenly urgent, and may not in an hour.',
    Neptune: 'Images and moods drift in easily.',
    Pluto: 'Something is being held tightly.'
  },
  voids: {
    Aries: { w: 'The urge to start is sharp, and nothing started now takes hold.', s: 'a hard workout, a fast walk, clearing something out of the way' },
    Taurus: { w: 'Slow and settled, a rest rather than a drift.', s: 'a proper meal, a comfortable chair, the familiar thing done slowly' },
    Gemini: { w: 'Chatty and circling, with nothing quite landing.', s: 'the easy messages, notes, the inbox' },
    Cancer: { w: 'Soft and inward, like a house after the guests leave.', s: 'a pot of soup, a long call home, the people you don’t have to perform for' },
    Leo: { w: 'Warm and showy, playing to a room that isn’t quite watching.', s: 'making the thing, rehearsing, play for its own sake' },
    Virgo: { w: 'Clean and quiet, with the volume turned down on anything new.', s: 'editing, admin, the careful second pass' },
    Libra: { w: 'Pleasant and social, with nothing quite settling.', s: 'brunch, a repair, anything that doesn’t need a signature' },
    Scorpio: { w: 'Feeling turns inward and finds nothing to push against.', s: 'research, a journal page, looking without acting' },
    Sagittarius: { w: 'Aimless in the pleasant way, wide and wandering.', s: 'reading something wide, a wander, plans you don’t book yet' },
    Capricorn: { w: 'Effort slips, and work costs more than it gives back.', s: 'the maintenance already on the list' },
    Aquarius: { w: 'Cool and far-off, full of ideas with nobody to bring them to.', s: 'thinking, sketching, reading alone' },
    Pisces: { w: 'Dissolving and dreamy, the kind of emptiness this sign likes best.', s: 'rest, music, making things with no outcome, sleep' }
  },
  quiet: { w: 'Everything weighs a half-step more for a few hours, and holds steadier for it.', s: 'the receipts, the boring drawer, the one paragraph you can finish' },
  fog: { w: 'Hazy and dreamlike, hard to pin down and easy to drift in.', s: 'music, sketching, a nap; decisions keep better for later' }
};

// Weather lines colored by the Moon's element (Nov 2 2026). Picked alongside the plain motif lines above,
// so the same motif reads differently in a fire, earth, air or water Moon.
RB.weather.signElement = { Aries: 'fire', Leo: 'fire', Sagittarius: 'fire', Taurus: 'earth', Virgo: 'earth', Capricorn: 'earth',
  Gemini: 'air', Libra: 'air', Aquarius: 'air', Cancer: 'water', Scorpio: 'water', Pisces: 'water' };
RB.weather.byElement = {
  activate: {
    fire: ['The hour runs hot and impatient, ready before you are.', 'A bright, restless push, like the first warm day of spring.'],
    earth: ['Energy shows up in the hands and feet more than the head.', 'A steady heat, the kind that wants a job it can finish.'],
    air: ['Ideas move faster than usual and pull the body along with them.', 'Quick and a little scattered, with energy for three things at once.'],
    water: ['Feeling stirs first, and then it gets you moving.', 'A tidal kind of energy that builds slowly and then carries you.']
  },
  sustain: {
    fire: ['Warmth that lasts, more like coals than a flame.', 'Enthusiasm settles into something you can keep going on.'],
    earth: ['Slow and sure-footed, good at the long middle of things.', 'The hour has staying power and no interest in shortcuts.'],
    air: ['Attention holds longer than usual, even on the dull parts.', 'A patient, even hour for conversations that take a while.'],
    water: ['A quiet endurance that comes from caring about the thing.', 'Feelings stay steady enough to carry you through.']
  },
  commit: {
    fire: ['Decisions come quickly and feel right in the body.', 'There is nerve in the air for saying yes out loud.'],
    earth: ['A sleeves-rolled-up readiness to choose and get on with it.', 'The hour likes plans you can write down and keep.'],
    air: ['Clarity arrives the moment you start talking it through.', 'Options narrow on their own as soon as you name them.'],
    water: ['The heart has already decided, and the rest of you is catching up.', 'Loyalties feel clear, and promises come easily.']
  },
  order: {
    fire: ['Brisk and decisive about what stays and what goes.', 'Tidying feels almost like a sport.'],
    earth: ['Drawers, ledgers and lists look strangely appealing.', 'Everything wants a place, and finding it feels good.'],
    air: ['The mind files and labels things without being asked.', 'A good hour for sorting loose thoughts into sentences.'],
    water: ['Putting the house in order feels like looking after someone.', 'A little tidying settles a restless heart.']
  },
  nourish: {
    fire: ['Appetite runs big and generous, for food and company both.', 'A feast-day feeling, warm and a little extravagant.'],
    earth: ['Bread, soup and slow-cooking weather.', 'The body asks for something solid and grounding.'],
    air: ['Food tastes better with good talk around the table.', 'Appetite comes with curiosity, for the new recipe or the other café.'],
    water: ['Comfort food, and the people who make it.', 'Hunger is half for food and half for being looked after.']
  },
  tend: {
    fire: ['Care comes out as cheerleading.', 'A warm, protective streak shows up.'],
    earth: ['Plants, pets and small repairs call for attention.', 'Practical kindness feels like the natural thing to do.'],
    air: ['Checking in costs a single message and lands well.', 'Care travels easily through words right now.'],
    water: ['A strong pull to look after the people and things that are yours.', 'Tenderness sits close to the surface.']
  },
  soften: {
    fire: ['The heat drops to a pleasant glow.', 'Even the competitive parts of you want to coast for a while.'],
    earth: ['Heavy limbs, a slow pulse, and nowhere you have to be.', 'The body wants a warm bath more than a plan.'],
    air: ['Conversation turns gentle and unhurried.', 'A light, drifting hour that forgives a lot.'],
    water: ['Edges melt and moods go soft.', 'An easy hour to be kind, to yourself included.']
  },
  withdraw: {
    fire: ['Even bright people want the curtains drawn for a bit.', 'The spark turns inward and wants privacy to recharge.'],
    earth: ['A homebody hour, best spent within reach of a blanket.', 'Quiet routines feel better than company.'],
    air: ['Too many voices start to sound like static.', 'The mind wants a closed door and an open notebook.'],
    water: ['The shell feels like exactly the right place to be.', 'Feelings want room to settle before they are shared.']
  },
  connect: {
    fire: ['Warm, open and quick to laugh with people.', 'Company recharges you this hour.'],
    earth: ['Loyal, easy company, the kind that needs no entertaining.', 'Time with people is best spent doing something side by side.'],
    air: ['Talk flows, and everyone seems to have something to say.', 'Curious about other people, and good at asking them things.'],
    water: ['Closeness comes easily, and so does honesty.', 'A pull toward the people who feel like home.']
  },
  express: {
    fire: ['Bold and a little theatrical, happy to be seen.', 'Something wants to be said with feeling.'],
    earth: ['Plain words land well right now.', 'The finished thing can speak for itself.'],
    air: ['Words arrive easily and in the right order.', 'A chatty, articulate hour.'],
    water: ['Feelings find words if you give them a minute.', 'What you say now comes out warm and unguarded.']
  },
  play: {
    fire: ['Mischief and dares, the playground kind.', 'Fun is the main event right now.'],
    earth: ['Pleasure is simple and physical: good food, sunlight, a walk with no point.', 'An easygoing hour that enjoys itself.'],
    air: ['Jokes, games and wordplay come easily.', 'Light and witty, and a bit silly.'],
    water: ['Playful in a tender way, all inside jokes and old stories.', 'Imagination wanders off and comes back with something sweet.']
  },
  make: {
    fire: ['Inspiration strikes fast and wants to be acted on.', 'Bold strokes and big gestures appeal.'],
    earth: ['Craft weather: clay, wood, dough and thread.', 'The hands know what to do before the mind does.'],
    air: ['Ideas want sketching while they are still loose.', 'A tinkering, putting-things-together hour.'],
    water: ['Making something is a way of feeling it.', 'Imagination runs deep and wants a vessel.']
  },
  explore: {
    fire: ['Wanderlust, and a taste for the unplanned.', 'Bold curiosity, the kind that buys the ticket.'],
    earth: ['Curiosity wants something you can touch, like a new street or a new market.', 'Practical adventure, close to home.'],
    air: ['The mind roams across books, maps and tangents.', 'Every question opens onto another one.'],
    water: ['Curiosity turns toward memory, dreams and other people’s stories.', 'Drawn toward water, distance and the unknown.']
  },
  investigate: {
    fire: ['A question has you by the collar.', 'Impatient to get to the bottom of something.'],
    earth: ['Methodical attention, good for the details everyone else skips.', 'Facts feel more satisfying than theories.'],
    air: ['Sharp and analytical, and full of follow-up questions.', 'The mind enjoys a puzzle right now.'],
    water: ['Intuition picks up on what isn’t being said.', 'Attention goes deep and stays there.']
  },
  revise: {
    fire: ['Old projects suddenly look worth fighting for again.', 'Restless about whatever is unfinished.'],
    earth: ['A good hour to fix, mend and patch.', 'Second drafts and second coats of paint.'],
    air: ['Old conversations replay with new understanding.', 'Words look different on a second read.'],
    water: ['Old feelings come back to be looked at kindly.', 'Memory sits near the surface and is easier to mend.']
  },
  release: {
    fire: ['A burn-the-old-drafts kind of hour.', 'Letting go feels bold.'],
    earth: ['Clearing out the closet feels like relief.', 'Fewer things in the way, and more room in the day.'],
    air: ['Old thoughts drift off easily if you let them.', 'A good hour to unsubscribe from what you no longer read.'],
    water: ['A good cry, a long bath, a long exhale.', 'Feelings loosen and wash through.']
  }
};

// What helps on an edge, in Starswell's voice (the inherited Compass lines stay in doctrine.json).
RB.weather.helps = {
  Sun: 'putting the wish to be seen into making one thing worth seeing',
  Moon: 'feeling it on purpose for ten minutes, so it doesn’t leak into everything',
  Mercury: 'writing the loop down, which usually stops it circling',
  Venus: 'having the pleasant thing first and saying the true thing after',
  Mars: 'spending the edge on something physical with an end, before it finds a person',
  Jupiter: 'saying yes to the size, then checking the one detail you’d rather skip',
  Saturn: 'doing the smallest real piece, since the weight lifts once you’re moving',
  Uranus: 'changing one real thing on purpose, so the restlessness has somewhere to land',
  Neptune: 'making something or resting, and saving decisions for later',
  Pluto: 'naming what you’re trying to control, and loosening one hand'
};
RB.weather.voids.Taurus.w = 'Slow and settled, the restful kind of nothing.';
RB.weather.attends.Jupiter = 'Taking on more looks easier than it will turn out to be.';
RB.weather.quiet.w = 'Everything feels a half-step heavier for a few hours.';

// Daily orientation engine, built to the Daily Orientation Rulebook (draft, Oct 31 2026),
// with Compass's inherited doctrine: the Moon and real aspects lead, hours and days are
// secondary (owner, 2026-08-22); the void Moon is a state with a reading per sign
// (voidOfCourse.ts); hard Moon contacts to Saturn and Neptune are troughs (dayarc.ts).
// Needs Astronomy, Sky, RB, RULES, DOC.
var Engine = (function () {
  var N = RB.numbers, ST = N.strength;
  var ACT = {}; RULES.acts.forEach(function (a) { ACT[a.key] = a; });
  var ELEMENT = ['fire', 'earth', 'air', 'water'], MODALITY = ['cardinal', 'fixed', 'mutable'];
  var ANGLE_NAME = { rise: 'Ascendant', mc: 'Midheaven', set: 'Descendant', ic: 'IC' };
  var MOTIF_KEYS = Object.keys(RB.motifs);
  var HARD = { conjunction: 1, square: 1, opposition: 1 };
  var SOFT = { sextile: 1, trine: 1 };

  function signIndex(lon) { return Math.floor((((lon % 360) + 360) % 360) / 30); }
  function expression(planet, lon) {
    var P = RB.planets[planet], out = {}, adds = [];
    P.base.forEach(function (m) { out[m] = 1; });
    if (!P.outer) {
      var si = signIndex(lon), el = RB.element[ELEMENT[si % 4]];
      var e = el.filter(function (m) { return P.base.indexOf(m) < 0; })[0] || el[0];
      var mo = RB.modality[MODALITY[si % 3]];
      [e, mo].forEach(function (m) { if (!out[m]) { out[m] = N.signAdd; adds.push(m); } });
    }
    return { motifs: out, adds: adds };
  }
  function scale(motifs, k) { var o = {}; for (var m in motifs) o[m] = motifs[m] * k; return o; }
  function merge(a, b) { for (var m in b) a[m] = (a[m] || 0) + b[m]; return a; }
  function fromList(list, k) { var o = {}; list.forEach(function (m) { o[m] = k; }); return o; }
  function tierOf(orb) { return orb <= N.strongOrb ? 'strong' : orb <= N.presentOrb ? 'present' : 'faint'; }
  function phaseKind(ph) { return ph < 15 || ph > 345 ? 'new' : ph > 165 && ph < 195 ? 'full' : ph < 180 ? 'waxing' : 'waning'; }

  function zodiacalAngles(sky, lat, lon) {
    return sky.angles.map(function (a) {
      var z = Sky.zodiacal(a.planet, a.kind, a.start, lat, lon);
      return { planet: a.planet, kind: a.kind, at: z || a.start, sky: a.start, approx: !z };
    });
  }

  // States at a moment, from the lunar timeline.
  function statesAt(at, ctx) {
    var S = {};
    ctx.timeline.voids.forEach(function (v) { if (at >= v.start && at < v.end) S.void = v; });
    ctx.timeline.perfections.forEach(function (p) {
      var c = RB.contacts[p.planet];
      if (!c || !c.dampener || !HARD[p.aspect]) return;
      if (Math.abs(p.t - at) <= 3 * 3600e3 && !S[c.dampener]) S[c.dampener] = { perf: p, start: new Date(+p.t - 3 * 3600e3), end: new Date(+p.t + 3 * 3600e3) };
    });
    // Graced: the Moon's next perfection is a trine, sextile or conjunction to Venus or Jupiter, within six hours.
    var next = ctx.timeline.perfections.filter(function (p) { return p.t > at && RB.planets[p.planet] && !RB.planets[p.planet].outer; })[0];
    if (next && RB.contacts[next.planet].benefic && (SOFT[next.aspect] || next.aspect === 'conjunction') && next.t - at <= 6 * 3600e3 && !S.void) S.graced = { perf: next };
    return S;
  }

  // ---- Evidence for one moment ----------------------------------------------------------
  function evidence(h, at, ctx) {
    var pos = Sky.positions(at), E = [], moonSign = Sky.signOf(pos.Moon), states = statesAt(at, ctx);
    var phase = Astronomy.MoonPhase(at), pk = phaseKind(phase);
    // Primary: the Moon's condition. Her sign and phase; when void, the void's scope instead.
    var mx = expression('Moon', pos.Moon);
    if (states.void) {
      var vr = DOC.voids[moonSign];
      var vm = fromList(RB.states.void.motifs, ST.present);
      if (vr.benign) merge(vm, scale(mx.motifs, ST.faint));
      E.push({ id: 'void', family: 'lunar-condition', tier: 'primary', planets: ['Moon'], strength: 'present', motifs: vm, hold: RB.beginnings,
        title: 'Void Moon in ' + moonSign, fact: 'Her last aspect was a ' + states.void.lastAspect.aspect + ' to ' + states.void.lastAspect.planet + ' at ' + ctx.clock(states.void.lastAspect.t) +
          '; she makes no more before entering ' + states.void.next + ' at ' + ctx.dayClock(states.void.end) + '. ' + (vr.provenance ? vr.provenance + ' ' : '') + DOC.scope });
    } else {
      E.push({ id: 'moon', family: 'lunar-condition', tier: 'primary', planets: ['Moon'], strength: 'present',
        motifs: merge(scale(mx.motifs, ST.present), fromList(RB.phaseMotifs[pk], ST.faint)),
        title: 'Moon in ' + moonSign + ', ' + pk, fact: 'Moon at ' + Sky.dms(pos.Moon) + '; the sign adds ' + mx.adds.join(' and ') + ', and a ' + pk + ' Moon leans toward ' + RB.phaseMotifs[pk].join(' and ') + '.' });
    }
    // Primary: the Moon's contacts. Applying within orb, or still partile while separating.
    Sky.moonAspects(at).forEach(function (x) {
      if (!(x.applying && x.orb <= N.moonOrb) && !(!x.applying && x.orb <= 1)) return;
      var c = RB.contacts[x.planet]; if (!c) return;
      var hard = !!HARD[x.name] && (x.name !== 'conjunction' || !c.benefic);
      var tier = tierOf(x.orb), st = ST[tier] * (x.orb <= 1 ? 1.45 : 1);
      var graced = c.benefic && x.applying && (SOFT[x.name] || x.name === 'conjunction');
      if (graced) st *= 1.3;
      var hold = (c.holdAny || []).concat(hard ? (c.holdHard || []) : []);
      var ev = { id: 'moon|' + x.planet + x.name, family: 'lunar-contact', tier: tier === 'faint' && !graced ? 'secondary' : 'primary', planets: ['Moon', x.planet], strength: x.orb <= 1 ? 'partile' : tier, hard: hard, aspect: x.name,
        motifs: fromList(c.adds, st), hold: hold,
        title: 'Moon ' + x.name + ' ' + x.planet + (RB.planets[x.planet].signReading ? ' in ' + Sky.signOf(pos[x.planet]) : ''),
        fact: (x.applying ? 'Applying, ' : 'Separating but still partile, ') + x.orb.toFixed(1) + '° from exact' + (x.applying && x.hoursToExact ? ', exact in about ' + Math.max(1, Math.round(x.hoursToExact)) + ' h' : '') + '. ' +
          x.planet + ' ' + RB.planets[x.planet].verb + ' the Moon' + (graced ? '; a benefic contact, the tradition’s strongest good omen' : '') + (hold.length ? '; it holds back ' + hold.join(' and ') : '') + '.' };
      if (hard && RB.guardPlanets.indexOf(x.planet) >= 0 && x.applying) ev.guard = { planet: x.planet, target: 'Moon' };
      if (x.name === 'opposition' || RB.planets[x.planet].outer) ev.attend = { planet: x.planet };
      E.push(ev);
    });
    // Primary: real aspects between planets. Configurations between slow planets are an era, not a day.
    ctx.standing.forEach(function (x) {
      var era = RB.slow.indexOf(x.p1) >= 0 && RB.slow.indexOf(x.p2) >= 0;
      var tier = x.orb <= N.skyStrongOrb ? 'strong' : 'present', st = ST[tier];
      var ev = { id: 'sky|' + x.p1 + x.p2 + x.name, family: 'standing-sky', tier: era ? 'background' : 'primary', planets: [x.p1, x.p2], strength: era ? 'ambient' : tier, hard: x.hard, aspect: x.name,
        motifs: merge(fromList(RB.contacts[x.p1].adds, st * 0.5), fromList(RB.contacts[x.p2].adds, st * 0.5)), hold: x.hard && !era ? RB.holdBack : [],
        title: x.p1 + ' ' + x.name + ' ' + x.p2, fact: 'Within ' + x.orb.toFixed(1) + '° and ' + (x.applying ? 'tightening' : 'loosening') + (era ? '. Both are slow planets, so this is the era’s weather and colors the day without counting.' : '. One event, so it counts once.') };
      if (!era && x.hard && x.applying) {
        var gp = [x.p1, x.p2].filter(function (p) { return RB.guardPlanets.indexOf(p) >= 0; });
        var tp = [x.p1, x.p2].filter(function (p) { return RB.personal.indexOf(p) >= 0; });
        var g = gp.filter(function (p) { return p !== tp[0] || tp.length > 1; }).pop();
        if (g && tp.length) ev.guard = { planet: g, target: tp.filter(function (p) { return p !== g; })[0] || tp[0] };
      }
      if (!era && x.name === 'opposition') ev.attend = { planet: x.p2 };
      E.push(ev);
    });
    // Primary: the luminaries, benefics and malefics on the Ascendant or Midheaven (dayarc.ts). Others only modify.
    ctx.zangles.forEach(function (z) {
      if (z.at < h.start || z.at >= h.end) return;
      var counts = RB.angleTestimony.indexOf(z.planet) >= 0 && (z.kind === 'rise' || z.kind === 'mc');
      var tier = z.kind === 'rise' || z.kind === 'mc' ? 'strong' : 'present', P = RB.planets[z.planet];
      E.push({ id: 'angle|' + z.planet + z.kind + +z.at, family: 'angularity', tier: 'primary', modOnly: !counts, planets: [z.planet], strength: tier,
        motifs: fromList(P.base, ST[tier]), title: z.planet + ' on the ' + ANGLE_NAME[z.kind],
        fact: z.planet + ' at ' + Sky.dms(Sky.eclon(z.planet, z.at)) + ' reaches the ' + ANGLE_NAME[z.kind] + ' degree at ' + ctx.clock(z.at) +
          (z.approx ? '' : '; it crosses the ' + (z.kind === 'rise' || z.kind === 'set' ? 'horizon' : 'meridian') + ' in the sky at ' + ctx.clock(z.sky)) + (counts ? '.' : '. Only strengthens what is already there.') });
    });
    // Secondary: the planetary hour. Adds weight and can earn an activity its place, never a family.
    var hx = expression(h.planet, pos[h.planet]);
    E.push({ id: 'hour', family: 'planetary-time', tier: 'secondary', planets: [h.planet], strength: 'secondary', motifs: scale(hx.motifs, ST.faint),
      title: h.planet + ' hour', fact: 'Hour ' + h.n + ' of 24, ' + ctx.clock(h.start) + '–' + ctx.clock(h.end) + '. ' + DOC.hourPrompts[h.planet.toLowerCase()] + ' Secondary to the Moon and to real aspects, so it never counts as agreement.' });
    var bg = [{ id: 'bg-day', title: h.dayRuler + '’s day, ' + h.dayRuler + ' in ' + Sky.signOf(pos[h.dayRuler]), motifs: scale(expression(h.dayRuler, pos[h.dayRuler]).motifs, N.backgroundTie), planets: [h.dayRuler] }];
    var notes = [];
    var ml = ((pos.Moon % 360) + 360) % 360;
    if (ml >= 195 && ml < 225) notes.push('The Moon is in the via combusta (15° Libra to 15° Scorpio), a soft caution for beginnings.');
    if (ml % 30 >= 29) notes.push('The Moon is in the last degree of ' + moonSign + ', with little room for anything begun now to develop.');
    return { list: E, background: bg, pos: pos, moonSign: moonSign, phase: phase, phaseKind: pk, states: states, notes: notes, isVoid: !!states.void };
  }

  // ---- Judge -------------------------------------------------------------------------------
  function judge(ev) {
    var sup = {};
    MOTIF_KEYS.forEach(function (m) { sup[m] = { sum: 0, fam: {}, events: [], held: 0, byPlanet: {} }; });
    function add(e, m, w, counts) {
      var s = sup[m]; if (!s) return; s.sum += w; if (counts) s.fam[e.family] = 1; s.events.push({ e: e, w: w });
      e.planets.forEach(function (p) { s.byPlanet[p] = (s.byPlanet[p] || 0) + w / e.planets.length; });
    }
    ev.list.forEach(function (e) { if (e.tier !== 'background' && !e.modOnly) for (var m in e.motifs) add(e, m, e.motifs[m], e.tier === 'primary'); });
    ev.list.forEach(function (e) { if (e.modOnly) for (var m in e.motifs) if (Object.keys(sup[m].fam).length) add(e, m, e.motifs[m], true); });
    ev.list.forEach(function (e) { if (e.tier === 'background') for (var m in e.motifs) sup[m].sum += e.motifs[m] * 0.3; });
    ev.list.forEach(function (e) { if (e.tier !== 'background') (e.hold || []).forEach(function (m) { sup[m].sum -= 0.6 * (ST[e.strength] || ST.present); sup[m].held += 1; sup[m].heldBy = e; }); });
    ev.background.forEach(function (b) { for (var m in b.motifs) sup[m].sum += b.motifs[m]; });
    // An hour is picked only by something timed: a Moon contact or an angle crossing. Day-long conditions describe the day.
    MOTIF_KEYS.forEach(function (m) { var f = sup[m].fam; sup[m].timed = !!(f['lunar-contact'] || f['angularity']); sup[m].n = sup[m].timed ? Object.keys(f).length : Math.min(1, Object.keys(f).length); });
    var clusters = {};
    Object.keys(RB.clusters).forEach(function (c) {
      var fam = {}, sum = 0, members = [];
      MOTIF_KEYS.forEach(function (m) { if (RB.motifs[m].cluster !== c) return; if (sup[m].sum > 0 && !sup[m].held) members.push(m); sum += Math.max(0, sup[m].sum); for (var f in sup[m].fam) fam[f] = 1; });
      var timed = !!(fam['lunar-contact'] || fam['angularity']);
      clusters[c] = { n: timed ? Object.keys(fam).length : Math.min(1, Object.keys(fam).length), sum: sum, members: members };
    });
    return { sup: sup, clusters: clusters, guards: ev.list.filter(function (e) { return e.guard; }), attends: ev.list.filter(function (e) { return e.attend; }) };
  }

  // ---- Decide ------------------------------------------------------------------------------
  function decide(M, focusKey, opts) {
    var F = RB.focuses[focusKey], J = M.J, S = M.ev.states;
    var state = S.void ? 'void' : S.quiet ? 'quiet' : S.fog ? 'fog' : null;
    var allowed = (F.motifs || MOTIF_KEYS).slice();
    if (state) {
      var scope = RB.states[state].motifs.slice();
      if (state === 'void' && DOC.voids[M.ev.moonSign].benign) {
        // Lilly's easy voids: the sign's own motifs come first (owner, 2026-10-31).
        var own = Object.keys(expression('Moon', M.ev.pos.Moon).motifs);
        scope = scope.concat(own); opts.prefer = own;
      }
      allowed = allowed.filter(function (m) { return scope.indexOf(m) >= 0; });
    }
    var stateCard = state ? stateInfo(state, M) : null;
    if (!F.motifs || F.motifs.length) {
      var res = choose(M, J, F, allowed, opts);
      if (res) { res.state = stateCard; res.graced = S.graced ? S.graced : null; return res; }
    }
    if (stateCard && F.kinds.indexOf('mode') >= 0) return { kind: 'state', state: stateCard, coherence: null, cluster: 'state-' + state, motifs: [], receipts: M.ev.list.filter(function (e) { return e.tier === 'primary'; }), lines: [], altActs: [] };
    return null;
  }
  function stateInfo(state, M) {
    var S = M.ev.states;
    if (state === 'void') { var vr = DOC.voids[M.ev.moonSign], vw = RB.weather.voids[M.ev.moonSign]; return { key: 'void', label: RB.states.void.label, headline: vw.w, sub: 'Suits ' + vw.s + '.', feel: vr.feel, doctrine: vr.instead, note: vr.provenance || '', start: S.void.start, end: S.void.end, benign: vr.benign }; }
    if (state === 'quiet') return { key: 'quiet', label: RB.states.quiet.label, headline: RB.weather.quiet.w, sub: 'Suits ' + RB.weather.quiet.s + '.', doctrine: cap(DOC.roads.Saturn.work) + '.', note: 'Moon ' + S.quiet.perf.aspect + ' Saturn, exact at ' + M.clock(S.quiet.perf.t), start: S.quiet.start, end: S.quiet.end };
    return { key: 'fog', label: RB.states.fog.label, headline: RB.weather.fog.w, sub: 'Suits ' + RB.weather.fog.s + '.', doctrine: cap(DOC.roads.Neptune.work) + '.', note: 'Moon ' + S.fog.perf.aspect + ' Neptune, exact at ' + M.clock(S.fog.perf.t), start: S.fog.start, end: S.fog.end };
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function choose(M, J, F, allowed, opts) {
    if (!allowed.length) return null;
    var pref = opts.prefer || [];
    var cand = allowed.filter(function (m) { return J.sup[m].n >= 2 && J.sup[m].sum > 0 && !(opts.skip && opts.skip[m]); })
      .sort(function (a, b) { return ((pref.indexOf(b) >= 0) - (pref.indexOf(a) >= 0)) || (J.sup[b].n - J.sup[a].n) || (J.sup[b].sum - J.sup[a].sum); });
    var motif = cand[0], cluster = null, level = 'motif', coherence;
    if (motif) { cluster = RB.motifs[motif].cluster; coherence = J.sup[motif].n; }
    else {
      var cs = Object.keys(J.clusters).filter(function (c) {
        var mem = J.clusters[c].members.filter(function (m) { return allowed.indexOf(m) >= 0; });
        return J.clusters[c].n >= 2 && mem.length >= 2 && !(opts.skip && opts.skip['cluster-' + c]);
      }).sort(function (a, b) { return (J.clusters[b].n - J.clusters[a].n) || (J.clusters[b].sum - J.clusters[a].sum); });
      if (!cs.length) return null;
      cluster = cs[0]; level = 'cluster'; coherence = J.clusters[cluster].n;
    }
    var motifs = level === 'motif' ? [motif] : J.clusters[cluster].members.filter(function (m) { return allowed.indexOf(m) >= 0; });
    var dos = [];
    if (F.kinds.indexOf('do') >= 0) Object.keys(RB.acts).forEach(function (k) {
      var A = RB.acts[k], C = ACT[k];
      if (!C || A.tier === 'plan' || (A.safety === 'context' && !F.allowContext)) return;
      if (motifs.indexOf(A.motifs[0]) < 0) return;
      if (M.ev.isVoid && C.voc === 'avoid') return;
      var hits = [];
      if (C.hourRulers.indexOf(M.h.planet) >= 0) hits.push('it’s one of its own hours (' + M.h.planet + ')');
      if (C.signs[M.ev.moonSign]) hits.push('the activity table lists the Moon in ' + M.ev.moonSign + ' for it: “' + C.signs[M.ev.moonSign] + '”');
      var pk = M.ev.phaseKind === 'full' ? 'waning' : M.ev.phaseKind;
      if (C.phase && C.phase === pk) hits.push('it prefers a ' + pk + ' Moon');
      if (M.ev.isVoid && C.voc === 'favor') hits.push('the activity table marks it as suited to a void Moon');
      if (hits.length && !(opts.skip && opts.skip['act-' + k])) dos.push({ key: k, label: C.label, hits: hits, small: A.small, gloss: C.gloss });
    });
    dos.sort(function (a, b) { return (b.hits.length - a.hits.length) || (opts.rot(a.key) - opts.rot(b.key)); });
    var earned = dos.length === 1 || (dos.length > 1 && dos[0].hits.length >= 2 && dos[0].hits.length > dos[1].hits.length);
    var alts = dos.slice(earned ? 1 : 0, (earned ? 1 : 0) + 3);
    var byP = {};
    motifs.forEach(function (m) { for (var p in J.sup[m].byPlanet) byP[p] = (byP[p] || 0) + J.sup[m].byPlanet[p]; });
    var lp = Object.keys(byP).filter(function (p) { return RB.planets[p] && RB.planets[p].signReading; }).sort(function (a, b) { return byP[b] - byP[a]; })[0];
    var pressed = lp && M.ev.list.some(function (e) { return e.hard && e.tier === 'primary' && e.planets.indexOf(lp) >= 0; });
    var lean = null;
    if (lp) { var r = RULES.pis[lp][Sky.signOf(M.ev.pos[lp])]; lean = { planet: lp, sign: Sky.signOf(M.ev.pos[lp]), caution: pressed, text: pressed ? r.misses : r.does, other: pressed ? r.does : r.misses }; }
    var el = RB.weather.signElement[M.ev.moonSign], byEl = level === 'motif' && RB.weather.byElement[motif] ? RB.weather.byElement[motif][el] || [] : [];
    var lines = byEl.concat(level === 'motif' ? RB.weather.motifs[motif] : RB.weather.clusters[cluster]);
    var pool = dos.slice();
    if (pool.length < 3) Object.keys(RB.acts).forEach(function (k) {
      var A = RB.acts[k], C = ACT[k];
      if (!C || A.tier === 'plan' || (A.safety === 'context' && !F.allowContext) || !A.motifs.some(function (m) { return motifs.indexOf(m) >= 0; }) || (M.ev.isVoid && C.voc === 'avoid')) return;
      if (!pool.some(function (d) { return d.key === k; })) pool.push({ key: k, label: C.label, hits: [], small: A.small, fill: true });
    });
    pool.sort(function (a, b) { return (b.hits.length - a.hits.length) || (opts.rot('s-' + a.key) - opts.rot('s-' + b.key)); });
    var suits = pool.slice(0, 3).map(function (d) { return RB.weather.nouns[d.key] || d.label.toLowerCase(); });
    var receipts = [], wt = new Map();
    motifs.forEach(function (m) { J.sup[m].events.forEach(function (x) { if (receipts.indexOf(x.e) < 0) receipts.push(x.e); wt.set(x.e, (wt.get(x.e) || 0) + x.w); }); });
    // Strongest contributors to this weather line first, so the first receipt is the one that explains it.
    receipts.sort(function (a, b) { return ((a.tier === 'secondary') - (b.tier === 'secondary')) || (wt.get(b) - wt.get(a)); });
    return { kind: earned ? 'do' : 'mode', level: level, motif: motif, motifs: motifs, cluster: cluster, coherence: coherence,
      modeLine: (function () { var r = opts.rot('line-' + (motif || cluster)); return byEl.length && r % 3 !== 0 ? byEl[Math.floor(r / 3) % byEl.length] : lines[r % lines.length]; })(), lines: lines, suits: suits, act: earned ? dos[0] : null, altActs: alts,
      lean: lean, receipts: receipts };
  }


  // ---- Find a time ----------------------------------------------------------------------
  // Rank the coming waking hours for one activity from Compass's activity table. Each hour
  // scores on: its planetary hour, the Moon's sign and phase, the Moon's applying contacts to
  // the activity's planets (soft activities dislike hard contacts; effortful ones can use them),
  // those planets on an angle, and the void, heavy and hazy states. Adjacent good hours merge.
  var FIND = {
    'train-hard': 'a workout', 'endurance': 'a long run or ride', 'gentle-movement': 'a walk, yoga or a stretch', 'deep-rest': 'rest or a nap',
    'deep-work': 'deep work', 'first-draft': 'writing a first draft', 'edit-revise': 'editing', 'creative-practice': 'making art',
    'admin-errands': 'admin and errands', 'organize': 'tidying and sorting', 'hard-conversation': 'a hard conversation', 'repair-bond': 'making up with someone',
    'first-date': 'a date', 'romantic-time': 'time with your partner', 'host': 'having people over', 'call-family': 'calling home',
    'cook': 'cooking', 'meditate': 'meditation', 'journal': 'journaling', 'negotiate': 'asking for more',
    'publish': 'publishing or posting', 'launch-venture': 'launching something', 'sign-contract': 'signing something', 'big-purchase': 'a considered purchase'
  };
  function findTimes(moments, key, opts) {
    opts = opts || {};
    var C = ACT[key]; if (!C) return { key: key, windows: [], none: 'Unknown activity.' };
    var W = C.planets || {}, begins = ['publish', 'launch-venture', 'sign-contract', 'big-purchase', 'first-date', 'negotiate'].indexOf(key) >= 0;
    var scored = moments.map(function (m) {
      var ev = m.ev, sc = 0, why = [], warn = [], out = false;
      if (ev.isVoid && (C.voc === 'avoid' || begins)) { out = true; warn.push('the Moon is void, so nothing begun now takes hold'); }
      if (C.hourRulers.indexOf(m.h.planet) >= 0) { sc += 2; why.push('a ' + m.h.planet + ' hour'); }
      if (C.signs && C.signs[ev.moonSign]) { sc += 1.5; why.push('the Moon in ' + ev.moonSign); }
      var pk = ev.phaseKind === 'full' ? 'waning' : ev.phaseKind;
      if (C.phase && C.phase === pk) { sc += 0.5; why.push('a ' + pk + ' Moon'); }
      ev.list.forEach(function (e) {
        if (e.family === 'lunar-contact' && e.tier !== 'background') {
          var p = e.planets[1], w = W[p]; if (!w) return;
          if (!e.hard) { sc += 1.5 * w; why.push(e.title.replace(/ in [A-Z][a-z]+$/, '')); }
          else if (C.aspects === 'effort') { sc += 0.75 * w; why.push(e.title.replace(/ in [A-Z][a-z]+$/, '') + ', which effort can use'); }
          else { sc -= 1.5 * w; warn.push(e.title.replace(/ in [A-Z][a-z]+$/, '')); }
        }
        if (e.family === 'angularity' && W[e.planets[0]]) { sc += 1.5 * W[e.planets[0]]; why.push(e.title); }
      });
      var S = ev.states || {};
      if (ev.isVoid && C.voc === 'favor') { sc += 1; why.push('a void Moon, which suits it'); }
      if (S.quiet) { if (W.Saturn) { sc += 0.5; why.push('a heavy, steady stretch'); } else if (C.aspects === 'effort' || begins) { sc -= 1; warn.push('a heavy stretch'); } }
      if (S.fog) { if (W.Neptune) { sc += 0.5; why.push('a hazy stretch'); } else { sc -= 1; warn.push('a hazy stretch'); } }
      if (S.graced && !ev.isVoid) { sc += 1; why.push('a generous window'); }
      var o = m.out, line = o ? (o.kind === 'state' ? o.state.headline : o.modeLine) : null;
      return { m: m, score: out ? -99 : sc, why: why, warn: warn, line: line };
    });
    var good = scored.filter(function (x) { return x.score >= (opts.min == null ? 2.5 : opts.min); });
    var wins = [];
    good.forEach(function (x) {
      var last = wins[wins.length - 1];
      if (last && +last.end === +x.m.h.start) { last.end = x.m.h.end; last.hours.push(x); if (x.score > last.best.score) last.best = x; }
      else wins.push({ start: x.m.h.start, end: x.m.h.end, hours: [x], best: x });
    });
    wins.sort(function (a, b) { return b.best.score - a.best.score || a.start - b.start; });
    var top = wins.slice(0, opts.limit || 3).sort(function (a, b) { return a.start - b.start; }).map(function (w) {
      var why = []; w.hours.forEach(function (x) { x.why.forEach(function (r) { if (why.indexOf(r) < 0) why.push(r); }); });
      var warn = []; w.hours.forEach(function (x) { x.warn.forEach(function (r) { if (warn.indexOf(r) < 0) warn.push(r); }); });
      return { start: w.start, end: w.end, hours: w.hours.map(function (x) { return { start: x.m.h.start, end: x.m.h.end, score: x.score }; }), score: Math.round(w.best.score * 10) / 10, strength: w.best.score >= 5 ? 'strong' : w.best.score >= 3.5 ? 'good' : 'fair', why: why.slice(0, 5), warn: warn.slice(0, 2), line: w.best.line };
    });
    return { key: key, name: FIND[key] || C.label.toLowerCase(), windows: top, none: top.length ? null : 'Nothing stands out for ' + (FIND[key] || C.label.toLowerCase()) + ' in the next day or so; any hour you have free will do.' };
  }

  return { findTimes: findTimes, FIND: FIND, evidence: evidence, judge: judge, decide: decide, zodiacalAngles: zodiacalAngles, expression: expression, ANGLE_NAME: ANGLE_NAME, statesAt: statesAt };
})();

// Headless Starswell reading: the same compute and slot rules as the prototype page, returned as plain data.
// Shared by the Scriptable widget and the compass.day page. Needs Sky, RB, DOC, RULES and Engine in scope.
var Starswell = (function () {
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function fmt(d, tz, o) { return d.toLocaleString('en-US', Object.assign({ timeZone: tz }, o)); }
  function clockIn(tz) { return function (d) { return fmt(d, tz, { hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm'); }; }
  function ymd(d, tz) { return fmt(d, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }); }
  function localHour(d, tz) { var m = ((d.getUTCHours() * 60 + d.getUTCMinutes() + Sky.offsetMin(d, tz)) % 1440 + 1440) % 1440; return m / 60; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  function reading(opts) {
    var now = opts.now || new Date(), lat = opts.lat, lon = opts.lon, tz = opts.tz, focus = opts.focus || 'day';
    var wake = opts.wake == null ? 6.5 : opts.wake, sleep = opts.sleep == null ? 22.5 : opts.sleep, log = opts.log || {};
    if (!RB.focuses[focus]) focus = 'day';
    var F = RB.focuses[focus], clock = clockIn(tz), today = ymd(now, tz);
    function awake(d) { var h = localHour(d, tz); return h >= wake && h < sleep; }
    function dayWord(d) { if (ymd(d, tz) === today) return ''; return ymd(d, tz) === ymd(new Date(+now + 864e5), tz) ? 'tomorrow ' : fmt(d, tz, { weekday: 'short' }) + ' '; }
    function when(d) { return dayWord(d) + clock(d); }

    var sky = Sky.scan(lat, lon, tz, now);
    // The lunar timeline is the slow part; reuse it for six hours when a cache is supplied.
    var tl = null, bucket = Math.floor(+now / (6 * 3600e3));
    function revive(x) {
      if (Array.isArray(x)) return x.map(revive);
      if (x && typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { var v = x[k]; o[k] = (k === 't' || k === 'start' || k === 'end') && typeof v === 'string' ? new Date(v) : revive(v); }); return o; }
      return x;
    }
    if (opts.cache) { try { var c = JSON.parse(opts.cache.read() || 'null'); if (c && c.bucket === bucket && c.lat === lat && c.lon === lon) tl = revive(c.tl); } catch (e) { tl = null; } }
    if (!tl) {
      tl = Sky.lunarTimeline(new Date(+now - 2.7 * 864e5), new Date(+now + 2.6 * 864e5));
      if (opts.cache) { try { opts.cache.write(JSON.stringify({ bucket: bucket, lat: lat, lon: lon, tl: tl })); } catch (e) {} }
    }
    var ctx = { clock: clock, dayClock: when, zangles: Engine.zodiacalAngles(sky, lat, lon), standing: Sky.skyAspects(now),
      timeline: tl, mercRx: Sky.mercuryRx(now) };
    var ms = sky.hours.filter(function (h) {
      var live = h.start <= now && h.end > now; return live || awake(new Date((+h.start + +h.end) / 2));
    }).map(function (h) {
      var live = h.start <= now && h.end > now, mid = new Date((+h.start + +h.end) / 2);
      var ev = Engine.evidence(h, mid, ctx);
      return { h: h, live: live, ev: ev, J: Engine.judge(ev), id: +h.start, clock: when };
    });
    function skipFor(m) { var s = {}; Object.keys(log).forEach(function (k) { if (log[k] === 'skip' && k.indexOf(today + '|' + m.id + '|') === 0) s[k.split('|')[2]] = 1; }); return s; }
    ms.forEach(function (m) {
      m.out = Engine.decide(m, focus, { skip: skipFor(m), rot: function (s) { return hash(today + s + m.id); } });
      m.guard = m.J.guards[0] || null;
      m.attend = m.J.attends[0] || null;
    });

    // Slots: now, the next different weather, and an edge (same rules as the page).
    var out = [], cur = ms.filter(function (m) { return m.live; })[0];
    function guardItem(m) {
      var run = ms.filter(function (x) { return x.guard && x.guard.guard.planet === m.guard.guard.planet && x.h.start >= m.h.start; });
      var end = m.h.end; run.forEach(function (x) { if (+x.h.start === +end) end = x.h.end; });
      return { kind: 'guard', m: m, planet: m.guard.guard.planet, until: end, ev: m.guard };
    }
    if (focus === 'edges') {
      var seen = {};
      ms.forEach(function (m) { if (m.guard && !seen[m.guard.guard.planet] && out.length < 2) { seen[m.guard.guard.planet] = 1; out.push(guardItem(m)); } });
      var at = ms.filter(function (m) { return m.attend; })[0];
      if (at) out.push({ kind: 'attend', m: at, planet: at.attend.attend.planet, ev: at.attend });
    } else {
      if (cur && cur.out) out.push({ kind: cur.out.kind, m: cur, o: cur.out });
      var firstCluster = out[0] ? out[0].o.cluster : null;
      var firstId = out[0] ? (out[0].o.act ? out[0].o.act.key : out[0].o.motif || out[0].o.cluster) : null;
      var oneCluster = F.motifs && F.motifs.every(function (k) { return RB.motifs[k].cluster === RB.motifs[F.motifs[0]].cluster; });
      var stEnd = out[0] && out[0].o.state ? +out[0].o.state.end : 0;
      var next = ms.filter(function (m) {
        if (m.live || !m.out) return false;
        if (stEnd && +m.h.start < stEnd) return false;
        if (m.out.cluster !== firstCluster) return true;
        var id = m.out.act ? m.out.act.key : m.out.motif || m.out.cluster;
        return oneCluster && id !== firstId;
      })[0];
      if (next) out.push({ kind: next.out.kind, m: next, o: next.out });
      if (F.kinds.indexOf('guard') >= 0) { var gm = ms.filter(function (m) { return m.guard; })[0]; if (gm) out.push(guardItem(gm)); }
      if (out.length < 3 && F.kinds.indexOf('attend') >= 0) { var am = ms.filter(function (m) { return m.attend; })[0]; if (am) out.push({ kind: 'attend', m: am, planet: am.attend.attend.planet, ev: am.attend }); }
      out = out.slice(0, 3);
    }

    // Plain items.
    var items = out.map(function (it) {
      var m = it.m, o = it.o, x = { kind: it.kind, live: m.live, start: m.h.start, end: m.h.end, hourPlanet: m.h.planet };
      if (it.kind === 'guard') {
        x.label = 'Edges'; x.planet = it.planet; x.end = it.until;
        x.headline = RB.weather.guards[it.planet];
        x.helps = cap(RB.weather.helps[it.planet] || DOC.roads[it.planet].work) + '.';
        x.when = cap((m.live ? 'Now' : when(m.h.start)) + ' until ' + (!m.live && dayWord(it.until) === dayWord(m.h.start) ? clock(it.until) : when(it.until)));
        x.receipts = [it.ev.title + ': ' + it.ev.fact];
      } else if (it.kind === 'attend') {
        x.label = 'Notice'; x.planet = it.planet;
        x.headline = RB.weather.attends[it.planet];
        x.when = m.live ? 'Now' : cap(when(m.h.start));
        x.receipts = [it.ev.title + ': ' + it.ev.fact];
      } else if (it.kind === 'state') {
        x.label = o.state.label; x.state = o.state.key;
        x.headline = o.state.headline;
        x.suits = o.state.sub.replace(/^Suits /, '');
        x.end = o.state.end;
        x.when = cap((m.live ? 'Now' : when(m.h.start)) + ' until ' + (!m.live && dayWord(o.state.end) === dayWord(m.h.start) ? clock(o.state.end) : when(o.state.end)));
        x.receipts = (o.receipts || []).map(function (e) { return e.title + ': ' + e.fact; });
      } else {
        x.label = 'The hour';
        x.headline = o.modeLine;
        x.suits = (o.suits || []).join(', ');
        x.motif = o.motif || o.cluster;
        x.evidence = o.coherence;
        x.state = o.state ? o.state.key : null;
        x.stateLine = o.state ? o.state.label + ' until ' + when(o.state.end) + '. ' + o.state.headline : null;
        x.graced = o.graced ? RB.graced[o.graced.perf.planet] : null;
        x.lean = o.lean ? (o.lean.caution ? 'Watch for ' : 'Lean into ') + o.lean.planet + ' in ' + o.lean.sign + ': ' + o.lean.text + '.' : null;
        x.when = m.live ? 'Now until ' + clock(m.h.end) : cap(when(m.h.start) + ' to ' + clock(m.h.end));
        x.receipts = (o.receipts || []).map(function (e) { return e.title + ': ' + e.fact; });
      }
      x.key = today + '|' + m.id + '|' + (it.kind === 'guard' ? 'guard-' + it.planet : it.kind === 'attend' ? 'attend-' + it.planet : it.kind === 'state' ? 'state-' + o.state.key : o.act ? 'act-' + o.act.key : (o.level === 'motif' ? o.motif : 'cluster-' + o.cluster));
      return x;
    });

    // The day line and the void tag.
    var ruler = sky.dayRuler, moon = sky.moon, tl = ctx.timeline;
    var vNow = tl.voids.filter(function (v) { return v.start <= now && v.end > now; })[0];
    var vNext = tl.voids.filter(function (v) { return v.start > now && +v.start < +now + 18 * 3600e3; })[0];
    var voidTag = vNow ? 'void until ' + when(vNow.end) : vNext ? 'void ' + (dayWord(vNext.start) ? 'tmrw ' : '') + clock(vNext.start) : '';
    var dayLine = ruler + '’s day · Moon in ' + moon.sign + (voidTag ? ' · ' + voidTag : '');

    // Events ahead for notifications: voids, edges, generous windows, heavy and hazy stretches.
    var horizon = +now + 36 * 3600e3, events = [];
    tl.voids.forEach(function (v) {
      if (+v.start > +now && +v.start < horizon) {
        var w = RB.weather.voids[v.sign];
        events.push({ id: 'void-' + +v.start, at: v.start, title: 'The Moon goes void at ' + clock(v.start), body: w.w + ' Until ' + when(v.end) + '. Suits ' + w.s + '.' });
      }
    });
    tl.perfections.forEach(function (p) {
      if (+p.t <= +now || +p.t > horizon) return;
      var hard = /conj|square|oppo/.test(p.aspect);
      if ((p.planet === 'Saturn' || p.planet === 'Neptune') && hard) {
        var W = p.planet === 'Saturn' ? RB.weather.quiet : RB.weather.fog, st = new Date(+p.t - 3 * 3600e3);
        if (+st > +now) events.push({ id: p.planet + '-' + +p.t, at: st, title: (p.planet === 'Saturn' ? 'A heavier stretch until ' : 'A hazy stretch until ') + clock(new Date(+p.t + 3 * 3600e3)), body: W.w + ' Suits ' + W.s + '.' });
      }
      if ((p.planet === 'Jupiter' || p.planet === 'Venus') && (p.aspect === 'conjunction' || p.aspect === 'trine' || p.aspect === 'sextile')) {
        var inVoid = tl.voids.some(function (v) { return p.t >= v.start && p.t < v.end; });
        if (!inVoid) events.push({ id: p.planet + '-' + +p.t, at: new Date(+p.t - 2 * 3600e3), title: 'Opens wide around ' + clock(p.t), body: RB.graced[p.planet] });
      }
    });
    var seenG = {};
    ms.forEach(function (m) {
      if (!m.guard || m.live || seenG[m.guard.guard.planet]) return;
      var prev = ms.filter(function (x) { return +x.h.end === +m.h.start; })[0];
      if (prev && prev.guard && prev.guard.guard.planet === m.guard.guard.planet) return;
      seenG[m.guard.guard.planet] = 1;
      var gi = guardItem(m);
      events.push({ id: 'edge-' + gi.planet + '-' + m.id, at: m.h.start, title: RB.weather.guards[gi.planet].replace(/\.$/, '') + ', until ' + clock(gi.until), body: 'What helps: ' + (RB.weather.helps[gi.planet] || DOC.roads[gi.planet].work) + '.' });
    });
    // An edge from Saturn or Neptune that sits inside its own heavy or hazy stretch is the same news twice.
    events = events.filter(function (e) {
      var m = /^edge-(Saturn|Neptune)-/.exec(e.id); if (!m) return true;
      return !events.some(function (x) { return x.id.indexOf(m[1] + '-') === 0 && Math.abs(x.at - e.at) <= 6 * 3600e3; });
    });
    events = events.filter(function (e) { return awake(e.at); }).sort(function (a, b) { return a.at - b.at; });

    var hours = ms.filter(function (m) { return +m.h.end > +now; }).map(function (m) {
      var o = m.out;
      return { start: m.h.start, planet: m.h.planet, clock: when(m.h.start), live: m.live,
        line: o ? (o.kind === 'state' ? o.state.headline : o.modeLine) : 'Nothing much moving',
        evidence: o && o.coherence ? o.coherence : 0, state: o && o.state ? o.state.key : (m.ev.states.void ? 'void' : ''), guard: m.guard ? m.guard.guard.planet : null };
    });

    return { now: now, tz: tz, focus: focus, focusName: F.name, ruler: ruler, moon: { sign: moon.sign, phase: moon.name },
      dayLine: dayLine, voidNow: vNow ? { sign: vNow.sign, end: vNow.end, w: RB.weather.voids[vNow.sign].w } : null,
      voidNext: vNext ? { sign: vNext.sign, start: vNext.start, end: vNext.end } : null,
      items: items, events: events, hours: hours, clock: clock, when: when,
      find: function (key) {
        var r = Engine.findTimes(ms.filter(function (m) { return +m.h.end > +now; }), key);
        r.windows.forEach(function (w) { w.when = (+w.start <= +now ? 'Now' : cap(when(w.start))) + ' to ' + clock(w.end); });
        return r;
      },
      quiet: items.length === 0 ? 'Nothing much moving; your day, your call.' : null };
  }
  return { reading: reading };
})();

// Starswell plan: the person names one or two things they want to make room for, and how often
// (per day, week or month). We score every waking hour over the next eight days for each one and
// pick the windows to remind them about. No weather lines, no poems: a time, and one reason if asked.
var StarswellPlan = (function () {
  var DAY = 864e5, HORIZON = 8;
  // name: shown in lists. short: in notifications. dfor: "a good day for ___".
  // What someone means by an intention. "Working out" can be fire, endurance or loosening up, and each one
  // asks for different planets. Every option points at an activity already in the shared table (rules.json,
  // which matches Compass's activityCorrespondences), so no new correspondences are invented here.
  // The first option is the default, and matches the intention's own act.
  var FLAVORS = {
    move: [['fire', 'Hard and fiery', 'train-hard'], ['steady', 'Long and steady', 'endurance'], ['easy', 'Loose and easy', 'gentle-movement']],
    meditate: [['soft', 'Soft and open', 'meditate'], ['still', 'Still and solitary', 'retreat'], ['feel', 'Feeling it through', 'journal'], ['release', 'Letting something go', 'release']],
    partner: [['tender', 'Close and tender', 'romantic-time'], ['heat', 'Heat', 'intimacy']],
    focus: [['heads-down', 'Heads-down work', 'deep-work'], ['learning', 'Learning', 'deep-study'], ['big-picture', 'Big-picture thinking', 'strategize']],
    rest: [['soften', 'Sleep and soften', 'deep-rest'], ['alone', 'Alone and quiet', 'retreat']],
    create: [['play', 'Free and playful', 'creative-practice'], ['finish', 'Finishing something', 'finish-polish']],
    connect: [['home', 'Close to home', 'call-family'], ['new', 'Meeting people', 'network'], ['host', 'Having people over', 'host']]
  };
  function actFor(want, flavorOrAct) {
    var G = GOALS[want]; if (!G) return null;
    if (flavorOrAct && ACTS[flavorOrAct]) return flavorOrAct;
    var f = (FLAVORS[want] || []).filter(function (x) { return x[0] === flavorOrAct; })[0];
    return f && ACTS[f[2]] ? f[2] : G.act;
  }
  // step: the smallest first move toward each activity (BJ Fogg: make the behavior easy at the moment of the prompt).
  var GOALS = {
    meditate:  { act: 'meditate',          name: 'Meditation / quiet time', short: 'Meditation', dfor: 'meditation', lead: 10, dur: 20, step: 'sit down and take five slow breaths' },
    move:      { act: 'train-hard',        name: 'Move / exercise',  short: 'Movement',   dfor: 'moving', lead: 45, dur: 60, step: 'put on your gym clothes' },
    walk:      { act: 'gentle-movement',   name: 'Walking or yoga',  short: 'Walking or yoga', dfor: 'walking or yoga', lead: 20, dur: 40, step: 'put your shoes on and step outside' },
    run:       { act: 'endurance',         name: 'Long run or ride', short: 'Long session', dfor: 'going long', lead: 45, dur: 90, step: 'lace up and head to the end of the block' },
    focus:     { act: 'deep-work',         name: 'Deep work',        short: 'Deep work',  dfor: 'deep work', lead: 15, dur: 120, step: 'close every tab but the one you need' },
    write:     { act: 'first-draft',       name: 'Writing',          short: 'Writing',    dfor: 'writing', lead: 15, dur: 90, step: 'write one sentence' },
    create:    { act: 'creative-practice', name: 'Making art',       short: 'Making art', dfor: 'making art', lead: 20, dur: 120, step: 'set out your materials' },
    admin:     { act: 'admin-errands',     name: 'Admin and errands', short: 'Admin',     dfor: 'admin and errands', lead: 10, dur: 60, step: 'open the oldest thing waiting on you' },
    connect:   { act: 'call-family',       name: 'Calling someone',  short: 'Calling someone', dfor: 'calling someone', lead: 10, dur: 30, step: 'send one message' },
    partner:   { act: 'romantic-time',     name: 'Romance',          short: 'Romance',    dfor: 'romance', lead: 60, dur: 120, step: 'put your phone in another room' },
    rest:      { act: 'deep-rest',         name: 'Downtime',         short: 'Downtime',   dfor: 'downtime', lead: 10, dur: 60, step: 'lie down for ten minutes' },
    journal:   { act: 'journal',           name: 'Journaling',       short: 'Journaling', dfor: 'journaling', lead: 10, dur: 20, step: 'write today\'s date and one line' },
    cook:      { act: 'cook',              name: 'Cooking',          short: 'Cooking',    dfor: 'cooking', lead: 30, dur: 60, step: 'pick the recipe' },
    friends:   { act: 'see-friends',       name: 'Time with friends', short: 'Friends',   dfor: 'time with friends', lead: 30, dur: 90, step: 'text one friend and pick a day' }
  };
  function ymd(d, tz) { return d.toLocaleDateString('en-US', { timeZone: tz }); }
  // Waking hours may cross midnight (sleep 25.5 = 1:30 am). Compass's waking.ts rule: take a night owl at their word.
  function awake(lh, wake, sleep) { return sleep > 24 ? (lh >= wake || lh < sleep - 24) : (lh >= wake && lh < sleep); }
  // Compass's approach.ts rule: the last two hours before sleep are wind-down, whatever the planet says.
  // Nothing high-arousal or newly begun lands there.
  var WIND = { move: 1, run: 1, focus: 1, admin: 1 };
  var PUSH = { move: 1, run: 1 };
  function windDown(lh, sleep) { var left = (((sleep - lh) % 24) + 24) % 24; return left > 0 && left <= 2; }
  // The end is exclusive. Sleeping at 23:00 permits a session ending
  // at 23:00. Check inside long sessions too, including clock changes.
  function fitsSession(want, start, end, tz, wake, sleep) {
    var stop = sleep - (WIND[want] ? 2 : 0);
    if (stop <= wake || end <= start) return false;
    for (var at = start; at < end; at += 15 * 60000) {
      if (!awake(localHour(new Date(at), tz), wake, stop)) return false;
    }
    return awake(localHour(new Date(end - 1), tz), wake, stop);
  }
  function localHour(d, tz) { var m = ((d.getUTCHours() * 60 + d.getUTCMinutes() + Sky.offsetMin(d, tz)) % 1440 + 1440) % 1440; return m / 60; }

  // Waking hours with their evidence, for HORIZON days. Scans overlap; keep each hour once.
  function moments(o, cache) {
    var now = o.now, tz = o.tz, wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep;
    var tl = null, bucket = Math.floor(+now / (6 * 3600e3));
    if (cache) { try { var c = JSON.parse(cache.read() || 'null'); if (c && c.bucket === bucket && c.lat === o.lat && c.lon === o.lon) tl = c.tl; } catch (e) {} }
    var revive = function (x) { if (Array.isArray(x)) return x.map(revive); if (x && typeof x === 'object') { var r = {}; Object.keys(x).forEach(function (k) { var v = x[k]; r[k] = (k === 't' || k === 'start' || k === 'end') && typeof v === 'string' ? new Date(v) : revive(v); }); return r; } return x; };
    if (tl) tl = revive(tl); else {
      tl = Sky.lunarTimeline(new Date(+now - 2.7 * DAY), new Date(+now + (HORIZON + 0.5) * DAY), 60);  // hour-level planning: a 60-minute step is plenty
      if (cache) { try { cache.write(JSON.stringify({ bucket: bucket, lat: o.lat, lon: o.lon, tl: tl })); } catch (e) {} }
    }
    var seen = {}, out = [], end = +now + HORIZON * DAY, scansKept = [];
    for (var k = 0; k < HORIZON; k += 2) {
      var at = new Date(+now + k * DAY), sky = Sky.scan(o.lat, o.lon, tz, at); scansKept.push(sky);
      var ctx = { clock: String, dayClock: String, zangles: sky.angles.map(function (a) { return { planet: a.planet, kind: a.kind, at: a.start, sky: a.start, approx: true }; }), standing: Sky.skyAspects(at), timeline: tl, mercRx: Sky.mercuryRx(at) };
      sky.hours.forEach(function (h) {
        if (seen[+h.start] || +h.end <= +now || +h.start > end) return;
        var mid = new Date((+h.start + +h.end) / 2), lh = localHour(mid, tz);
        if (!awake(lh, wake, sleep)) return;
        seen[+h.start] = 1;
        out.push({ h: h, ev: Engine.evidence(h, mid, ctx), out: null });
      });
    }
    out.sort(function (a, b) { return a.h.start - b.h.start; });
    out.tl = tl; out.scans = scansKept;
    return out;
  }

  // How many reminders fit in the next 8 days for "N per day / week / month".
  function quota(g) { var n = Math.max(1, g.times || 1); return g.per === 'day' ? n * HORIZON : g.per === 'month' ? Math.max(1, Math.round(n * HORIZON / 30)) : Math.max(1, Math.round(n * HORIZON / 7)); }

  // One word per planet, for people who want almost no language. The astrology is one tap away.
  var WORD = { Sun: 'Brighten', Moon: 'Feel', Mercury: 'Think', Venus: 'Enjoy', Mars: 'Push', Jupiter: 'Expand', Saturn: 'Focus', Uranus: 'Spark', Neptune: 'Dream', Pluto: 'Deepen' };
  var ANGLE = { rise: { w: 3, say: 'rising' }, mc: { w: 3, say: 'on the Midheaven' }, set: { w: 2.2, say: 'setting' }, ic: { w: 2, say: 'on the IC' } };
  // The planet gives the quality, the angle gives it a direction. Rising: the body, beginning.
  // MC: work in the world, being seen. Setting: meeting someone. IC: home, roots, rest.
  // A draft for Charlie to correct: multipliers on the crossing's weight, per intention.
  var ANGLE_MEANS = { rise: 'the body, beginning', mc: 'work in the world, being seen', set: 'meeting someone', ic: 'home, roots, rest' };
  var FIT = {
    meditate: { rise: 1.0, mc: 0.8, set: 0.9, ic: 1.3 }, move: { rise: 1.25, mc: 1.0, set: 0.8, ic: 0.7 },
    walk: { rise: 1.15, mc: 0.9, set: 1.0, ic: 0.9 }, run: { rise: 1.2, mc: 1.1, set: 0.8, ic: 0.7 },
    focus: { rise: 1.0, mc: 1.3, set: 0.8, ic: 0.8 }, write: { rise: 1.15, mc: 1.15, set: 0.8, ic: 1.0 },
    create: { rise: 1.2, mc: 1.1, set: 0.9, ic: 1.0 }, admin: { rise: 0.9, mc: 1.25, set: 0.9, ic: 0.9 },
    connect: { rise: 0.9, mc: 1.0, set: 1.3, ic: 1.0 }, partner: { rise: 0.9, mc: 0.7, set: 1.35, ic: 1.1 },
    rest: { rise: 0.8, mc: 0.7, set: 1.0, ic: 1.35 }, journal: { rise: 1.0, mc: 0.8, set: 0.9, ic: 1.2 },
    cook: { rise: 0.9, mc: 0.8, set: 1.1, ic: 1.3 }, friends: { rise: 0.9, mc: 1.0, set: 1.3, ic: 1.0 }
  };
  function flavorOf(want, act) { var f = (FLAVORS[want] || []).filter(function (x) { return x[2] === act; })[0]; return f ? { key: f[0], feel: f[1] } : null; }
  // What leads an activity, strongest first: for saying back "for you, quiet time is soft and open, so Neptune and the Moon lead".
  function leadsOf(act) { var P = (ACTS[act] || {}).planets || {}; return Object.keys(P).sort(function (a, b) { return P[b] - P[a]; }).slice(0, 2); }
  function wantOf(act) { var k = Object.keys(GOALS).filter(function (x) { return GOALS[x].act === act; })[0]; return k; }
  var SOFT = { trine: 1, sextile: 1 }, HARD = { square: 1, opposition: 1 };
  var ACTS = {}; RULES.acts.forEach(function (x) { ACTS[x.key] = x; });

  // Crossings first: a planet the activity needs, crossing an angle, is the sharpest marker of a
  // short stretch of time. Lunar aspects, the planetary hour and the rising sign then rank them.
  function crossings(o, act, scans, tl, want) {
    want = want || wantOf(act);
    var A = ACTS[act], P = A.planets || {}, out = [], seen = {}, wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep;
    scans.forEach(function (sky) {
      sky.angles.forEach(function (an) {
        if (!P[an.planet] || !ANGLE[an.kind]) return;
        var t = Sky.zodiacal(an.planet, an.kind, an.start, o.lat, o.lon) || an.start, id = an.planet + an.kind + Math.round(+t / 6e5);
        if (seen[id] || +t < +o.now + 10 * 60000 || +t > +o.now + HORIZON * DAY) return; seen[id] = 1;
        var lh = localHour(t, o.tz); if (!awake(lh, wake, sleep - 0.25)) return;
        if (WIND[want] && windDown(lh, sleep)) return;
        var fit = (FIT[want] || {})[an.kind] || 1;
        var why = [an.planet + ' ' + ANGLE[an.kind].say], score = P[an.planet] * ANGLE[an.kind].w * fit, warn = [];
        // Lunar aspects to the activity's planets within two hours.
        tl.perfections.forEach(function (p) {
          if (!P[p.planet] || Math.abs(p.t - t) > 2 * 3600e3) return;
          var fit = p.aspect === 'conjunction' ? 1 : SOFT[p.aspect] ? (A.aspects === 'effort' ? 0.6 : 1.5) : HARD[p.aspect] ? (A.aspects === 'effort' ? 1.4 : -1) : 0;
          if (!fit) return; score += fit * P[p.planet];
          (fit > 0 ? why : warn).push('Moon ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[p.aspect] || p.aspect) + ' ' + p.planet);
        });
        var h = sky.hours.filter(function (x) { return t >= x.start && t < x.end; })[0];
        // The hour, the rising sign and the Moon's sign back a crossing in proportion to how much its planet leads
        // the activity, so a secondary planet (the Sun for a gym goal) can't outrank the primary one (Mars) on support alone.
        var lead = P[an.planet];
        if (h && (A.hourRulers || []).indexOf(h.planet) >= 0) { score += 1.2 * lead; why.push(h.planet + ' hour'); }
        var asc = Sky.SIGNS[Math.floor(Sky.chartAngles(t, o.lat, o.lon).asc / 30)];
        if (A.signs && A.signs[asc]) { score += 1.2 * lead; why.push(asc + ' rising'); }
        else if (RB.weather.signElement[asc] === A.element) { score += 0.5 * lead; why.push(asc + ' rising'); }
        var moon = Sky.signOf(Sky.positions(t).Moon);
        if (A.signs && A.signs[moon]) { score += 0.8 * lead; why.push('Moon in ' + moon); }
        var v = tl.voids.filter(function (x) { return t >= x.start && t < x.end; })[0];
        if (v) { if (A.voc === 'avoid') { score -= 3; warn.push('void Moon'); } else if (A.voc === 'favor') { score += 0.8; why.push('void Moon'); } }
        out.push({ start: new Date(+t - 5 * 60000), end: new Date(+t + 10 * 60000), at: t, score: score, word: WORD[an.planet], planet: an.planet, angle: an.kind, why: why, warn: warn, kind: 'crossing' });
      });
    });
    return out;
  }

  function plan(o) {
    var tz = o.tz, ms = moments(o, o.cache), goals = (o.goals || []).filter(function (g) { return GOALS[g.want]; }).slice(0, o.max || 2);
    var scans = [], tl = ms.tl;
    for (var k = 0; k < HORIZON; k += 2) scans.push(ms.scans[k / 2]);
    var busy = (o.busy || []).filter(function (b) { return !b.free; }).map(function (b) { return { s: +new Date(b.start), e: +new Date(b.end), title: b.title || 'Busy' }; }).filter(function (b) { return b.e > b.s; });
    return {
      goals: goals.map(function (g) {
        var G = GOALS[g.want], perDay = 3, used = {}, picked = [], act = actFor(g.want, g.act || g.flavor);
        var wk = o.wake == null ? 6.5 : o.wake, sl = o.sleep == null ? 22.5 : o.sleep;
        // What the calendar already holds, for this intention's usual length from the wave's peak. A calendar
        // that wasn't read (no busy list) is not a conflict: nothing clashes.
        var clashOf = function (w) {
          if (w.kind === 'day' || !busy.length) return null;
          var a = +new Date(w.at || w.start), b = a + (G.dur || 30) * 60000;
          return busy.filter(function (e) { return e.s < b && e.e > a; })[0] || null;
        };
        var all = crossings(o, act, scans, tl, g.want), LP = (ACTS[act] || {}).planets || {};
        var cands = all.filter(function (c) { return c.score >= 3; });
        // The rest of the lead planets' crossings: too weak to suggest, but the day chart shows them faintly so a
        // Mars crossing doesn't look forgotten when the angle simply suits the activity less.
        var minor = all.filter(function (c) { return c.score < 3 && (LP[c.planet] || 0) >= 0.8; });
        // Your chart: a natal crossing within twenty minutes of a sky wave makes that wave yours (it climbs and says why);
        // one on its own is a wave of its own.
        if (o.natal) natalCrossings(o, g.want, o.natal, act).forEach(function (nc) {
          var near = cands.filter(function (c) { return Math.abs(+(c.at || c.start) - +nc.at) <= 20 * 60000; }).sort(function (x, y) { return y.score - x.score; })[0];
          if (near) cands[cands.indexOf(near)] = Object.assign({}, near, { score: near.score + 1.5, natal: true, why: near.why.concat(nc.why[0]) });
          else if (nc.score >= 3) cands.push(nc);
        });
        // The Moon meeting one of the activity's own planets is a wave in its own right: a plain, strong few hours
        // of that flavor. Peak at the exact meeting, an hour either side, inside waking hours and outside wind-down.
        (function () {
          var AP = (ACTS[act] || {}).planets || {}, wk = o.wake == null ? 6.5 : o.wake, sl = o.sleep == null ? 22.5 : o.sleep;
          tl.perfections.forEach(function (pf) {
            if (pf.aspect !== 'conjunction' || (AP[pf.planet] || 0) < 0.8) return;
            // The dark of the Moon is no time to push the body, so the New Moon is not a training wave.
            if (pf.planet === 'Sun' && PUSH[g.want]) return;
            var t = new Date(pf.t), lh = localHour(t, tz);
            if (+t < +o.now || !awake(lh, wk, sl) || (WIND[g.want] && windDown(lh, sl))) return;
            cands.push({ start: new Date(+t - 60 * 60000), end: new Date(+t + 60 * 60000), at: t, score: 3.5 + 2 * AP[pf.planet], word: WORD[pf.planet], planet: pf.planet,
              why: ['Moon meets ' + (pf.planet === 'Sun' ? 'the Sun' : pf.planet)], warn: [], kind: 'crossing' });
          });
        })();
        // Fall back to the best planetary hours when crossings are too few.
        var hrs = Engine.findTimes(ms, act, { limit: 999, min: 3 }).windows.map(function (w) {
          var hs = w.hours || [], bi = 0; hs.forEach(function (x, i) { if (x.score > hs[bi].score) bi = i; });
          var hr = ms.filter(function (m) { return hs[bi] && +m.h.start === +hs[bi].start; })[0];
          var why = w.why.map(function (r) { return r.replace(/^(an?|the) /, '').replace(/, which.*$/, ''); }).filter(function (r) { return !/window$|^(waxing|waning) Moon$/.test(r); });
          var hourR = why.map(function (r) { return (r.match(/^(\w+) hour$/) || [])[1]; }).filter(Boolean)[0];
          // The wave wears a planet the activity actually uses. The hour's own ruler only counts when it is one of
          // them (the engine names it "Mars hour" then); otherwise a gym wave in a Mercury hour would show Mercury.
          var AP = (ACTS[act] || {}).planets || {}, own = function (p) { return p && AP[p] ? p : null; };
          var named = why.map(function (r) { return own((r.match(/^(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b(?! hour)/) || [])[1]); }).filter(Boolean)[0];
          var top = Object.keys(AP).sort(function (a, b) { return AP[b] - AP[a]; })[0];
          var pl = hourR || named || own(hr && hr.h.planet) || top;
          // One name per event: "on the Midheaven" everywhere (Charlie, 2026-12-06), not also "on the MC".
          why = why.map(function (r) { return r.replace(/ on the MC$/, ' on the Midheaven').replace(/ on the Descendant$/, ' setting').replace(/ on the Ascendant$/, ' rising').replace(/^Moon conjunction /, 'Moon conjunct '); });
          // The window behind an hour wave can run several hours, so its reasons can name a crossing from another
          // part of it ("Sun setting" on a 6:40 pm wave, an hour after sunset). Keep a planet's angle only when
          // that crossing falls in or beside the hour the wave shows.
          var hS = +(hs[bi] ? hs[bi].start : w.start) - 20 * 60000, hE = +(hs[bi] ? hs[bi].end : w.end) + 20 * 60000;
          why = why.filter(function (r) {
            var m = r.match(/^(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto) (rising|setting|on the Midheaven|on the IC)$/);
            return !m || all.some(function (c) { var t = +new Date(c.at || c.start); return c.planet === m[1] && t >= hS && t <= hE; });
          });
          return { start: hs[bi] ? hs[bi].start : w.start, end: hs[bi] ? hs[bi].end : w.end, score: w.score - 1.5, word: pl ? WORD[pl] : '', planet: pl, why: why, warn: w.warn || [], kind: 'hour' };
        }).map(function (w) {
          // An hour is kept when its middle is waking time, so it can begin before the person is up. Start it
          // at wake instead, and drop it when less than 20 minutes of the hour is left.
          var lhS = localHour(new Date(w.start), tz);
          if (awake(lhS, wk, sl)) return w;
          var s = new Date(+w.start + ((((wk - lhS) % 24) + 24) % 24) * 3600e3);
          return +w.end - +s < 20 * 60000 ? null : Object.assign({}, w, { start: s });
        }).filter(Boolean);
        if (WIND[g.want]) hrs = hrs.filter(function (w) { return !windDown(localHour(new Date((+w.start + +w.end) / 2), tz), sl); });
        if (PUSH[g.want]) hrs = hrs.filter(function (w) { return w.why.indexOf('Moon conjunct Sun') < 0; });
        var prec = g.precision || 'moment', pool = prec === 'hours' ? hrs : cands.concat(hrs);
        // Every good wave, not a quota: up to three a day, at least three hours apart. The target count
        // becomes progress in the app; the top ones are flagged so the app can favor them.
        // Open time first (Compass's election report: calendar-confirmed open, then strength), so a wave the
        // calendar holds can't take the slot of an open one nearby. Held waves still show, labeled.
        var take = function (list) {
          list.slice().sort(function (a, b) { return (clashOf(a) ? 1 : 0) - (clashOf(b) ? 1 : 0) || b.score - a.score || a.start - b.start; }).forEach(function (w) {
            if (picked.length >= 40) return;
            var d = ymd(w.start, tz); if ((used[d] || 0) >= perDay) return;
            if (picked.some(function (p) { return Math.abs(p.start - w.start) < 3 * 3600e3; })) return;
            used[d] = (used[d] || 0) + 1; picked.push(w);
          });
        };
        if (prec === 'day') {
          // A good day: rank days by their best moment plus a little for the runner-up; keep the peak time.
          var byDay = {};
          cands.concat(hrs).forEach(function (w) { var d = ymd(w.start, tz); (byDay[d] = byDay[d] || []).push(w); });
          var days = Object.keys(byDay).map(function (d) {
            var ws = byDay[d].sort(function (a, b) { return b.score - a.score; }), top = ws[0];
            return Object.assign({}, top, { kind: 'day', score: top.score + (ws[1] ? 0.3 * ws[1].score : 0), peak: { start: top.start, end: top.end } });
          });
          perDay = 1; take(days);
        } else take(pool);
        // The strongest few, at most one a day, so "strong" spreads across the week.
        var topIds = [], topDays = {};
        // A planetary hour is present on almost every day (Compass census: 99%), so on its own it can only reinforce.
        // An hour wave is strong only when a lunar contact backs it.
        var establishes = function (w) { return w.kind !== 'hour' || w.why.some(function (r) { return /^Moon (trine|sextile|conjunct|square|opposite)/.test(r); }); };
        // A planet crosses each angle once a day at nearly the same clock time, so one crossing would otherwise be
        // "strong" every day of the week. Two a week per planet and angle; the rest stay as good waves.
        var sameAs = function (w) { return (w.natal ? 'natal ' : '') + w.planet + ' ' + (w.angle || w.kind) + (w.kind === 'hour' ? ' ' + (w.why[0] || '') : ''); }, perSame = {};
        // Strong only where the calendar is open: a strong time the calendar already holds is listed, not promised.
        picked.slice().sort(function (a, b) { return b.score - a.score; }).forEach(function (w) {
          var d = ymd(w.start, tz), k = sameAs(w);
          if (topIds.length < quota(g) && !topDays[d] && establishes(w) && !clashOf(w) && (perSame[k] || 0) < 2) { topDays[d] = 1; perSame[k] = (perSame[k] || 0) + 1; topIds.push(+w.start); }
        });
        picked.sort(function (a, b) { return a.start - b.start; });
        var out = picked.map(function (w) {
          var at = w.at || w.start, sign = w.planet ? Sky.signOf(Sky.positions(new Date(at))[w.planet]) : '';
          var top = topIds.indexOf(+w.start) >= 0, held = clashOf(w);
          return { clash: held ? held.title : null, start: w.start, end: w.end, at: at, kind: w.kind, word: w.word, planet: w.planet, angle: w.angle || null, natal: !!w.natal, sign: sign, top: top, score: Math.round(w.score * 10) / 10, tier: top ? 'strong' : 'supportive', strength: w.score >= 6 ? 'strong' : 'good', reason: (w.natal && w.why[0]) || (w.planet && w.why.filter(function (r) { return r.indexOf(w.planet) === 0; })[0]) || w.why[0] || '', why: w.why, warn: w.warn, peak: w.peak || null };
        });
        var best = out.slice().sort(function (a, b) { return b.score - a.score; })[0] || null;
        // A thin week is an invitation to come at it another way: neighboring activities whose planets are strong.
        var alts = [];
        if (out.filter(function (w) { return +w.end > +o.now; }).length < quota(g)) {
          (NEIGHBORS[g.want] || []).forEach(function (k) {
            var A = GOALS[k], c = crossings(o, A.act, scans, tl).filter(function (x) { return x.score >= 4; }).sort(function (a, b) { return b.score - a.score; })[0];
            if (c) alts.push({ want: k, name: A.name, short: A.short, dfor: A.dfor, start: c.start, end: c.end, word: c.word, planet: c.planet, reason: c.why[0] || '' });
          });
          alts.sort(function (a, b) { return a.start - b.start; });
        }
        return { want: g.want, name: G.name, short: G.short, dfor: G.dfor, lead: G.lead, dur: G.dur, step: G.step, times: g.times, per: g.per, precision: prec, best: best, windows: out, minor: minor.map(function (c) { return { at: c.at, planet: c.planet, angle: c.angle, say: c.why[0] }; }), alts: alts.slice(0, 2), act: act, flavor: flavorOf(g.want, act), spans: spans(tides(o, g.want, HORIZON, o.natal, act), null, null, g.want, act) };
      })
    };
  }

  // ---- Longer waves: whole days and runs of days ----------------------------------------------
  // Cheap day-level conditions that hold for a day or several: the Moon's sign (about 2.5 days),
  // the day's ruler, aspects between the planets the intention needs (these last days), the Moon's
  // aspects that day, and how much of the waking day the Moon is void.
  // Day-level condition of the activity's own planets, ported from Compass's rareWindows.scoreDay: essential
  // dignity first (the biggest driver of a rare day), then retrograde, then how tightly benefics and malefics
  // aspect them, then the Moon's phase where the activity has a preference. Compass's weights, times RARE_K
  // so they sit on this file's day scale.
  var RARE_K = 0.35, CLASSIC = { Sun: 1, Moon: 1, Mercury: 1, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 1 };
  var DIGN = {
    Sun: { dom: ['Leo'], ex: 'Aries', det: ['Aquarius'], fall: 'Libra' }, Moon: { dom: ['Cancer'], ex: 'Taurus', det: ['Capricorn'], fall: 'Scorpio' },
    Mercury: { dom: ['Gemini', 'Virgo'], ex: 'Virgo', det: ['Sagittarius', 'Pisces'], fall: 'Pisces' }, Venus: { dom: ['Taurus', 'Libra'], ex: 'Pisces', det: ['Scorpio', 'Aries'], fall: 'Virgo' },
    Mars: { dom: ['Aries', 'Scorpio'], ex: 'Capricorn', det: ['Libra', 'Taurus'], fall: 'Cancer' }, Jupiter: { dom: ['Sagittarius', 'Pisces'], ex: 'Cancer', det: ['Gemini', 'Virgo'], fall: 'Capricorn' },
    Saturn: { dom: ['Capricorn', 'Aquarius'], ex: 'Libra', det: ['Cancer', 'Leo'], fall: 'Aries' }
  };
  var BENEFIC = { Venus: 1, Jupiter: 1 }, MALEFIC = { Mars: 1, Saturn: 1 };
  var ASPS = [['conjunction', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposition', 180]];
  function rare(A, pos, nxt, add) {
    var P = A.planets || {};
    Object.keys(P).forEach(function (pl) {
      if (!CLASSIC[pl] || pos[pl] == null) return; var w = P[pl] * RARE_K, sg = Sky.signOf(pos[pl]), D = DIGN[pl];
      if (D.dom.indexOf(sg) >= 0) add(pl + ' in ' + sg + ', its own sign', 5 * w);
      else if (D.ex === sg) add(pl + ' exalted in ' + sg, 4.5 * w);
      else if (D.det.indexOf(sg) >= 0) add(pl + ' in detriment in ' + sg, -3.5 * w);
      else if (D.fall === sg) add(pl + ' in fall in ' + sg, -3 * w);
      // Compass's activity modes (from activityCorrespondences.modeOf): the retrograde objection is about beginnings,
      // so it counts in force only for an inception, suits a revision, and leaves everyday doing alone.
      var mode = (typeof MODES !== 'undefined' && MODES[A.key]) || 'execution';
      if (pl !== 'Sun' && pl !== 'Moon' && ((((nxt[pl] - pos[pl]) % 360) + 540) % 360 - 180) < 0) {
        if (mode === 'inception') add(pl + ' retrograde', -2.5 * w); else if (mode === 'revision') add(pl + ' retrograde, which suits going back over things', 1.2 * w);
      }
      if (pl === 'Moon') return;
      Object.keys(pos).forEach(function (o2) {
        if (o2 === pl || o2 === 'Moon') return;
        var sep = Math.abs((((pos[pl] - pos[o2]) % 360) + 540) % 360 - 180), hit = null;
        ASPS.forEach(function (a) { if (Math.abs(sep - a[1]) <= 8) hit = { name: a[0], orb: Math.abs(sep - a[1]) }; });
        if (!hit) return; var tight = Math.max(0, 1 - hit.orb / 8), soft = hit.name === 'trine' || hit.name === 'sextile', hard = hit.name === 'square' || hit.name === 'opposition';
        var say = pl + ' ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[hit.name] || hit.name) + ' ' + o2;
        if (soft && BENEFIC[o2]) { if (tight > 0.4) add(say, 2.6 * w * tight); }
        else if (hit.name === 'conjunction' && BENEFIC[o2]) { if (tight > 0.4) add(say, 2.2 * w * tight); }
        else if (soft && !MALEFIC[o2]) { if (tight > 0.6) add(say, 1.1 * w * tight); }
        else if (hard && MALEFIC[o2]) { if (tight > 0.4) add(say, -2.2 * w * tight); }
      });
    });
    var el = (((pos.Moon - pos.Sun) % 360) + 360) % 360, waxing = el < 180;
    if (A.phase === 'waxing') { if (waxing) add('waxing Moon', 0.8); else add('waning Moon', -0.5); }
    else if (A.phase === 'waning' && !waxing) add('waning Moon', 0.8);
  }
  var SLOW = { Jupiter: 1, Saturn: 1, Uranus: 1, Neptune: 1, Pluto: 1 };
  var DAY_RULER = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  function localMidnightOf(d, tz) { return Sky.localAt(d, tz, 0); }
  function tides(o, want, days, natal, act) {
    var G = GOALS[want] || { act: want }, A = ACTS[actFor(want, act) || G.act]; if (!A) return [];
    var P = A.planets || {}, out = [], m0 = localMidnightOf(o.now, o.tz);
    var tl = Sky.lunarTimeline(new Date(+m0 - DAY), new Date(+m0 + (days + 1) * DAY), 120);
    for (var k = 0; k < days; k++) {
      var mid = new Date(+m0 + k * DAY + 12 * 3600e3), start = localMidnightOf(mid, o.tz), end = localMidnightOf(new Date(+mid + DAY), o.tz);
      var why = [], add = function (r, v) { why.push({ r: r, v: v }); };
      var pos = Sky.positions(mid), moon = Sky.signOf(pos.Moon), nxt = Sky.positions(new Date(+mid + DAY));
      rare(A, pos, nxt, add);
      if (A.signs && A.signs[moon]) add('Moon in ' + moon, 1.5);
      else if (A.element && RB.weather.signElement[moon] === A.element) add('Moon in ' + moon, 0.6);
      var y = Sky.localYMD(mid, o.tz), ruler = DAY_RULER[new Date(Date.UTC(y.y, y.m - 1, y.d)).getUTCDay()];
      if (P[ruler]) add(ruler + '’s day', 0.8 * P[ruler]); else if ((A.hourRulers || []).indexOf(ruler) >= 0) add(ruler + '’s day', 0.5);
      tl.perfections.forEach(function (pf) {
        if (pf.t < start || pf.t >= end || !P[pf.planet]) return;
        var soft = SOFT[pf.aspect], hard = HARD[pf.aspect], v = pf.aspect === 'conjunction' ? 0.7 : soft ? (A.aspects === 'effort' ? 0.4 : 0.8) : hard ? (A.aspects === 'effort' ? 0.6 : -0.5) : 0;
        if (v) add('Moon ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[pf.aspect] || pf.aspect) + ' ' + pf.planet, v * P[pf.planet]);
      });
      var wake = Sky.localAt(start, o.tz, o.wake == null ? 6.5 : o.wake), sleep = Sky.localAt(start, o.tz, o.sleep == null ? 22.5 : o.sleep), voidMs = 0;
      tl.voids.forEach(function (v) { voidMs += Math.max(0, Math.min(+v.end, +sleep) - Math.max(+v.start, +wake)); });
      var frac = voidMs / (+sleep - +wake);
      if (frac > 0.3) { if (A.voc === 'avoid') add('void Moon much of the day', -1.6 * frac); else if (A.voc === 'favor') add('void Moon much of the day', 0.6 * frac); }
      if (natal) Object.keys(P).forEach(function (pl) {
        if (natal[pl] == null) return; var d = Math.abs((((pos.Moon - natal[pl]) % 360) + 540) % 360 - 180);
        if (d < 7) add('Moon over your natal ' + pl, 0.9 * P[pl]);
      });
      // "Moon in Cancer" and "Moon in Cancer, its own sign" are one fact: keep the fuller line.
      why = why.filter(function (x) { return !why.some(function (y) { return y !== x && y.r.length > x.r.length && y.r.indexOf(x.r) === 0; }); });
      why.sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
      var score = why.reduce(function (n, x) { return n + x.v; }, 0);
      out.push({ start: start, end: end, score: Math.round(score * 10) / 10, why: why.filter(function (x) { return x.v > 0; }).map(function (x) { return x.r; }), warn: why.filter(function (x) { return x.v < 0; }).map(function (x) { return x.r; }) });
    }
    return out;
  }
  // Runs of good days become one wave: "Thursday to Saturday". A single day stands alone only when it is clearly strong.
  function planetIn(r) { return (String(r).match(/\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b(?!.*\b(Sun|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b)/) || [])[1]; }
  function spans(days, lo, hi, want, act) {
    // Judged against this intention's own range: the better third of days count, the top tenth stand alone.
    var sc = days.map(function (d) { return d.score; }).sort(function (a, b) { return a - b; }), sc0 = sc, q = function (f) { return sc.length ? sc[Math.min(sc.length - 1, Math.floor(f * sc.length))] : 0; };
    lo = lo == null ? Math.max(1.2, q(0.66)) : lo; hi = hi == null ? Math.max(lo + 0.8, q(0.9)) : hi;
    var out = [], run = [];
    var flush = function () {
      if (run.length >= 2 || (run.length === 1 && run[0].score >= hi)) {
        var tally = {}; run.forEach(function (d) { d.why.forEach(function (r, i) { tally[r] = (tally[r] || 0) + (3 - Math.min(i, 2)); }); });
        var why = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }), pl = planetIn(why[0]) || 'Moon';
        // A run carried by the Moon's sign takes the word of the intention's own planet: Moon in Leo for moving is still Push.
        var AP = want && GOALS[want] && (ACTS[actFor(want, act)] || {}).planets;
        if (AP && (pl === 'Moon' || !AP[pl])) { var mainP = Object.keys(AP).sort(function (a, b) { return AP[b] - AP[a]; })[0]; if (mainP) pl = mainP; }
        var sc = run.reduce(function (n, d) { return n + d.score; }, 0) / run.length;
        var rank = sc0.filter(function (x) { return x <= Math.max.apply(null, run.map(function (d) { return d.score; })); }).length / Math.max(1, sc0.length);
        out.push({ kind: 'span', top: Math.max(1, Math.round((1 - rank) * 100 + 0.5)), start: run[0].start, end: run[run.length - 1].end, days: run.length, score: Math.round(sc * 10) / 10, planet: pl, word: WORD[pl], reason: why[0] || '', why: why.slice(0, 4), tier: sc >= hi ? 'strong' : 'supportive' });
      }
      run = [];
    };
    days.forEach(function (d) { if (d.score >= lo) run.push(d); else flush(); });
    flush();
    return out;
  }

  // ---- One scorer for any moment, shared by Now and the time finder ----------------------------
  // An angle crossing counts within 10 degrees, about 40 minutes of the sky's turning either side (Charlie, 2026-12-08).
  var ORB_MIN = 40;
  function nearness(a, t) { var dt = Math.abs(+a.at - +t) / 60000; return dt <= 10 ? 1 : dt <= ORB_MIN ? 1 - (dt - 10) / (ORB_MIN - 10) : 0; }
  function scoreAt(k, t, ctx, o, pre) {
    pre = pre || {};
    var G = GOALS[k], A = ACTS[actFor(k, (o.acts || {})[k])], P = A.planets || {}, why = [], warn = [], score = 0, lead = null, leadV = 0;
    var pos = pre.pos || Sky.positions(t), moonSign = pre.moonSign || Sky.signOf(pos.Moon);
    var asc = pre.asc || Sky.SIGNS[Math.floor(Sky.chartAngles(t, ctx.lat, ctx.lon).asc / 30)];
    var hour = pre.hour !== undefined ? pre.hour : ctx.hours.filter(function (h) { return t >= h.start && t < h.end; })[0];
    var isVoid = pre.isVoid !== undefined ? pre.isVoid : ctx.tl.voids.some(function (v) { return t >= v.start && t < v.end; });
    ctx.angs.forEach(function (a) {
      var n = nearness(a, t); if (!n || !P[a.planet]) return;
      var v = P[a.planet] * ANGLE[a.kind].w * ((FIT[k] || {})[a.kind] || 1) * n; score += v;
      why.push(a.planet + ' ' + ANGLE[a.kind].say); if (v > leadV) { leadV = v; lead = a.planet; }
    });
    if (hour && (A.hourRulers || []).indexOf(hour.planet) >= 0) { score += 1.2; why.push(hour.planet + ' hour'); if (!lead) lead = hour.planet; }
    else if (hour && P[hour.planet]) { score += 0.8 * P[hour.planet]; why.push(hour.planet + ' hour'); if (!lead) lead = hour.planet; }
    ctx.tl.perfections.forEach(function (p) {
      if (!P[p.planet] || Math.abs(p.t - t) > 2 * 3600e3) return;
      var fit = p.aspect === 'conjunction' ? 1 : SOFT[p.aspect] ? (A.aspects === 'effort' ? 0.6 : 1.5) : HARD[p.aspect] ? (A.aspects === 'effort' ? 1.4 : -1) : 0;
      if (!fit) return; score += fit * P[p.planet];
      (fit > 0 ? why : warn).push('Moon ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[p.aspect] || p.aspect) + ' ' + p.planet);
    });
    if (A.signs && A.signs[moonSign]) { score += 0.8; why.push('Moon in ' + moonSign); }
    if (A.signs && A.signs[asc]) { score += 1; why.push(asc + ' rising'); } else if (A.element && RB.weather.signElement[asc] === A.element) { score += 0.4; why.push(asc + ' rising'); }
    if (isVoid) { if (A.voc === 'avoid') { score -= 2; warn.push('void Moon'); } else if (A.voc === 'favor') { score += 0.8; why.push('void Moon'); } }
    if (WIND[k] && o.sleep != null && windDown(localHour(t, ctx.tz), o.sleep)) { score -= 2.5; warn.push('close to bedtime'); }
    return { want: k, name: G.name, short: G.short, dfor: G.dfor, score: Math.round(score * 10) / 10, planet: lead, word: lead ? WORD[lead] : '', why: why, warn: warn };
  }

  // ---- Find me a time: an activity, how long, and a stretch of the day ------------------------
  // "When this afternoon should I work out, for 45 minutes?" Candidate starts every 5 minutes. The start
  // counts most (start on the wave and keep going), the rest of the session counts a little, and anything
  // that overlaps the calendar, falls outside waking hours or runs into wind-down is left out with a reason.
  function findTime(o) {
    var want = o.want, mins = o.minutes || (GOALS[want] || {}).dur || 45, from = new Date(Math.max(+new Date(o.from), +o.now + 5 * 60000)), to = new Date(o.to);
    var out = { want: want, minutes: mins, from: from, to: to, picks: [], skipped: { busy: 0, asleep: 0 } };
    if (!GOALS[want] || +to - +from < mins * 60000) { out.note = 'too-short'; return out; }
    var lat = o.lat, lon = o.lon, tz = o.tz, angs = [], hours = [], seen = {};
    for (var d = new Date(+from - 80 * 60000); +d < +to + DAY; d = Sky.localAt(d, tz, 24)) {
      var sk = Sky.scan(lat, lon, tz, d);
      sk.angles.forEach(function (a) { if (!ANGLE[a.kind]) return; var at = Sky.zodiacal(a.planet, a.kind, a.start, lat, lon) || a.start, key = a.planet + a.kind + Math.round(+at / 6e5); if (seen[key]) return; seen[key] = 1; angs.push({ planet: a.planet, kind: a.kind, at: at }); });
      sk.hours.forEach(function (h) { if (!hours.some(function (x) { return +x.start === +h.start; })) hours.push(h); });
      if (+d > +to) break;
    }
    var ctx = { angs: angs, hours: hours, tl: Sky.lunarTimeline(new Date(+from - 3 * 3600e3), new Date(+to + 3 * 3600e3), 15), lat: lat, lon: lon, tz: tz };
    var wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep, busy = (o.busy || []).filter(function (b) { return !b.free; }).map(function (b) { return { s: +new Date(b.start), e: +new Date(b.end), title: b.title }; });
    var cands = [], step = (+to - +from > 12 * 3600e3 ? 15 : 5) * 60000, first = Math.ceil(+from / step) * step;
    for (var t0 = first; t0 + mins * 60000 <= +to; t0 += step) {
      var st = new Date(t0), en = t0 + mins * 60000;
      if (!fitsSession(want, t0, en, tz, wake, sleep)) { out.skipped.asleep++; continue; }
      if (busy.some(function (b) { return b.s < en && b.e > t0; })) { out.skipped.busy++; continue; }
      var oo = o.act ? Object.assign({}, o, { acts: (function () { var m = Object.assign({}, o.acts || {}); m[want] = o.act; return m; })() }) : o;
      var s0 = scoreAt(want, st, ctx, oo), rest = 0, n = 0;
      for (var u = t0 + 15 * 60000; u < en; u += 15 * 60000) { rest += scoreAt(want, new Date(u), ctx, oo).score; n++; }
      cands.push({ start: st, end: new Date(en), score: s0.score + (n ? 0.35 * rest / n : 0), at: s0, });
    }
    cands.sort(function (a, b) { return b.score - a.score; });
    cands.forEach(function (c) { if (out.picks.length < 3 && out.picks.every(function (p) { return Math.abs(+p.start - +c.start) >= 40 * 60000; })) out.picks.push(c); });
    out.picks = out.picks.map(function (c) {
      var sc = Math.round(c.score * 10) / 10;
      return { start: c.start, end: c.end, score: sc, tier: sc >= 4 ? 'strong' : sc >= 2 ? 'supportive' : 'open', planet: c.at.planet, word: c.at.word, why: c.at.why, warn: c.at.warn };
    });
    if (!out.picks.length) out.note = out.skipped.busy ? 'busy' : 'asleep';
    else if (out.picks[0].tier === 'open') out.note = 'quiet';
    return out;
  }

  // ---- The Moon meets a planet: the strongest few hours of a given flavor ------------------------
  // A lunar conjunction colors several hours plainly, so it is shown to everyone, whatever they track.
  // The window runs three hours either side of the exact meeting. Activities come from the shared table:
  // those that weigh the met planet at 0.8 or more, strongest first, everyday doing only (no inceptions).
  // Suggestions stay with what an ordinary day can hold: nobody teaches a class or negotiates a raise because the Moon
  // met Mercury, so those never lead a suggestion here (Charlie, 2026-12-08).
  var RARE = { 'teach-present': 1, negotiate: 1, host: 1, publish: 1, 'launch-venture': 1, 'sign-contract': 1, 'define-relationship': 1,
    'hard-conversation': 1, 'settle-debts': 1, intimacy: 1, 'apply-job': 1, 'big-purchase': 1 };
  // Each sign's everyday version, for the New Moon in it.
  var SIGN_DO = {
    Aries: ['starting something small', 'a brisk walk'], Taurus: ['a slow meal', 'time outside'], Gemini: ['writing', 'catching up with someone'],
    Cancer: ['cooking', 'calling home'], Leo: ['making something', 'play'], Virgo: ['tidying up', 'a long walk'],
    Libra: ['seeing friends', 'making your space nicer'], Scorpio: ['journaling', 'letting something go'],
    Sagittarius: ['studying', 'reading something big', 'a long walk outside'], Capricorn: ['planning', 'the work that builds over time'],
    Aquarius: ['a new idea', 'time with your people'], Pisces: ['rest', 'music', 'making art']
  };
  function moonMeetings(o, days) {
    var from = new Date(+o.now - 3 * 3600e3), to = new Date(+o.now + (days || HORIZON) * DAY);
    var tl = Sky.lunarTimeline(from, to, 30), out = [];
    tl.perfections.forEach(function (p) {
      if (p.aspect !== 'conjunction') return;
      var t = new Date(p.t), end = new Date(+t + 3 * 3600e3); if (+end < +o.now) return;
      var acts = RULES.acts.filter(function (a) {
        var mode = (typeof MODES !== 'undefined' && MODES[a.key]) || 'execution';
        return ((a.planets || {})[p.planet] || 0) >= 0.8 && mode !== 'inception' && !RARE[a.key];
      }).sort(function (a, b) { return b.planets[p.planet] - a.planets[p.planet]; }).map(function (a) { return a.key; }).slice(0, 4);
      // The New Moon is the Moon meeting the Sun, the classic time to set an intention. The dark of the Moon is no time
      // to push the body, and the sign says more about an ordinary day than the Sun's activities do (Charlie, 2026-12-08).
      var sign = Sky.signOf(Sky.positions(t).Moon), does = null;
      if (p.planet === 'Sun') { acts = ['set-intention']; does = ['setting an intention'].concat(SIGN_DO[sign] || []); }
      if (!acts.length) return;   // a planet with no activity in the table gets no suggestion rather than an invented one
      out.push({ planet: p.planet, at: t, start: new Date(+t - 3 * 3600e3), end: end, word: WORD[p.planet], newMoon: p.planet === 'Sun', acts: acts, does: does, sign: sign });
    });
    return out;
  }

  // ---- The sky right now: what is this moment good for? ----------------------------------------
  // Scores every intention for one moment, names the moment by its strongest planet, and says what comes next.
  function moment(o) {
    var t = o.at ? new Date(o.at) : o.now, lat = o.lat, lon = o.lon, tz = o.tz;
    var sky = Sky.scan(lat, lon, tz, new Date(+t - 80 * 60000));
    var angs = sky.angles.filter(function (a) { return ANGLE[a.kind]; }).map(function (a) {
      var at = Sky.zodiacal(a.planet, a.kind, a.start, lat, lon) || a.start; return { planet: a.planet, kind: a.kind, at: at };
    });
    var hour = sky.hours.filter(function (h) { return t >= h.start && t < h.end; })[0];
    var tl = Sky.lunarTimeline(new Date(+t - 3 * 3600e3), new Date(+t + 3 * 3600e3), 30);
    var pos = Sky.positions(t), moonSign = Sky.signOf(pos.Moon), asc = Sky.SIGNS[Math.floor(Sky.chartAngles(t, lat, lon).asc / 30)];
    var isVoid = tl.voids.some(function (v) { return t >= v.start && t < v.end; });
    var ctx = { angs: angs, hours: sky.hours, tl: tl, lat: lat, lon: lon, tz: tz };
    var near = function (a) { return nearness(a, t); };
    var keys = o.wants || Object.keys(GOALS);
    var ranked = keys.map(function (k) { return scoreAt(k, t, ctx, o, { pos: pos, moonSign: moonSign, asc: asc, isVoid: isVoid, hour: hour });     }).sort(function (a, b) { return b.score - a.score; });
    // Name the moment by its strongest planet on an angle; failing that, by the hour's ruler.
    var W = { Sun: 1, Moon: 1, Mercury: 0.9, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 0.9, Uranus: 0.7, Neptune: 0.7, Pluto: 0.6 };
    var head = null, hv = 0;
    angs.forEach(function (a) { var v = near(a) * ANGLE[a.kind].w * W[a.planet]; if (v > hv) { hv = v; head = { planet: a.planet, angle: a.kind, at: a.at, say: a.planet + ' ' + ANGLE[a.kind].say } }; });
    if (!head && hour) head = { planet: hour.planet, angle: null, at: null, say: hour.planet + ' hour' };
    var until = head && head.at ? new Date(Math.max(+head.at + ORB_MIN * 60000, +t + 10 * 60000)) : hour ? hour.end : null;
    var next = angs.filter(function (a) { return +a.at > +t + 20 * 60000 && W[a.planet] >= 0.9; }).sort(function (a, b) { return a.at - b.at; })[0] || null;
    if (next) {
      var suits = Object.keys(GOALS).map(function (k) { var P = (ACTS[GOALS[k].act] || {}).planets || {}; return { k: k, v: (P[next.planet] || 0) * ((FIT[k] || {})[next.kind] || 1) }; })
        .filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 2).map(function (x) { return GOALS[x.k].short; });
      next = { planet: next.planet, angle: next.kind, at: next.at, word: WORD[next.planet], say: next.planet + ' ' + ANGLE[next.kind].say, suits: suits };
    }
    return { at: t, head: head, word: head ? WORD[head.planet] : '', until: until, hour: hour ? { planet: hour.planet, end: hour.end } : null,
      moon: { sign: moonSign, isVoid: isVoid, phase: sky.moon && sky.moon.name }, rising: asc, ranked: ranked, next: next };
  }

  // ---- Your chart (Plus): when the degrees of your natal planets cross the angles where you are ----
  function natalPositions(utc) { return Sky.positions(new Date(utc)); }
  var natalCache = {};
  function natalCrossings(o, want, natal, act) {
    var G = GOALS[want], A = ACTS[actFor(want, act)], P = A.planets || {}, out = [], wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep;
    var key = Math.floor(+o.now / 6e5) + ':' + o.lat + ':' + o.lon, ser = natalCache[key];
    if (!ser) { ser = []; for (var m = 0; m <= HORIZON * 144; m++) { var t = new Date(+o.now + m * 6e5), c = Sky.chartAngles(t, o.lat, o.lon); ser.push({ t: t, rise: c.asc, mc: c.mc, set: c.dsc, ic: c.ic }); } natalCache = {}; natalCache[key] = ser; }
    var d = function (x, L) { return (((x - L) % 360) + 540) % 360 - 180; };
    Object.keys(P).forEach(function (pl) {
      var L = natal[pl]; if (L == null) return;
      ['rise', 'mc', 'set', 'ic'].forEach(function (k) {
        for (var i = 1; i < ser.length; i++) {
          var a = d(ser[i - 1][k], L), b = d(ser[i][k], L); if (!(a < 0 && b >= 0 && b - a < 30)) continue;
          var t = new Date(+ser[i - 1].t + 6e5 * (-a / (b - a)));
          var lh = localHour(t, o.tz); if (+t < +o.now + 10 * 60000 || !awake(lh, wake, sleep - 0.25) || (WIND[want] && windDown(lh, sleep))) continue;
          var why = ['Your natal ' + pl + ' ' + ANGLE[k].say], score = P[pl] * ANGLE[k].w * ((FIT[want] || {})[k] || 1) * 0.95;
          var moon = Sky.signOf(Sky.positions(t).Moon); if (A.signs && A.signs[moon]) { score += 0.8; why.push('Moon in ' + moon); }
          out.push({ start: new Date(+t - 5 * 60000), end: new Date(+t + 10 * 60000), at: t, score: score, word: WORD[pl], planet: pl, angle: k, natal: true, why: why, warn: [], kind: 'crossing' });
        }
      });
    });
    return out;
  }
  var NEIGHBORS = { move: ['walk', 'run'], walk: ['move', 'meditate'], run: ['move', 'walk'], meditate: ['rest', 'journal'], rest: ['meditate', 'cook'],
    journal: ['write', 'meditate'], focus: ['write', 'admin'], write: ['journal', 'focus'], create: ['write', 'journal'], admin: ['focus', 'cook'],
    connect: ['friends', 'partner'], partner: ['connect', 'cook'], cook: ['friends', 'connect'], friends: ['connect', 'cook'] };
  // Onboarding in the person's own words: "quiet time to pray" -> meditate. Ranked guesses.
  var MATCH = {
    meditate: 'meditat sit still quiet pray prayer breath breathe calm peace mindful contemplat silence centered center ground',
    move: 'workout work out gym exercis train lift weights strength cardio hiit sweat move moving body fit crossfit boxing',
    walk: 'walk yoga stretch pilates hike gentle mobility tai chi qigong',
    run: 'run running ride cycling bike swim marathon long endurance distance',
    focus: 'focus deep work study code coding project concentrat build research thinking',
    write: 'writ draft essay novel journal pages blog poem poetry book',
    create: 'art paint draw music make create craft design creative practice sing dance photo',
    admin: 'admin errand chore email inbox bills taxes clean organiz paperwork tidy',
    connect: 'call family mom dad parents reach out check in text phone',
    friends: 'friend friends hang out hanging coffee dinner drinks social company crew',
    partner: 'date romance partner love intimacy wife husband girlfriend boyfriend sex',
    rest: 'rest nap sleep downtime recover relax unwind nothing chill',
    journal: 'journal reflect diary notes therapy process',
    cook: 'cook meal bake kitchen food eat'
  };
  function match(text) {
    var toks = String(text || '').toLowerCase().split(/[^a-z]+/).filter(function (x) { return x.length > 2; });
    return Object.keys(MATCH).map(function (k) {
      var n = 0; MATCH[k].split(' ').forEach(function (w) { if (w.length > 2 && toks.some(function (t) { return t.indexOf(w) === 0; })) n += w.length > 4 ? 2 : 1; });
      return { key: k, n: n };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).map(function (x) { return x.key; });
  }
  // "Meditation, working out, and making art" is three intentions in one box, and each is timed by different
  // planets, so read as one it gets the first one's sky for all three. Returns the pieces when the words split on
  // commas, "and", "&", "/", "+" or ";" into parts that each read as a different activity; otherwise [].
  function split(text) {
    var bits = String(text || '').split(/\s*(?:,|;|\/|\+|&|\band\b|\bplus\b)\s*/i).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 1; });
    if (bits.length < 2) return [];
    var seen = {}, out = [];
    for (var i = 0; i < bits.length; i++) {
      var w = match(bits[i])[0]; if (!w) continue;
      if (seen[w]) { out[seen[w] - 1].label += ' and ' + bits[i]; continue; }
      seen[w] = out.push({ label: bits[i], want: w });
    }
    return out.length >= 2 ? out : [];
  }
  // The week's sky for the week view: the Moon changing sign, its quarters, the Sun changing sign, and the exact moments
  // when two planets (not the Moon) make a major aspect. Hourly scan, then the exact time by straight-line interpolation.
  var ASPECTS = [[0, 'conjunct'], [60, 'sextile'], [90, 'square'], [120, 'trine'], [180, 'opposite']];
  var SLOW = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  function skyEvents(o, days) {
    var t0 = +o.now, t1 = t0 + (days || 7) * DAY, out = [], H = 3600e3;
    var sep = function (a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
    var elong = function (q) { return (((q.Moon - q.Sun) % 360) + 360) % 360; };
    var prev = Sky.positions(new Date(t0));
    for (var t = t0 + H; t <= t1; t += H) {
      var q = Sky.positions(new Date(t));
      ['Moon', 'Sun'].forEach(function (b) {
        var s0 = Sky.signOf(prev[b]), s1 = Sky.signOf(q[b]); if (s0 === s1) return;
        var l0 = prev[b], l1 = q[b] < l0 ? q[b] + 360 : q[b], edge = Math.ceil(l0 / 30) * 30;
        out.push({ type: 'ingress', body: b, sign: s1, at: new Date(t - H + H * (edge - l0) / (l1 - l0)) });
      });
      [[90, 'first quarter'], [180, 'full'], [270, 'last quarter']].forEach(function (ph) {
        var e0 = elong(prev), e1 = elong(q); if (e0 < ph[0] && e1 >= ph[0] && e1 - e0 < 30) out.push({ type: 'phase', phase: ph[1], sign: Sky.signOf(q.Moon), at: new Date(t - H + H * (ph[0] - e0) / (e1 - e0)) });
      });
      for (var i = 0; i < SLOW.length; i++) for (var j = i + 1; j < SLOW.length; j++) ASPECTS.forEach(function (as) {
        var a0 = sep(prev[SLOW[i]], prev[SLOW[j]]) - as[0], a1 = sep(q[SLOW[i]], q[SLOW[j]]) - as[0];
        if (a0 !== a1 && (a0 === 0 || a0 * a1 < 0)) out.push({ type: 'aspect', a: SLOW[i], b: SLOW[j], aspect: as[1], at: new Date(t - H + H * Math.abs(a0) / (Math.abs(a0) + Math.abs(a1))) });
      });
      prev = q;
    }
    return out.sort(function (x, y) { return x.at - y.at; });
  }
  return { plan: plan, match: match, split: split, skyEvents: skyEvents, SIGN_DO: SIGN_DO, moment: moment, findTime: findTime, fitsSession: fitsSession, moonMeetings: moonMeetings, FLAVORS: FLAVORS, actFor: actFor, flavorOf: flavorOf, leadsOf: leadsOf, ACTS_PLANETS: function (a) { return (ACTS[a] || {}).planets || {}; }, tides: tides, spans: spans, natalPositions: natalPositions, GOALS: GOALS, WORD: WORD, FIT: FIT, ANGLE_MEANS: ANGLE_MEANS, HORIZON: HORIZON };
})();



// Lock screen tiles: type one of these in Parameter for a tile that shows the best time today.
const LOCK_ACTS = { workout: 'train-hard', run: 'endurance', walk: 'gentle-movement', yoga: 'gentle-movement', work: 'deep-work', write: 'first-draft', errands: 'admin-errands', talk: 'hard-conversation', date: 'first-date', cook: 'cook', nap: 'deep-rest', meditate: 'meditate', launch: 'launch-venture', sign: 'sign-contract', post: 'publish' };
let MODE = 'now';
// Per-widget focus: long-press the widget, Edit Widget, and type a focus in Parameter
// (day, move, rest, still or edges; "nourish" and "stillness" work too). Blank uses SETTINGS.focus.
(function () {
  const p = String((typeof args !== 'undefined' && args.widgetParameter) || '').toLowerCase().trim();
  const alias = { nourish: 'rest', 'nourish & rest': 'rest', stillness: 'still', 'whole day': 'day', edge: 'edges' };
  const k = alias[p] || p;
  if (k && RB.focuses[k]) SETTINGS.focus = k;
  if (k === 'next' || LOCK_ACTS[k]) MODE = k;
})();

const C = { night: new Color('#141A33'), swell: new Color('#26406B'), foam: new Color('#A9C3CF'), brass: new Color('#C9A35B'), star: new Color('#F1E8D6'), dim: new Color('#D9CFBE'), ember: new Color('#E3B9A0') };
const serif = s => new Font('Georgia', s), serifB = s => new Font('Georgia-Bold', s);
const GL = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇' };

function cacheIO() {
  const fm = FileManager.local(), p = fm.joinPath(fm.documentsDirectory(), 'starswell-timeline.json');
  return { read: () => fm.fileExists(p) ? fm.readString(p) : null, write: s => fm.writeString(p, s) };
}

function getReading() {
  return Starswell.reading({ now: new Date(), lat: SETTINGS.lat, lon: SETTINGS.lon, tz: SETTINGS.tz, focus: SETTINGS.focus, wake: SETTINGS.wake, sleep: SETTINGS.sleep, cache: cacheIO() });
}

function txt(stack, s, font, color, lines) { const t = stack.addText(s); t.font = font; t.textColor = color; if (lines) t.lineLimit = lines; t.minimumScaleFactor = 0.8; return t; }
function dayKey(d) { return new Date(d).toLocaleDateString('en-US', { timeZone: SETTINGS.tz }); }
function stamp(R, d) { return (dayKey(d) === dayKey(Date.now()) ? '' : 'Tmrw ') + R.clock(d); }
function short(item, R) {
  if (!item) return '';
  if (item.kind === 'guard') return 'Edges ' + (item.live ? 'now' : stamp(R, item.start));
  return item.live ? 'now' : stamp(R, item.start);
}
function bestTime(R, key, ws) {
  ws = ws || R.find(key).windows; const today = ws.filter(w => !/^tomorrow/i.test(w.when));
  return (today.length ? today : ws).slice().sort((x, y) => y.score - x.score)[0] || null;
}
const tight = s => s.replace(/ (am|pm)/g, '$1');

function nextRefresh(R) {
  const now = Date.now(), cands = [now + 30 * 60000];
  R.hours.forEach(h => { if (+h.start > now) cands.push(+h.start + 60000); });
  R.events.forEach(e => { if (+e.at > now) cands.push(+e.at + 60000); });
  if (R.voidNow) cands.push(+R.voidNow.end + 60000);
  return new Date(Math.min.apply(null, cands));
}

const ASP = { opposition: 'opposite', conjunction: 'with', square: 'square', trine: 'trine', sextile: 'sextile' };
function causes(it) {
  return (it && it.receipts || []).map(x => x.split(':')[0]).filter(h => !/^Moon in |hour$/.test(h))
    .map(h => h.replace(/\b(opposition|conjunction|square|trine|sextile)\b/, m => ASP[m]));
}
const cause = (it, n) => causes(it).slice(0, n || 1).join(' and ');
// Name the planetary hour only when the hour is part of the evidence for this line.
// Name the hour in a label only when nothing stronger explains the line.
const hourOf = it => it && it.hourPlanet && !causes(it).length && (it.receipts || []).some(r => r.indexOf(it.hourPlanet + ' hour') === 0) ? it.hourPlanet + ' hour' : '';
const PL = /Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto/g;
// Two reasons only when they share a planet, so the pair reads as one story.
const whyShort = w => { const r = w.why.filter(x => !/Moon in |waxing|waning|void/.test(x)).map(x => x.replace(/^an? /, '')); if (!r.length) return ''; const p1 = (r[0].match(PL) || []).filter(p => p !== 'Moon'); const two = r.slice(1).find(x => (x.match(PL) || []).some(p => p1.indexOf(p) >= 0)); return two ? r[0] + ', ' + two : r[0]; };
const suitsOf = it => it.suits ? 'Suits ' + it.suits : it.helps ? 'What helps: ' + it.helps.charAt(0).toLowerCase() + it.helps.slice(1) : '';
const capf = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
function todayBest(R, key) {
  const ws = R.find(key).windows, t = ws.filter(w => !/^tomorrow/i.test(w.when));
  return { today: t.slice().sort((x, y) => y.score - x.score)[0] || null, later: ws.find(w => /^tomorrow/i.test(w.when)) || null };
}

function buildWidget(R, family) {
  const w = new ListWidget();
  w.url = 'scriptable:///run/' + encodeURIComponent(Script.name());
  w.refreshAfterDate = nextRefresh(R);
  const now = R.items.find(i => i.live && i.kind !== 'attend' && i.kind !== 'guard') || R.items.find(i => i.live);
  const watch = R.items.find(i => i.live && i !== now && (i.kind === 'attend' || i.kind === 'guard'));
  const next = R.items.find(i => !i.live && i.kind !== 'guard' && i.kind !== 'attend');
  const edge = R.items.find(i => !i.live && i.kind === 'guard');
  const dayCtx = R.dayLine;                                   // "Mars's day · Moon in Sagittarius": true all day
  const nowCtx = now ? ['Now', hourOf(now), now.end ? 'until ' + R.clock(now.end) : ''].filter(Boolean).join(' · ') : 'Now';

  if (family === 'accessoryInline') { w.addText((R.voidNow ? '☽ void · ' : '') + (now ? now.headline.replace(/\.$/, '') : 'A quiet stretch')); return w; }
  if (family === 'accessoryCircular') {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    txt(s, R.voidNow ? '☽○' : '☽', Font.systemFont(16), Color.white()); txt(s, R.moon.sign.slice(0, 3), Font.boldSystemFont(11), Color.white());
    return w;
  }
  if (family === 'accessoryRectangular') {
    const W = Color.white(), hd = s => txt(w, s.toUpperCase(), Font.boldSystemFont(10), W, 1);
    const body = (s, n) => txt(w, s, Font.systemFont(12.5), W, n), foot = s => txt(w, s, Font.systemFont(10.5), W, 1);
    const act = LOCK_ACTS[MODE];
    if (act) {
      const b = todayBest(R, act);
      hd(MODE + ' · rest of today');
      if (!b.today) { body('No clear window left today.', 1); if (b.later) foot('Tmrw ' + tight(b.later.when.replace(/^Tomorrow /, ''))); return w; }
      body(tight(b.today.when) + ' · ' + b.today.strength, 1);
      foot(capf(whyShort(b.today)));
      if (b.later) foot('Tmrw ' + tight(b.later.when.replace(/^Tomorrow /, '')));
      return w;
    }
    const it = MODE === 'next' ? next : now;
    if (!it) { hd(R.moon.sign + ' Moon'); body(R.quiet, 3); return w; }
    hd((MODE === 'next' ? [stamp(R, it.start), hourOf(it)] : ['Now until ' + R.clock(it.end), hourOf(it)]).filter(Boolean).join(' · '));
    body(it.headline, 2);
    if (cause(it)) foot(cause(it));
    if (MODE !== 'next' && next) foot('Then ' + stamp(R, next.start) + ' · ' + next.headline.replace(/\.$/, ''));
    return w;
  }

  w.backgroundColor = R.voidNow ? C.swell : C.night;
  w.setPadding(14, 16, 14, 16);
  const lab = (st, s, col) => txt(st, s.toUpperCase(), Font.semiboldSystemFont(9.5), col || C.brass, 1);

  if (family === 'small') {
    lab(w, R.voidNow ? 'Void Moon · until ' + R.clock(R.voidNow.end) : now ? ['Til ' + R.clock(now.end), hourOf(now)].filter(Boolean).join(' · ') : R.moon.sign + ' Moon', C.foam);
    w.addSpacer();
    txt(w, R.voidNow ? R.voidNow.w : (now ? now.headline : R.quiet), serif(15), C.star, 5);
    w.addSpacer();
    txt(w, now && cause(now) ? cause(now) : dayCtx, Font.systemFont(10), C.dim, 2);
    return w;
  }

  // 1. The day: what holds from morning to night.
  const head = w.addStack(); head.centerAlignContent();
  lab(head, dayCtx, C.foam); head.addSpacer(); lab(head, SETTINGS.city, C.foam);
  if (R.voidNow) { w.addSpacer(2); txt(w, 'Void Moon until ' + R.when(R.voidNow.end), Font.systemFont(10.5), C.foam, 1); }
  w.addSpacer(family === 'large' ? 10 : 6);

  // 2. Now: this planetary hour, and what in the sky is making it feel this way.
  lab(w, nowCtx);
  w.addSpacer(2);
  if (now) {
    txt(w, now.headline, serif(family === 'large' ? 19 : 16), C.star, 2);
    const because = cause(now), suits = suitsOf(now);
    if (family === 'large') {
      if (because) { w.addSpacer(2); txt(w, 'From ' + because, Font.systemFont(10.5), C.foam, 1); }
      if (suits) { w.addSpacer(1); txt(w, suits, Font.systemFont(11), C.dim, 2); }
      if (watch) { w.addSpacer(3); txt(w, (watch.kind === 'guard' ? 'Edges too: ' : 'Also: ') + watch.headline.charAt(0).toLowerCase() + watch.headline.slice(1), Font.systemFont(11), C.ember, 1); }
    } else if (because || suits) { w.addSpacer(2); txt(w, because ? 'From ' + because : suits, Font.systemFont(11), C.dim, 1); }
  } else txt(w, R.quiet, serif(16), C.star, 2);

  w.addSpacer();
  // 3. Next: the following hour, with its own time and cause.
  const row = (it, tag, col) => {
    const r = w.addStack(); r.layoutVertically();
    lab(r, [tag + ' ' + stamp(R, it.start), hourOf(it)].filter(Boolean).join(' · '), col);
    txt(r, it.headline, serif(13.5), C.star, 1);
    if (family === 'large' && cause(it)) txt(r, 'From ' + cause(it), Font.systemFont(10.5), C.foam, 1);
  };
  if (next) row(next, 'Next', C.brass);
  if (edge && family === 'large') { w.addSpacer(6); row(edge, 'Edges', C.ember); }

  // 4. Best times: only windows still ahead today, each with the reason.
  if (family === 'large') {
    w.addSpacer(10);
    lab(w, 'Best times, rest of today', C.foam);
    w.addSpacer(3);
    [['Workout', 'train-hard'], ['Focus', 'deep-work'], ['People', 'call-family'], ['Wind down', 'deep-rest']].forEach(([name, key]) => {
      const b = todayBest(R, key), r = w.addStack(); r.centerAlignContent();
      const n = txt(r, name, Font.semiboldSystemFont(11), C.brass, 1); r.addSpacer(8);
      if (b.today) { txt(r, tight(b.today.when), Font.systemFont(11.5), C.star, 1); r.addSpacer(); txt(r, whyShort(b.today), Font.systemFont(10), C.foam, 1); }
      else { txt(r, 'none left today', Font.systemFont(11.5), C.dim, 1); r.addSpacer(); if (b.later) txt(r, 'tmrw ' + tight(b.later.when.replace(/^Tomorrow /, '')), Font.systemFont(10), C.foam, 1); }
      w.addSpacer(2);
    });
  }
  return w;
}

async function scheduleNotifications(R) {
  if (!SETTINGS.notify) return;
  const pending = await Notification.allPending();
  const ours = pending.filter(n => n.identifier.indexOf('starswell-') === 0);
  const day = d => d.toLocaleDateString('en-US', { timeZone: SETTINGS.tz });
  const counts = {};
  const keep = R.events.filter(e => { const k = day(e.at); counts[k] = (counts[k] || 0) + 1; return counts[k] <= 3; });
  const ids = keep.map(e => 'starswell-' + e.id);
  const stale = ours.filter(n => ids.indexOf(n.identifier) < 0).map(n => n.identifier);
  if (stale.length) Notification.removePending(stale);
  for (const e of keep) {
    const at = new Date(+e.at - 10 * 60000);
    if (+at <= Date.now()) continue;
    const n = new Notification();
    n.identifier = 'starswell-' + e.id; n.threadIdentifier = 'starswell';
    n.title = e.title; n.body = e.body; n.openURL = 'scriptable:///run/' + encodeURIComponent(Script.name());
    n.setTriggerDate(at);
    await n.schedule();
  }
}

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
const FIND_KEYS = ['train-hard', 'endurance', 'gentle-movement', 'deep-work', 'first-draft', 'edit-revise', 'admin-errands', 'hard-conversation', 'first-date', 'romantic-time', 'call-family', 'cook', 'deep-rest', 'meditate', 'publish', 'launch-venture', 'sign-contract'];
function findHTML(R) {
  const opts = FIND_KEYS.map(k => { const f = R.find(k); return { k, name: f.name, html: f.windows.length ? f.windows.map(w => '<li><b>' + esc(w.when) + '</b> <span class="st">' + w.strength + '</span><br>' + (w.line ? '<span class="q">' + esc(w.line) + '</span><br>' : '') + '<span class="why">Why: ' + esc(w.why.join(', ')) + '.' + (w.warn.length ? ' Watch for ' + esc(w.warn.join(', ')) + '.' : '') + '</span></li>').join('') : '<li>' + esc(f.none) + '</li>' }; });
  return '<h3>Find a time for</h3><select id="fa" onchange="document.querySelectorAll(\'.fr\').forEach(e=>e.hidden=e.dataset.k!==this.value)">' + opts.map(o => '<option value="' + o.k + '">' + esc(o.name.charAt(0).toUpperCase() + o.name.slice(1)) + '</option>').join('') + '</select>' +
    opts.map((o, i) => '<ul class="fr" data-k="' + o.k + '"' + (i ? ' hidden' : '') + '>' + o.html + '</ul>').join('');
}
function pageHTML(R) {
  const card = it => '<section class="card ' + it.kind + '"><div class="k">' + esc(it.label) + ' <span>' + esc(it.when) + '</span></div>' +
    (it.stateLine ? '<p class="band">' + esc(it.stateLine) + '</p>' : '') + (it.graced ? '<p class="band g">' + esc(it.graced) + '</p>' : '') +
    '<h2>' + esc(it.headline) + '</h2>' + (it.suits ? '<p><b>Suits</b> ' + esc(it.suits) + '.</p>' : '') + (it.helps ? '<p><b>What helps</b> ' + esc(it.helps) + '</p>' : '') +
    (it.lean ? '<p class="q">' + esc(it.lean) + '</p>' : '') +
    (it.receipts && it.receipts.length ? '<details><summary>Receipts' + (it.evidence ? ', ' + it.evidence + ' kinds of evidence' : '') + '</summary><ul>' + it.receipts.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></details>' : '') + '</section>';
  const hours = R.hours.map(h => '<tr class="' + (h.live ? 'now ' : '') + (h.state || '') + (h.guard ? ' edge' : '') + '"><td>' + esc(h.clock) + '</td><td>' + (GL[h.planet] || '') + '</td><td>' + esc(h.line) + '</td></tr>').join('');
  const ev = R.events.map(e => '<li><b>' + esc(+e.at <= Date.now() ? 'now' : R.when(e.at)) + '</b> ' + esc(e.title) + '</li>').join('');
  return '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    'body{margin:0;background:#141A33;color:#F1E8D6;font:16px/1.45 -apple-system,system-ui;padding:20px 16px 40px}h1{font:600 26px Georgia,serif;margin:0 0 4px}.day{color:#D9CFBE;font-size:14px;margin:0 0 18px}' +
    '.card{background:#1C2547;border-radius:16px;padding:14px 16px;margin:0 0 12px}.card.guard{background:#2A1E28}.k{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#C9A35B;font-weight:600}.guard .k{color:#E3B9A0}.k span{color:#A9C3CF;letter-spacing:0;text-transform:none;font-weight:400;margin-left:6px}' +
    'h2{font:400 21px/1.2 Georgia,serif;margin:6px 0 8px}p{margin:4px 0;color:#D9CFBE;font-size:14.5px}b{color:#C9A35B;font-weight:600}.band{font-size:13px;color:#A9C3CF}.q{font-style:italic}details{margin-top:8px;font-size:13px;color:#A9C3CF}ul{padding-left:18px;margin:6px 0}' +
    'h3{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#A9C3CF;margin:22px 0 8px}table{width:100%;border-collapse:collapse;font-size:13.5px}td{padding:7px 4px;border-top:1px solid #2C3558;vertical-align:top}td:first-child{white-space:nowrap;color:#A9C3CF}tr.now td{color:#F1E8D6;font-weight:600}tr.void td:first-child{border-left:3px solid #A9C3CF}tr.edge td:first-child{border-left:3px solid #E3B9A0}a{color:#C9A35B}select{font:inherit;font-size:16px;padding:10px;border-radius:10px;background:#1C2547;color:#F1E8D6;border:1px solid #2C3558;width:100%}.fr{list-style:none;padding:0}.fr li{border-top:1px solid #2C3558;padding:10px 0;font-size:14.5px}.fr .st{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#C9A35B}.fr .why{color:#A9C3CF;font-size:13px}[hidden]{display:none}' +
    '</style><h1>Starswell</h1><p class="day">' + esc(R.dayLine) + ' · ' + esc(SETTINGS.city) + '</p>' +
    (R.items.length ? R.items.map(card).join('') : '<section class="card"><h2>' + esc(R.quiet) + '</h2></section>') +
    (ev ? '<h3>Coming up</h3><ul>' + ev + '</ul>' : '') + findHTML(R) + '<h3>Hour by hour</h3><table>' + hours + '</table>' +
    '<p style="margin-top:20px"><a href="' + SETTINGS.web + '">Open the full day on the web</a></p>';
}


// ---- Astrowaves: good times for what you want to make room for ----------------------------
// State lives in one local file on the phone. Nothing leaves the device.
const STATE_FILE = 'astrowaves.json', PLAN_FILE = 'astrowaves-plan.json', PLAN_TL = 'astrowaves-timeline.json';
const fmL = FileManager.local(), docPath = n => fmL.joinPath(fmL.documentsDirectory(), n);
function readJSON(n) { try { const p = docPath(n); return fmL.fileExists(p) ? JSON.parse(fmL.readString(p)) : null; } catch (e) { return null; } }
function writeJSON(n, v) { try { fmL.writeString(docPath(n), JSON.stringify(v)); } catch (e) {} }
const GOALS = StarswellPlan.GOALS, WORD = StarswellPlan.WORD;
const GLYPH = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇' };

function loadState() {
  let s = readJSON(STATE_FILE);
  if (!s) {
    const old = readJSON('starswell-goals.json');   // carry over picks from the earlier build
    s = { goals: (old || []).map(g => Object.assign({ mode: 'best' }, g)), scheduled: {}, pinged: {}, done: [], busy: [], morning: true };
  }
  s.goals = s.goals || []; s.scheduled = s.scheduled || {}; s.pinged = s.pinged || {}; s.done = s.done || []; s.busy = s.busy || [];
  if (s.morning == null) s.morning = true;
  return s;
}
let ST = loadState();
const save = () => writeJSON(STATE_FILE, ST);
function applyLocation() { if (ST.loc) { SETTINGS.lat = ST.loc.lat; SETTINGS.lon = ST.loc.lon; SETTINGS.tz = ST.loc.tz; SETTINGS.city = ST.loc.city || SETTINGS.city; } }
applyLocation();
if (ST.wake != null) SETTINGS.wake = ST.wake;
if (ST.sleep != null) SETTINGS.sleep = ST.sleep;

async function refreshLocation() {
  try {
    Location.setAccuracyToThreeKilometers();
    const l = await Location.current();
    let city = SETTINGS.city;
    try { const g = await Location.reverseGeocode(l.latitude, l.longitude); if (g && g[0]) city = g[0].locality || g[0].subAdministrativeArea || city; } catch (e) {}
    ST.loc = { lat: Math.round(l.latitude * 100) / 100, lon: Math.round(l.longitude * 100) / 100, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || SETTINGS.tz, city, at: Date.now() };
    save(); applyLocation();
  } catch (e) { console.log('location: ' + e); }
}

// Busy times from the phone's calendar for the next eight days, so waves that clash can say so.
async function refreshBusy() {
  try {
    const from = new Date(), to = new Date(Date.now() + 8 * 864e5);
    const evs = await CalendarEvent.between(from, to);
    ST.busy = evs.filter(e => !e.isAllDay && String(e.notes || '').indexOf('Astrowaves') < 0)
      // An event marked free or tentative doesn't hold a wave.
      .filter(e => e.availability !== 'free' && e.availability !== 'tentative')
      .map(e => ({ t: e.title, s: +e.startDate, e: +e.endDate })).slice(0, 300);
    save();
  } catch (e) { console.log('calendar: ' + e); }
}
const clashOf = w => (ST.busy.find(b => b.s < +w.end && b.e > +w.start) || {}).t || '';

function loadPlan(allowCompute) {
  const goals = ST.goals.map(g => ({ want: g.want, act: StarswellPlan.actFor(g.want, g.flavor), times: g.times, per: g.per, precision: g.precision }));
  // Busy times shape which waves are strong, so a changed calendar means a fresh plan.
  const busy = ST.busy.map(b => ({ title: b.t, start: b.s, end: b.e }));
  const sig = JSON.stringify(goals) + SETTINGS.lat + SETTINGS.lon + SETTINGS.wake + SETTINGS.sleep + JSON.stringify(ST.busy);
  const c = readJSON(PLAN_FILE), fresh = c && c.sig === sig && Date.now() - c.made < 12 * 3600e3;
  if (c && (fresh || !allowCompute)) return revivePlan(c.plan);
  if (!allowCompute || !goals.length) return null;
  const tlIO = { read: () => { const p = docPath(PLAN_TL); return fmL.fileExists(p) ? fmL.readString(p) : null; }, write: s => fmL.writeString(docPath(PLAN_TL), s) };
  const plan = StarswellPlan.plan({ now: new Date(), lat: SETTINGS.lat, lon: SETTINGS.lon, tz: SETTINGS.tz, wake: SETTINGS.wake, sleep: SETTINGS.sleep, goals, busy, cache: tlIO });
  writeJSON(PLAN_FILE, { sig, made: Date.now(), plan });
  return plan;
}
function revivePlan(p) {
  p.goals.forEach(g => { (g.spans || []).forEach(w => { w.start = new Date(w.start); w.end = new Date(w.end); }); g.windows.forEach(w => { w.start = new Date(w.start); w.end = new Date(w.end); if (w.peak) { w.peak.start = new Date(w.peak.start); w.peak.end = new Date(w.peak.end); } }); if (g.best) { g.best.start = new Date(g.best.start); g.best.end = new Date(g.best.end); } (g.alts || []).forEach(a => { a.start = new Date(a.start); a.end = new Date(a.end); }); });
  return p;
}
// The person's own setup rides on top of the plan: their label, their word, their ping mode.
function mine(g) { const s = ST.goals.find(x => x.want === g.want) || {}; return Object.assign({}, g, { label: s.label || g.short, word: s.word || '', mode: s.mode || 'best', times: s.times || g.times, per: s.per || g.per }); }
const wid = (g, w) => g.want + ':' + (+w.start);
function upcoming(g) { const now = Date.now(); return g.windows.filter(w => +w.end > now); }

// ---- words and times ----
const clk = d => new Date(d).toLocaleTimeString('en-US', { timeZone: SETTINGS.tz, hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm');
const dkey = x => new Date(x).toLocaleDateString('en-US', { timeZone: SETTINGS.tz });
function dayWord(d) {
  if (dkey(d) === dkey(Date.now())) return 'Today';
  if (dkey(d) === dkey(Date.now() + 864e5)) return 'Tomorrow';
  return new Date(d).toLocaleDateString('en-US', { timeZone: SETTINGS.tz, weekday: 'short' });
}
const dayLong = d => dkey(d) === dkey(Date.now()) ? 'Today' : dkey(d) === dkey(Date.now() + 864e5) ? 'Tomorrow' : new Date(d).toLocaleDateString('en-US', { timeZone: SETTINGS.tz, weekday: 'long' });
const range = (a, b) => { const x = clk(a), y = clk(b); return (x.slice(-2) === y.slice(-2) ? x.slice(0, -3) : x) + ' to ' + y; };
const wStart = w => w.kind === 'day' && w.peak ? w.peak.start : w.start, wEnd = w => w.kind === 'day' && w.peak ? w.peak.end : w.end;
const span = w => w.kind === 'day' ? dayWord(w.start) + ', especially ' + clk(wStart(w))
  : +w.start <= Date.now() ? 'Now to ' + clk(w.end) : dayWord(w.start) + ' ' + range(w.start, w.end);
const shortSpan = w => w.kind === 'day' ? dayWord(w.start) + ' · ' + clk(wStart(w)) : (+w.start <= Date.now() ? 'Now' : dayWord(w.start) + ' ' + clk(w.start));
// The keyword: the person's own word if they gave one, else the planet's; the planet's sign beside it.
const wordOf = (g, w) => g.word || w.word || '';
// The planet's glyph beside the keyword, in text style rather than emoji.
const signOf = w => w.planet && GLYPH[w.planet] ? GLYPH[w.planet] + '\uFE0E' : '';
const reasonText = w => w.reason || '';
const tagline = (g, w) => (wordOf(g, w) ? wordOf(g, w) + ': ' : '') + (reasonText(w) ? reasonText(w) + ', ' : '') + range(wStart(w), wEnd(w));
const perWord = g => g.per === 'any' ? 'when it fits' : g.per === 'day' && g.times >= 3 ? 'several a day' : g.times + (g.per === 'day' ? ' a day' : g.per === 'month' ? ' a month' : ' a week');

// Progress this period: weeks start on Monday.
function periodStart(per) {
  const off = Sky.offsetMin(new Date(), SETTINGS.tz) * 60000, local = new Date(Date.now() + off);
  local.setUTCHours(0, 0, 0, 0);
  if (per === 'week') local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
  if (per === 'month') local.setUTCDate(1);
  return +local - off;
}
const doneIn = g => ST.done.filter(d => d.want === g.want && d.at >= periodStart(g.per === 'any' ? 'week' : g.per));

// ---- pings ----
function wantsPing(g, w) {
  const id = wid(g, w);
  if (ST.scheduled[id] || ST.pinged[id]) return true;
  // gentle: the strongest waves only, at most one unasked-for ping a day. saved: only what they asked for.
  const m = ST.ping || (g.mode === 'all' ? 'all' : g.mode === 'off' ? 'saved' : 'gentle');
  // Unasked-for reminders never go out for a wave the calendar already holds.
  if (clashOf(w)) return false;
  return m === 'all' || (m === 'gentle' && w.top);
}
const atHour = (d, h) => { const off = Sky.offsetMin(new Date(d), SETTINGS.tz) * 60000, mid = Math.floor((+d + off) / 864e5) * 864e5; return new Date(mid + h * 3600e3 - off); };
function nudges(g, w) {
  if (w.kind === 'day') return [
    { key: 'eve', when: atHour(+w.start - 864e5, 20), title: 'Tomorrow is a good day for ' + g.label.toLowerCase(), body: 'Especially around ' + clk(wStart(w)) + '. ' + tagline(g, w) },
    { key: 'am', when: atHour(w.start, Math.max(7, SETTINGS.wake + 0.5)), title: 'Today is a good day for ' + g.label.toLowerCase(), body: 'Especially around ' + clk(wStart(w)) + '. ' + tagline(g, w) }];
  // Lead time fits the activity: ten minutes to sit, closer to an hour to get to the gym.
  const lead = g.lead || (w.kind === 'crossing' ? 10 : 20), when = w.kind === 'crossing' && w.at ? +new Date(w.at) - 5 * 60000 : +w.start;
  return [{ key: 'pre', when: new Date(when - lead * 60000), title: g.label + ' in ' + (lead >= 60 ? (lead / 60) + (lead > 60 ? ' hours' : ' hour') : lead + ' minutes'), body: tagline(g, w) + (GOALS[g.want] && GOALS[g.want].step ? '. To start, ' + GOALS[g.want].step + '.' : '') }];
}
async function scheduleNotifications(plan) {
  const pending = await Notification.allPending();
  const ours = pending.filter(n => n.identifier.indexOf('starswell-') === 0 || n.identifier.indexOf('aw-') === 0);
  const want = [], goals = plan.goals.map(mine);
  const asked = (g, w) => !!(ST.scheduled[wid(g, w)] || ST.pinged[wid(g, w)]);
  goals.forEach(g => upcoming(g).filter(w => wantsPing(g, w)).forEach(w => nudges(g, w).forEach(n => {
    if (+n.when > Date.now()) want.push(Object.assign({ id: 'aw-' + wid(g, w) + '-' + n.key, asked: asked(g, w), score: w.score || 0 }, n));
  })));
  if ((ST.ping || 'gentle') === 'gentle') {
    // Keep only the strongest unasked-for ping each day.
    const best = {};
    want.forEach(x => { if (x.asked) return; const d = dkey(x.when); if (!best[d] || x.score > best[d].score) best[d] = x; });
    for (let i = want.length - 1; i >= 0; i--) if (!want[i].asked && best[dkey(want[i].when)] !== want[i]) want.splice(i, 1);
  }
  (ST.extra || []).filter(x => x.when > Date.now() && !want.some(y => y.id === x.id)).forEach(x => want.push({ id: x.id, when: new Date(x.when), title: x.title, body: x.body }));
  if (ST.morning) {
    for (let d = 0; d < 7; d++) {
      const at = atHour(Date.now() + d * 864e5, Math.max(7, SETTINGS.wake + 1));
      if (+at <= Date.now()) continue;
      const items = [];
      goals.forEach(g => g.windows.filter(w => dkey(w.start) === dkey(at) && w.kind !== 'day').forEach(w => items.push({ g, w })));
      if (!items.length) continue;
      items.sort((a, b) => a.w.start - b.w.start);
      want.push({ id: 'aw-sum-' + dkey(at).replace(/\D/g, ''), when: at, title: 'Today’s waves', body: items.slice(0, 4).map(x => x.g.label + ' ' + clk(x.w.start) + (wordOf(x.g, x.w) ? ' · ' + wordOf(x.g, x.w) : '')).join('\n') });
    }
  }
  // A rare day gets its own morning note: the top 2% of the next four months, at the crest of its stretch.
  // Compass's RareMomentBanner rule fires about fourteen days a year, which is what makes it worth a ping.
  rareDays().forEach(r => {
    const at = atHour(r.day, Math.max(7, SETTINGS.wake + 0.5)); if (+at <= Date.now()) return;
    const g = goals.find(x => x.want === r.want); if (!g) return;
    want.push({ id: 'aw-rare-' + r.want + '-' + dkey(at).replace(/\D/g, ''), when: at, title: (dkey(at) === dkey(Date.now()) ? 'Today' : 'This day') + ' is one of the good ones for ' + g.label.toLowerCase(), body: r.why.slice(0, 2).join(', ') + '. It ranks in the top ' + r.top + '% of the next four months.' });
  });
  want.sort((a, b) => a.when - b.when);
  const keep = want.slice(0, 50), ids = keep.map(x => x.id);
  const stale = ours.filter(n => ids.indexOf(n.identifier) < 0).map(n => n.identifier);
  if (stale.length) Notification.removePending(stale);
  const have = ours.map(n => n.identifier);
  for (const x of keep) {
    if (have.indexOf(x.id) >= 0) continue;
    const n = new Notification();
    n.identifier = x.id; n.threadIdentifier = 'astrowaves';
    n.title = x.title; n.body = x.body;
    n.openURL = 'scriptable:///run/' + encodeURIComponent(Script.name());
    n.setTriggerDate(x.when);
    await n.schedule();
  }
}

const RARE_FILE = 'astrowaves-rare.json';
function rareDays() {
  const key = dkey(Date.now()) + ST.goals.map(g => g.want).join(',') + SETTINGS.lat;
  const c = readJSON(RARE_FILE); if (c && c.key === key) return c.list.map(x => Object.assign(x, { day: new Date(x.day) }));
  if (!config.runsInApp) return [];   // a widget run has no time to spare for a four-month scan
  const o = { now: new Date(Date.now() - 864e5), lat: SETTINGS.lat, lon: SETTINGS.lon, tz: SETTINGS.tz, wake: SETTINGS.wake, sleep: SETTINGS.sleep };
  const list = [];
  ST.goals.forEach(g => {
    try {
      const days = StarswellPlan.tides(o, g.want, 122, null, StarswellPlan.actFor(g.want, g.flavor)), sorted = days.map(d => d.score).sort((a, b) => a - b);
      [1, 2].forEach(i => {
        const d = days[i], rank = sorted.filter(x => x <= d.score).length / sorted.length, top = Math.max(1, Math.round((1 - rank) * 100 + 0.5));
        if (top <= 2 && d.score > 0 && d.score >= days[i - 1].score && d.score >= days[i + 1].score) list.push({ want: g.want, day: new Date(+d.start + 12 * 3600e3), top, why: d.why });
      });
    } catch (e) { console.log('rare: ' + e); }
  });
  writeJSON(RARE_FILE, { key, list });
  return list;
}

// ---- actions from the app screen ----
function findWave(plan, id) { for (const g0 of plan.goals) { const g = mine(g0); for (const w of g.windows) if (wid(g, w) === id) return { g, w }; } return null; }
async function addToCalendar(plan, id) {
  const x = findWave(plan, id); if (!x) return;
  const ev = new CalendarEvent();
  ev.title = x.g.label;
  ev.startDate = new Date(wStart(x.w)); ev.endDate = new Date(wEnd(x.w));
  ev.notes = 'Astrowaves · ' + tagline(x.g, x.w);
  try { ev.calendar = await Calendar.defaultForEvents(); } catch (e) {}
  await ev.save();
  ST.scheduled[id] = ev.identifier || true; save();
}
function logDone(plan, want, id) {
  const now = Date.now(), g = plan && plan.goals.find(x => x.want === want);
  const onWave = !!(g && g.windows.some(w => +w.start - 15 * 60000 <= now && now <= +w.end + 15 * 60000));
  ST.done.push({ want, at: now, onWave, wave: id || null }); save();
}
async function act(plan, url) {
  const q = {}; String(url).split('?')[1].split('&').forEach(kv => { const i = kv.indexOf('='); q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
  if (q.a === 'cal') await addToCalendar(plan, q.id);
  if (q.a === 'ping') { if (ST.pinged[q.id]) delete ST.pinged[q.id]; else ST.pinged[q.id] = 1; save(); }
  if (q.a === 'done') logDone(plan, q.want, q.id);
  if (q.a === 'undo') { const i = ST.done.map(d => d.want).lastIndexOf(q.want); if (i >= 0) { ST.done.splice(i, 1); save(); } }
  if (q.a === 'mode') { const s = ST.goals.find(x => x.want === q.want); if (s) { s.mode = q.m; save(); } }
  if (q.a === 'morning') { ST.morning = !ST.morning; save(); }
  try { await scheduleNotifications(plan); } catch (e) { console.log('notifications: ' + e); }
}

// ---- the shared interface: the same screens as compass.day/waves, with the phone doing calendar and pings ----
const UI_FILE = 'astrowaves-ui.html', UI_CORE = 'astrowaves-ui-core.js', UI_BASE = 'https://compass.day/waves/';
async function fetchCached(url, file, test) {
  const p = docPath(file), have = fmL.fileExists(p), age = have ? Date.now() - fmL.modificationDate(p) : 1e12;
  if (age > 6 * 3600e3) { try { const r = new Request(url); r.timeoutInterval = 8; const t = await r.loadString(); if (test(t)) { fmL.writeString(p, t); return t; } } catch (e) { console.log('ui fetch: ' + e); } }
  return have ? fmL.readString(p) : null;
}
async function coastUI() {
  const html = await fetchCached(UI_BASE, UI_FILE, t => t.indexOf('AW_HOST') > 0);
  const core = await fetchCached(UI_BASE + 'core.js', UI_CORE, t => t.indexOf('StarswellPlan') > 0 && t.indexOf('moment') > 0);
  if (!html || !core) return null;
  const host = { state: webState(), busy: ST.busy.map(b => ({ title: b.t, start: b.s, end: b.e })), phone: true };
  return html.replace('<script src="./core.js"></script>', '<script>window.AW_HOST=' + JSON.stringify(host).replace(/</g, '\\u003c') + ';</script><script>' + core + '</script>');
}
// The interface keeps its own shape of state; the phone keeps its file. These two translate.
function webState() {
  const w = ST.web || {};
  return Object.assign({ look: 'sun', glyphs: true, words: {}, plus: true, freeView: false, birth: null }, w, {
    v: 1, goals: ST.goals.map(g => ({ want: g.want, flavor: g.flavor || null, label: g.label, times: g.times || 3, per: g.per || 'week', precision: g.precision })),
    loc: ST.loc ? { lat: ST.loc.lat, lon: ST.loc.lon, tz: ST.loc.tz, city: ST.loc.city } : null,
    wake: SETTINGS.wake, sleep: SETTINGS.sleep, ping: ST.ping || 'gentle',
    done: ST.done.map(d => ({ want: d.want, label: d.label, at: new Date(d.at).toISOString(), how: d.how || (d.onWave ? 'caught' : 'other'), wave: d.wave || null, planet: d.planet || null, word: d.word || null })),
    saved: Object.keys(ST.scheduled).concat(Object.keys(ST.pinged)),
    onboarded: !!(w.onboarded || ST.goals.length)
  });
}
function fromWeb(S) {
  ST.goals = (S.goals || []).map(g => Object.assign({}, ST.goals.find(x => x.want === g.want) || {}, { want: g.want, flavor: g.flavor || null, label: g.label, times: g.times, per: g.per, precision: g.precision }));
  if (S.loc && (!ST.loc || S.loc.lat !== ST.loc.lat || S.loc.lon !== ST.loc.lon)) { ST.loc = Object.assign({}, S.loc, { at: Date.now(), manual: true }); applyLocation(); }
  ST.wake = S.wake; ST.sleep = S.sleep; SETTINGS.wake = S.wake; SETTINGS.sleep = S.sleep;
  ST.ping = S.ping || 'gentle';
  ST.done = (S.done || []).map(d => ({ want: d.want, label: d.label, at: +new Date(d.at), how: d.how, onWave: d.how === 'caught', wave: d.wave, planet: d.planet, word: d.word }));
  ST.web = { look: S.look, glyphs: S.glyphs, words: S.words, plus: S.plus, freeView: S.freeView, birth: S.birth, onboarded: S.onboarded };
  save();
}
async function hostAct(url) {
  const q = {}; String(url).split('?')[1].split('&').forEach(kv => { const i = kv.indexOf('='); q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
  const d = q.d ? JSON.parse(q.d) : {};
  if (q.a === 'save') fromWeb(d);
  if (q.a === 'cal') {
    const ev = new CalendarEvent(); ev.title = d.title; ev.startDate = new Date(d.start);
    ev.endDate = d.allDay ? new Date(d.end) : new Date(+new Date(d.start) + (d.mins || 30) * 60000); ev.isAllDay = !!d.allDay;
    ev.notes = d.notes || 'Astrowaves';
    try { ev.calendar = await Calendar.defaultForEvents(); } catch (e) {}
    await ev.save();
  }
  if (q.a === 'ping') {
    ST.pinged[d.id] = 1;
    const lead = d.lead || 10, when = +new Date(d.at) - 5 * 60000 - lead * 60000;
    ST.extra = (ST.extra || []).filter(x => x.when > Date.now() && x.id !== 'aw-' + d.id + '-pre');
    ST.extra.push({ id: 'aw-' + d.id + '-pre', when, title: d.title + ' in ' + (lead >= 60 ? (lead / 60) + (lead > 60 ? ' hours' : ' hour') : lead + ' minutes'), body: (d.word ? d.word + ': ' : '') + (d.reason || '') });
    save();
  }
  if (q.a === 'export') { await ShareSheet.present([d.text]); return; }
  const plan = loadPlan(true);
  if (plan) { try { await scheduleNotifications(plan); } catch (e) { console.log('notifications: ' + e); } }
}

// ---- onboarding: in their own words ----
async function editGoals() {
  const goals = [], prompts = [
    ['What do you want help making time for?', 'Describe something you’re excited to do, in your own words.', 'getting to the gym'],,
    ['And something you keep putting off?', 'This one is optional, and again in your own words.', 'getting to the gym']];
  for (let i = 0; i < 2; i++) {
    const a = new Alert(); a.title = prompts[i][0]; a.message = prompts[i][1];
    a.addTextField(prompts[i][2], '');
    a.addAction('Next'); a.addAction('Pick from a list'); a.addCancelAction(i === 0 ? 'Cancel' : 'Skip');
    const r = await a.present();
    if (r < 0) break;
    const said = r === 0 ? a.textFieldValue(0).trim() : '';
    let key = null;
    const guesses = said ? StarswellPlan.match(said).filter(k => !goals.some(g => g.want === k)) : [];
    if (guesses.length) {
      const b = new Alert(); b.title = 'Sounds like ' + GOALS[guesses[0]].name.toLowerCase() + '.';
      b.message = 'We’ll time it with the planets that suit it.';
      guesses.slice(0, 3).forEach(k => b.addAction(GOALS[k].name));
      b.addAction('Something else');
      const p = await b.presentSheet();
      if (p >= 0 && p < Math.min(3, guesses.length)) key = guesses[p];
    }
    if (!key) {
      const c = new Alert(); c.title = said ? 'Which is closest?' : 'Pick one';
      const keys = Object.keys(GOALS).filter(k => !goals.some(g => g.want === k));
      keys.forEach(k => c.addAction(GOALS[k].name)); c.addCancelAction('Cancel');
      const p = await c.presentSheet(); if (p < 0) break; key = keys[p];
    }
    const d = new Alert(); d.title = 'Your words';
    d.message = 'What should we call it, and is there a word for how you want it to feel? We’ll show these instead of ours.';
    const defLabel = said ? (said.charAt(0).toUpperCase() + said.slice(1)).slice(0, 28) : GOALS[key].short;
    d.addTextField('Name', defLabel); d.addTextField('A feeling word (optional), like Stillness', '');
    d.addAction('Save');
    await d.present();
    const label = d.textFieldValue(0).trim() || defLabel, word = d.textFieldValue(1).trim();
    const e = new Alert(); e.title = 'How often, for ' + label.toLowerCase() + '?';
    const opts = [[3, 'day'], [1, 'day'], [2, 'day'], [2, 'week'], [3, 'week'], [4, 'week'], [5, 'week'], [2, 'month'], [4, 'month']];
    opts.forEach(o => e.addAction(o[1] === 'day' && o[0] >= 3 ? 'Several times a day' : o[0] + (o[1] === 'day' ? ' a day' : o[1] === 'week' ? ' a week' : ' a month')));
    const o = opts[Math.max(0, await e.presentSheet())];
    const f = new Alert(); f.title = 'How exact should the timing be?';
    const precs = [['moment', 'A specific time (about 15 minutes)'], ['hours', 'A good hour or so'], ['day', 'A good day']];
    precs.forEach(p => f.addAction(p[1]));
    const pr = precs[Math.max(0, await f.presentSheet())][0];
    const h = new Alert(); h.title = 'When should we ping you?'; h.message = 'You’ll always see every good wave in the app.';
    const modes = [['best', 'The best ones, ' + (o[1] === 'day' && o[0] >= 3 ? 'several a day' : o[0] + ' a ' + o[1])], ['scheduled', 'Only times I put on my calendar'], ['all', 'Every good wave']];
    modes.forEach(m => h.addAction(m[1]));
    const mode = modes[Math.max(0, await h.presentSheet())][0];
    goals.push({ want: key, said, label, word, times: o[0], per: o[1], precision: o[1] === 'day' && pr === 'day' ? 'hours' : pr, mode });
  }
  if (goals.length) { ST.goals = goals; save(); writeJSON(PLAN_FILE, null); }
}

// ---- widgets ----
// Widget colors follow the local sun, like the app: sand and sea by day, deep navy and brass at night.
function coastColors() {
  let night = false;
  try {
    const obs = new Astronomy.Observer(SETTINGS.lat, SETTINGS.lon, 0), r = Astronomy.SearchRiseSet('Sun', obs, +1, new Date(Date.now() - 12 * 3600e3), 2), st = Astronomy.SearchRiseSet('Sun', obs, -1, r.date, 2);
    night = !(Date.now() > +r.date && Date.now() < +st.date - 20 * 60000);
    if ((ST.web || {}).look === 'day') night = false; if ((ST.web || {}).look === 'night') night = true;
  } catch (e) {}
  return night ? { bg: new Color('#0E1B33'), ink: new Color('#EFE9DC'), mute: new Color('#9AA7C0'), a: new Color('#5FE0CC'), b: new Color('#D9B46A') }
    : { bg: new Color('#F3EEE4'), ink: new Color('#10233A'), mute: new Color('#5B6B7C'), a: new Color('#1E6E8C'), b: new Color('#E26D4F') };
}
// The sky right now, as a widget: Parameter "now".
function nowWidget(family) {
  const w = new ListWidget(); w.url = 'scriptable:///run/' + encodeURIComponent(Script.name());
  w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
  const m = StarswellPlan.moment({ now: new Date(), lat: SETTINGS.lat, lon: SETTINGS.lon, tz: SETTINGS.tz });
  const words = ((ST.web || {}).words) || {}, wd = p => words[p] || WORD[p] || '', hp = m.head && m.head.planet;
  const head = 'A time to ' + (wd(hp) || 'pause').toLowerCase(), gl = hp && GLYPH[hp] ? GLYPH[hp] + '\uFE0E' : '';
  const suits = m.ranked.slice(0, 2).map(r => r.short.toLowerCase()).join(' and ');
  if (family === 'accessoryInline') { w.addText((gl ? gl + ' ' : '') + head); return w; }
  if (family === 'accessoryCircular') { const s = w.addStack(); s.layoutVertically(); txt(s, gl || '✦', Font.systemFont(20), Color.white(), 1); txt(s, wd(hp).slice(0, 7), Font.systemFont(10), Color.white(), 1); return w; }
  if (family === 'accessoryRectangular') { const W = Color.white(); txt(w, 'NOW' + (m.until ? ' · UNTIL ' + clk(m.until).toUpperCase() : ''), Font.boldSystemFont(10), W, 1); txt(w, (gl ? gl + ' ' : '') + head, Font.systemFont(13), W, 1); txt(w, 'Suits ' + suits, Font.systemFont(11), W, 1); return w; }
  const K = coastColors(); w.backgroundColor = K.bg; w.setPadding(14, 16, 14, 16);
  txt(w, 'THE SKY RIGHT NOW', Font.semiboldSystemFont(9.5), K.mute, 1); w.addSpacer();
  if (gl) txt(w, gl, Font.systemFont(family === 'small' ? 26 : 30), K.b, 1);
  txt(w, head, Font.semiboldSystemFont(family === 'small' ? 17 : 20), K.ink, 2);
  txt(w, (m.head ? m.head.say : '') + (m.until ? ' · until ' + clk(m.until) : ''), Font.systemFont(11.5), K.mute, 1);
  w.addSpacer(4); txt(w, 'Suits ' + suits, Font.systemFont(12), K.a, 2);
  if (family !== 'small' && m.next) { w.addSpacer(4); txt(w, 'Next ' + clk(m.next.at) + ' · ' + wd(m.next.planet) + ' ' + (GLYPH[m.next.planet] || '') + '\uFE0E · ' + m.next.say, Font.systemFont(11), K.mute, 1); }
  return w;
}
function planWidget(plan, family) {
  const w = new ListWidget();
  w.url = 'scriptable:///run/' + encodeURIComponent(Script.name());
  const goals = plan ? plan.goals.map(mine) : [];
  const nexts = goals.map(g => ({ g, up: upcoming(g) }));
  const soon = nexts.filter(x => x.up.length).sort((a, b) => a.up[0].start - b.up[0].start);
  const refresh = [Date.now() + 3 * 3600e3]; soon.forEach(x => refresh.push(+x.up[0].end + 60000, +x.up[0].start + 60000));
  w.refreshAfterDate = new Date(Math.min.apply(null, refresh.filter(t => t > Date.now())));
  const kw = (g, v) => (wordOf(g, v) + ' ' + signOf(v)).trim();
  if (!plan) { const t = w.addText('Open Astrowaves to find your wave.'); t.font = Font.systemFont(12); return w; }
  if (family === 'accessoryInline') { w.addText(soon.length ? soon[0].g.label + ' ' + shortSpan(soon[0].up[0]).replace('Today ', '') : 'No standout waves this week'); return w; }
  if (family === 'accessoryCircular') {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent(); const x = soon[0];
    txt(s, x ? (+x.up[0].start <= Date.now() ? 'now' : clk(wStart(x.up[0])).replace(/ (am|pm)/, '')) : '–', Font.boldSystemFont(13), Color.white(), 1);
    txt(s, x ? signOf(x.up[0]) || x.g.label.slice(0, 5) : '', Font.systemFont(10), Color.white(), 1);
    return w;
  }
  if (family === 'accessoryRectangular') {
    const W = Color.white();
    soon.slice(0, 2).forEach(x => {
      txt(w, x.g.label.toUpperCase(), Font.boldSystemFont(10), W, 1);
      txt(w, shortSpan(x.up[0]).replace(/ (am|pm)/g, '$1') + (kw(x.g, x.up[0]) ? ' · ' + kw(x.g, x.up[0]) : ''), Font.systemFont(12.5), W, 1);
      if (soon.length === 1 && x.up[1]) txt(w, 'Then ' + dayWord(x.up[1].start).replace(/^T/, 't') + ' ' + clk(wStart(x.up[1])), Font.systemFont(10.5), W, 1);
    });
    if (!soon.length) txt(w, 'No standout waves this week.', Font.systemFont(12), W, 2);
    return w;
  }
  const K = coastColors();
  w.backgroundColor = K.bg; w.setPadding(14, 16, 14, 16);
  const lab = (st, s, col) => txt(st, s.toUpperCase(), Font.semiboldSystemFont(9.5), col || K.mute, 1);
  if (family === 'small') {
    const x = soon[0];
    lab(w, x ? x.g.label : 'Astrowaves', x && goals.indexOf(x.g) === 1 ? K.b : K.a);
    w.addSpacer();
    if (x) {
      const v = x.up[0];
      txt(w, v.kind === 'day' ? dayWord(v.start) + ', especially' : +v.start <= Date.now() ? 'Now' : dayWord(v.start), Font.systemFont(12), K.mute, 1);
      txt(w, v.kind !== 'day' && +v.start <= Date.now() ? 'until ' + clk(v.end) : clk(wStart(v)), Font.semiboldSystemFont(24), K.ink, 1);
      if (kw(x.g, v)) txt(w, kw(x.g, v), Font.systemFont(14), goals.indexOf(x.g) === 1 ? K.b : K.a, 1);
    } else txt(w, 'No standout waves this week', Font.systemFont(14), K.ink, 2);
    return w;
  }
  const show = family === 'large' ? 4 : 2;
  nexts.forEach((x, gi) => {
    const col = gi === 1 ? K.b : K.a;
    if (gi) w.addSpacer(family === 'large' ? 14 : 8);
    const head = w.addStack(); head.centerAlignContent();
    lab(head, x.g.label, col); head.addSpacer();
    lab(head, x.g.per === 'any' ? doneIn(x.g).length + ' this week' : x.g.per === 'day' && x.g.times >= 3 ? doneIn(x.g).length + ' today' : doneIn(x.g).length + ' of ' + x.g.times + (x.g.per === 'day' ? ' today' : x.g.per === 'month' ? ' this month' : ' this week'));
    w.addSpacer(3);
    if (!x.up.length) { const a = (x.g.alts || []).find(a => +a.end > Date.now()); txt(w, a ? 'Try ' + a.dfor + ' instead, ' + dayWord(a.start) + ' ' + clk(a.start) : 'No standout waves this week', Font.systemFont(12), K.mute, 1); return; }
    x.up.slice(0, nexts.length === 1 ? show + 1 : show).forEach((v, i) => {
      const r = w.addStack(); r.centerAlignContent();
      txt(r, span(v) + (ST.scheduled[wid(x.g, v)] ? '  ◷' : ''), i === 0 ? Font.semiboldSystemFont(nexts.length === 1 ? 18 : 15) : Font.systemFont(12), i === 0 ? K.ink : K.mute, 1);
      if (kw(x.g, v)) { r.addSpacer(); txt(r, kw(x.g, v), i === 0 ? Font.systemFont(14) : Font.systemFont(12), i === 0 ? col : K.mute, 1); }
      w.addSpacer(i === 0 ? 3 : 1);
    });
  });
  w.addSpacer();
  return w;
}

// ---- the app screen: Waves, Record, Settings ----
function planHTML(plan) {
  const goals = plan ? plan.goals.map(mine) : [];
  const COL = ['#6FF2E0', '#FFC46B'];
  const data = goals.map((g, gi) => ({
    want: g.want, label: g.label, col: COL[gi], per: perWord(g), done: doneIn(g).length, target: g.times, mode: g.mode,
    sideways: (g.alts || []).filter(a => +a.end > Date.now()).length ? 'Not many waves for ' + g.label.toLowerCase() + ' this week, so try coming at it sideways: ' + (g.alts || []).filter(a => +a.end > Date.now()).map(a => a.dfor + ' ' + dayLong(a.start).replace('Today', 'today').replace('Tomorrow', 'tomorrow') + ' at ' + clk(a.start) + (a.reason ? ', under ' + a.reason : '')).join(', or ') + '.' : '',
    best: g.best ? dayLong(g.best.start) + ' is your best day for ' + g.label.toLowerCase() + ', ' + range(wStart(g.best), wEnd(g.best)) : '',
    record: (() => { const since = Date.now() - 28 * 864e5, ds = ST.done.filter(d => d.want === g.want && d.at >= since); return { n: ds.length, on: ds.filter(d => d.onWave).length }; })(),
    waves: upcoming(g).map(w => ({ id: wid(g, w), day: dayLong(w.start), dk: dkey(w.start), time: w.kind === 'day' ? 'Especially ' + clk(wStart(w)) : (+w.start <= Date.now() ? 'Now to ' + clk(w.end) : range(w.start, w.end)),
      word: wordOf(g, w), glyph: signOf(w), reason: reasonText(w), why: w.why.slice(1).concat(w.planet && w.sign ? [w.planet + ' in ' + w.sign] : []).join(' · '), warn: w.warn.join(' · '),
      top: !!w.top, cal: !!ST.scheduled[wid(g, w)], ping: wantsPing(g, w), started: +w.start <= Date.now(), clash: clashOf(w), t: +w.start }))
  }));
  const run = q => 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?' + q;
  const json = JSON.stringify({ goals: data, city: SETTINGS.city, morning: ST.morning, edit: run('edit=1'), sky: run('sky=1') }).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>
:root{--bg:#0A1022;--card:#131B33;--line:#1E2744;--ink:#EEF2FA;--mute:#9AA6C4;--soft:#C3CCE2}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.4 -apple-system,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
main{padding:18px 18px 110px}h1{font-size:28px;font-weight:700;margin:6px 0 2px;letter-spacing:-.01em}.sub{color:var(--mute);font-size:14px;margin:0 0 16px}
.pills{display:flex;gap:10px;margin:0 0 12px}.pill{flex:1;background:var(--card);border-radius:16px;padding:12px 14px;min-width:0}.pill .k{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dot{width:9px;height:9px;border-radius:5px;display:inline-block;flex:none}.pill .n{font-size:20px;font-weight:600;margin-top:4px}
.best{background:var(--card);border-radius:16px;padding:12px 14px;margin:0 0 10px;font-size:15px;color:var(--soft)}
.day{font-size:12px;font-weight:600;letter-spacing:.08em;color:var(--mute);margin:18px 0 4px;text-transform:uppercase}
.row{display:flex;align-items:center;gap:12px;padding:13px 2px;border:0;border-top:1px solid var(--line);width:100%;background:none;color:inherit;font:inherit;text-align:left}
.row .m{flex:1;min-width:0}.row .t{font-size:16px;font-weight:500}.row .s{font-size:13px;color:var(--mute);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wd{font-size:16px;font-style:italic;font-family:Georgia,serif;white-space:nowrap}.ic{width:18px;height:18px;flex:none}
nav{position:fixed;left:0;right:0;bottom:0;background:rgba(10,16,34,.96);border-top:1px solid var(--line);display:flex;padding:8px 0 calc(10px + env(safe-area-inset-bottom))}
nav button{flex:1;background:none;border:0;color:var(--mute);font:600 12px -apple-system,system-ui;padding:8px 0;min-height:44px}nav button.on{color:var(--ink)}
.sheet{position:fixed;inset:0;background:rgba(3,6,14,.6);display:none;align-items:flex-end}.sheet.on{display:flex}
.panel{background:var(--card);width:100%;border-radius:24px 24px 0 0;padding:12px 20px calc(24px + env(safe-area-inset-bottom))}
.grab{width:40px;height:5px;border-radius:3px;background:#2C3658;margin:0 auto 14px}.big{font-size:34px;font-weight:700;letter-spacing:-.01em;line-height:1.1}
.btn{display:block;width:100%;border-radius:14px;padding:15px;font:600 16px -apple-system,system-ui;border:1px solid #2C3658;background:none;color:var(--ink);margin-top:10px;min-height:48px}
.btn.p{background:var(--ink);color:var(--bg);border-color:var(--ink)}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.two .btn{margin-top:0}
details{border-top:1px solid var(--line);margin-top:16px;padding-top:12px}summary{color:var(--mute);font-size:14px}
.card{background:var(--card);border-radius:18px;padding:16px;margin:0 0 12px}.opt{display:flex;align-items:center;gap:12px;padding:12px 0;border:0;border-top:1px solid var(--line);width:100%;background:none;color:var(--ink);font:inherit;text-align:left;min-height:48px}
.opt:first-child{border-top:0}.radio{width:20px;height:20px;border-radius:10px;border:2px solid #3A4568;flex:none}.radio.on{border:6px solid currentColor}
.warn{color:#F2B8A0}.clash{color:#F2B8A0;font-size:13px}.muted{color:var(--mute)}.link{color:var(--mute);text-decoration:none;display:block;text-align:center;padding:14px;font-size:14px}
</style></head><body><main id="app"></main>
<nav><button id="t-waves" class="on">Waves</button><button id="t-record">Record</button><button id="t-settings">Settings</button></nav>
<div class="sheet" id="sheet"><div class="panel" id="panel"></div></div>
<script>
const D=${json};
const go=u=>{try{sessionStorage.setItem('aw-tab',tab)}catch(e){}location.href=u};
const cal='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#FFC46B" stroke-width="2" aria-label="On your calendar"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
const bell='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#9AA6C4" stroke-width="2" aria-label="You will get a ping"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
let tab='waves';try{const s=sessionStorage.getItem('aw-tab');if(s)tab=s}catch(e){}
function waves(){
  if(!D.goals.length) return '<h1>Astrowaves</h1><p class="sub">Check the stars like you check the weather.</p><button class="btn p" onclick="go(D.edit)">Get started</button>';
  let h='<h1>This week</h1><p class="sub">Check the stars like you check the weather.</p><div class="pills">';
  D.goals.forEach(g=>{h+='<div class="pill"><div class="k"><span class="dot" style="background:'+g.col+'"></span>'+esc(g.label)+'</div><div class="n">'+g.done+' of '+g.target+'</div></div>'});
  h+='</div>';
  D.goals.forEach(g=>{ if(g.sideways) h+='<div class="best" style="border:1px dashed #3A4568;background:none"><span class="dot" style="background:'+g.col+'"></span> '+esc(g.sideways)+'</div>'; else if(g.best) h+='<div class="best"><span class="dot" style="background:'+g.col+'"></span> '+esc(g.best)+'</div>'; });
  const all=[];D.goals.forEach(g=>g.waves.forEach(w=>all.push({g,w})));all.sort((a,b)=>a.w.t-b.w.t);
  if(!all.length) return h+'<p class="sub">No standout waves this week.</p>';
  let last='';
  all.forEach(({g,w})=>{
    if(w.dk!==last){h+='<div class="day">'+esc(w.day)+'</div>';last=w.dk;}
    h+='<button class="row" onclick="openW(\\''+w.id+'\\')"><span class="dot" style="background:'+g.col+'"></span><span class="m"><span class="t">'+esc(w.time)+'</span><span class="s">'+esc(g.label)+(w.top?' · best':'')+(w.clash?' · clashes with '+esc(w.clash):'')+'</span></span><span class="wd" style="color:'+g.col+'">'+esc(w.word)+' '+w.glyph+'</span>'+(w.cal?cal:w.ping?bell:'<span class="ic"></span>')+'</button>';
  });
  return h;
}
function openW(id){
  let g,w;D.goals.forEach(G=>G.waves.forEach(W=>{if(W.id===id){g=G;w=W}}));if(!w)return;
  let h='<div class="grab"></div><div style="font-size:13px;font-weight:600;letter-spacing:.06em;color:'+g.col+'">'+esc(g.label.toUpperCase())+(w.top?' · BEST':'')+'</div>';
  h+='<div class="muted" style="margin-top:10px">'+esc(w.day)+'</div><div class="big">'+esc(w.time)+'</div>';
  if(w.word) h+='<div class="wd" style="font-size:26px;color:'+g.col+';margin-top:8px">'+esc(w.word)+' <span style="font-style:normal">'+w.glyph+'</span></div>';
  h+='<div style="color:var(--soft);margin-top:4px">'+esc(w.reason)+'</div>';
  if(w.clash) h+='<div class="clash" style="margin-top:6px">Clashes with '+esc(w.clash)+'</div>';
  h+=w.cal?'<button class="btn" disabled>On your calendar</button>':'<button class="btn p" onclick="go(\\'aw://x?a=cal&id='+encodeURIComponent(id)+'\\')">Put it on my calendar</button>';
  h+='<div class="two" style="margin-top:10px"><button class="btn" onclick="go(\\'aw://x?a=ping&id='+encodeURIComponent(id)+'\\')">'+(w.ping?'Pinging you':'Ping me')+'</button>';
  h+=w.started?'<button class="btn" onclick="go(\\'aw://x?a=done&want='+g.want+'&id='+encodeURIComponent(id)+'\\')">Done it</button>':'<button class="btn" disabled style="opacity:.45">Done it</button>';
  h+='</div><details><summary>The sky behind it</summary><p style="color:var(--soft);font-size:14px;line-height:1.6;margin:8px 0 0">'+esc([w.reason,w.why].filter(Boolean).join(' · '))+(w.warn?'<br><span class="warn">Watch for '+esc(w.warn)+'</span>':'')+'</p></details>';
  document.getElementById('panel').innerHTML=h;document.getElementById('sheet').classList.add('on');
}
document.getElementById('sheet').onclick=e=>{if(e.target.id==='sheet')e.target.classList.remove('on')};
function record(){
  let h='<h1>Your record</h1><p class="sub">Tap I did it when you do the thing, and we’ll note whether it landed on a wave over the last four weeks.</p>';
  D.goals.forEach(g=>{h+='<div class="card"><div style="display:flex;align-items:center;gap:8px;font-weight:600"><span class="dot" style="background:'+g.col+'"></span>'+esc(g.label)+'</div><div style="font-size:34px;font-weight:700;margin-top:8px">'+g.record.n+' <span style="font-size:15px;font-weight:400;color:var(--soft)">'+(g.record.n===1?'session':'sessions')+' · '+g.record.on+' on a wave</span></div><div class="two" style="margin-top:12px"><button class="btn p" onclick="go(\\'aw://x?a=done&want='+g.want+'\\')">I did it</button><button class="btn" onclick="go(\\'aw://x?a=undo&want='+g.want+'\\')">Undo last</button></div></div>'});
  return h+(D.goals.length?'':'<p class="sub">Pick something to track first.</p>');
}
function settings(){
  const M=[['best','The best ones'],['scheduled','Only what I put on my calendar'],['all','Every good wave']];
  let h='<h1>When we ping you</h1><p class="sub">You always see every good wave here. These decide what reaches your lock screen.</p>';
  D.goals.forEach(g=>{h+='<div class="day" style="color:'+g.col+'">'+esc(g.label)+' · '+esc(g.per)+'</div><div class="card" style="padding:4px 16px">';
    M.forEach(m=>{h+='<button class="opt" onclick="go(\\'aw://x?a=mode&want='+g.want+'&m='+m[0]+'\\')"><span class="radio'+(g.mode===m[0]?' on':'')+'" style="color:'+g.col+'"></span>'+m[1]+'</button>'});h+='</div>'});
  h+='<div class="card" style="padding:4px 16px"><button class="opt" onclick="go(\\'aw://x?a=morning\\')"><span class="radio'+(D.morning?' on':'')+'" style="color:#EEF2FA"></span><span>Morning summary<br><span class="muted" style="font-size:13px">Today\\u2019s waves when you wake up</span></span></button></div>';
  h+='<button class="btn" onclick="go(D.edit)">Change what you\\u2019re tracking</button><a class="link" href="'+D.sky+'">What\\u2019s up in the sky</a><p class="sub" style="text-align:center">Timed for '+esc(D.city)+'</p>';
  return h;
}
function draw(){document.getElementById('app').innerHTML=tab==='waves'?waves():tab==='record'?record():settings();['waves','record','settings'].forEach(t=>document.getElementById('t-'+t).classList.toggle('on',t===tab))}
['waves','record','settings'].forEach(t=>document.getElementById('t-'+t).onclick=()=>{tab=t;draw();window.scrollTo(0,0)});
draw();
</script></body></html>`;
}

// ---- Main ----
const Q = (typeof args !== 'undefined' && args.queryParameters) || {};
const inWidget = config.runsInWidget || config.runsInAccessoryWidget;
if (MODE !== 'now' || (args && String(args.widgetParameter || '').toLowerCase().trim() === 'sky')) {
  const R = getReading();                      // the old sky reading, kept behind Parameter "sky"
  Script.setWidget(buildWidget(R, config.widgetFamily || 'medium'));
} else if (Q.sky) {
  const R = getReading(); const wv = new WebView(); await wv.loadHTML(pageHTML(R)); await wv.present(true);
} else {
  if (!inWidget) {
    if (!ST.loc || Date.now() - ST.loc.at > 7 * 864e5) await refreshLocation();
    await refreshBusy();
  }
  const ui = inWidget || Q.preview || Q.classic ? null : await coastUI();
  if (!inWidget && !ui && (Q.edit || !ST.goals.length)) await editGoals();
  const plan = loadPlan(!config.runsInAccessoryWidget);
  if (plan) { try { await scheduleNotifications(plan); } catch (e) { console.log('notifications: ' + e); } }
  const wparam = args && String(args.widgetParameter || '').toLowerCase().trim();
  if (inWidget) Script.setWidget(wparam === 'now' ? nowWidget(config.widgetFamily || 'small') : planWidget(plan, config.widgetFamily || 'medium'));
  else if (Q.preview) await planWidget(plan, Q.preview).presentLarge();
  else if (ui) {
    const wv = new WebView();
    wv.shouldAllowRequest = req => {
      const u = req.url || '';
      if (u.indexOf('aw://') === 0) { hostAct(u).catch(e => console.log('action: ' + e)); return false; }
      return true;
    };
    await wv.loadHTML(ui, UI_BASE); await wv.present(true);
  } else {
    const wv = new WebView();
    wv.shouldAllowRequest = req => {
      const u = req.url || '';
      if (u.indexOf('aw://') === 0) { act(plan, u).then(() => wv.loadHTML(planHTML(plan))).catch(e => console.log('action: ' + e)); return false; }
      if (u.indexOf('scriptable:') === 0) { Safari.open(u); return false; }
      return true;
    };
    await wv.loadHTML(planHTML(plan)); await wv.present(true);
  }
}
Script.complete();
