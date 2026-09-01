// @ts-nocheck
/* 构建生成：仅包含当前号码类型的规则。 */
var IDToolTypeGenerator=(()=>{var f=Object.defineProperty;var O=Object.getOwnPropertyDescriptor;var C=Object.getOwnPropertyNames;var D=Object.prototype.hasOwnProperty;var A=(e,n)=>{for(var r in n)f(e,r,{get:n[r],enumerable:!0})},F=(e,n,r,t)=>{if(n&&typeof n=="object"||typeof n=="function")for(let o of C(n))!D.call(e,o)&&o!==r&&f(e,o,{get:()=>n[o],enumerable:!(t=O(n,o))||t.enumerable});return e};var z=e=>F(f({},"__esModule",{value:!0}),e);var q={};A(q,{generateNumbers:()=>G,generatorFieldIsVisible:()=>$,generatorIsRandomized:()=>m,getGeneratorDefinition:()=>g,typeId:()=>Y});var M=new Set(`
  010 020 021 022 023 024 025 027 028 029
  0311 0371 0377 0379 0411 0431 0432 0451
  0510 0511 0512 0513 0514 0515 0516 0517 0518 0519 0523 0527 0531 0532 0551
  0571 0573 0574 0575 0576 0577 0579 0591 0595
  0731 0754 0755 0757 0760 0769 0791 0851 0871 0898
`.trim().split(/\s+/)),V=new Set(`
  0310 0312 0313 0314 0315 0316 0317 0318 0319 0335 0349
  0350 0351 0352 0353 0354 0355 0356 0357 0358 0359
  0370 0372 0373 0374 0375 0376 0391 0392 0393 0394 0395 0396 0398
  0412 0415 0416 0417 0418 0419 0421 0427 0429
  0433 0434 0435 0436 0437 0438 0439 0452 0453 0454 0455 0456 0457 0458 0459
  0464 0467 0468 0469 0470 0471 0472 0473 0474 0475 0476 0477 0478 0479 0482 0483
  0530 0533 0534 0535 0536 0537 0538 0539 0543 0546
  0550 0552 0553 0554 0555 0556 0557 0558 0559 0561 0562 0563 0564 0566
  0570 0572 0578 0580 0592 0593 0594 0596 0597 0598 0599
  0631 0632 0633 0635 0660 0662 0663 0668 0691 0692
  0701 0710 0711 0712 0713 0714 0715 0716 0717 0718 0719 0722 0724 0728
  0730 0734 0735 0736 0737 0738 0739 0743 0744 0745 0746
  0750 0751 0752 0753 0756 0758 0759 0762 0763 0766 0768
  0770 0771 0772 0773 0774 0775 0776 0777 0778 0779
  0790 0792 0793 0794 0795 0796 0797 0798 0799
  0812 0813 0816 0817 0818 0825 0826 0827
  0830 0831 0832 0833 0834 0835 0836 0837 0838 0839 0854 0855 0856 0857 0858 0859
  0870 0872 0873 0874 0875 0876 0877 0878 0879 0883 0886 0887 0888
  0891 0892 0893 0894 0895 0896 0897
  0901 0902 0903 0906 0908 0909 0911 0912 0913 0914 0915 0916 0917 0919
  0930 0931 0932 0933 0934 0935 0936 0937 0938 0939 0941 0943 0951 0952 0953 0954 0955
  0970 0971 0972 0973 0974 0975 0976 0977 0979
  0990 0991 0992 0993 0994 0995 0996 0997 0998 0999
`.trim().split(/\s+/)),L=new Set(`
  0378 0397 0410 0413 0414 0440 0448 0450 0520 0565 0634 0661 0732 0733 0765
  0810 0811 0814 0815 0819 0829 0852 0853 0881 0890 0899 0910 0978
`.trim().split(/\s+/)),j=new Map([["0732",7],["0733",7],["0852",7],["0853",7]]);function d(e){return M.has(e)?{subscriberLength:8,retired:!1}:V.has(e)?{subscriberLength:7,retired:!1}:L.has(e)?{subscriberLength:j.get(e)??null,retired:!0}:null}var R="0123456789",I="123456789",p=new Map;function y(e){var n;if((n=globalThis.crypto)!=null&&n.getRandomValues){let r=new Uint32Array(1);return globalThis.crypto.getRandomValues(r),r[0]%e}return Math.floor(Math.random()*e)}function b(e,n){return Array.from({length:n},()=>e[y(e.length)]).join("")}function v(e){let n=b(R,e);return/^0+$/.test(n)?`${I[y(I.length)]}${n.slice(1)}`:n}function k(e,n,r,t=!0){if(p.has(e))throw new Error(`生成表单重复注册：${e}`);p.set(e,Object.freeze({fields:n,create:r,randomized:t}))}function T(e,n,r,t,o={}){return{id:e,label:n,defaultValue:r,type:"select",options:t.map(([i,l])=>({value:i,label:l})),...o}}function P(e,n,r,t,o={}){return{id:e,label:n,defaultValue:r,type:"radio",options:t.map(([i,l])=>({value:i,label:l})),...o}}k("telephone-number",[P("telephoneType","电话号码类别","fixed",[["fixed","固定电话号码"],["mobile","移动电话号码"]]),T("telephoneZone","大区中心局","beijing",[["beijing","北京中心局（3 字头）"],["shanghai","上海市"],["tianjin","天津市"],["chongqing","重庆市"],["shenyang","沈阳中心局（4 字头）"],["nanjing","南京中心局（5 字头）"],["6","6 字头"],["wuhan","武汉中心局（7 字头）"],["chengdu","成都中心局（8 字头）"],["xian","西安中心局（9 字头）"],["guangzhou","广州市"]],{when:{field:"telephoneType",values:["fixed"]}}),{id:"areaCode",label:"长途区号",defaultValue:"010",type:"telephone-area",optionsFrom:"telephoneZone",optionDefaultKey:"beijing",directOptionsBy:{shanghai:[{value:"021",label:"021 - 上海市"}],tianjin:[{value:"022",label:"022 - 天津市"}],chongqing:[{value:"023",label:"023 - 重庆市"}],guangzhou:[{value:"020",label:"020 - 广州市"}]},when:{field:"telephoneType",values:["fixed"]}},T("carrierGroup","运营商类别","china-mobile",[["china-mobile","中国移动"],["china-unicom","中国联通"],["china-telecom","中国电信"],["other","其他运营商"]],{when:{field:"telephoneType",values:["mobile"]}}),{id:"networkCode",label:"公众移动通信网网号",defaultValue:"138",type:"mobile-network",optionsFrom:"carrierGroup",optionDefaultKey:"china-mobile",when:{field:"telephoneType",values:["mobile"]}},{id:"hlr",label:"HLR识别号（号码原始规划地区）",defaultValue:"0013",type:"mobile-hlr",optionsFrom:"networkCode",optionDefaultKey:"138",when:{field:"telephoneType",values:["mobile"]}}],e=>{if(e.telephoneType==="fixed"){let r=d(e.areaCode);if(!r)throw new Error("未收录该区号的固定电话编号规则");let t=r.subscriberLength;if(!t)return`${e.areaCode}
+86 ${e.areaCode.slice(1)}`;let o=`${b("2345678",1)}${b(R,t-1)}`,i=t===8?4:3;return`${e.areaCode}-${o}
+86 ${e.areaCode.slice(1)} ${o.slice(0,i)} ${o.slice(i)}`}let n=v(4);return`${e.networkCode} ${e.hlr} ${n}
+86 ${e.networkCode} ${e.hlr} ${n}`},e=>{let n=d(e.areaCode);return e.telephoneType!=="fixed"||!(n!=null&&n.retired)||!!n.subscriberLength});var S=p,X=new Set(p.keys());function $(e,n){var i,l;let r=!e.when||e.when.values.includes(n[e.when.field]),t=((i=e.whenAll)==null?void 0:i.every(s=>s.values.includes(n[s.field])))??!0,o=((l=e.unless)==null?void 0:l.values.includes(n[e.unless.field]))??!1;return r&&t&&!o}var x=new Map([["telephone-number","电话号码"]]);var H="0123456789",_="123456789",h=new Map;function N(e){var n;if(e<=0)return 0;if((n=globalThis.crypto)!=null&&n.getRandomValues){let r=new Uint32Array(1);return globalThis.crypto.getRandomValues(r),r[0]%e}return Math.floor(Math.random()*e)}function U(e,n){return Array.from({length:n},()=>e[N(e.length)]).join("")}function B(e,n=!1){let r=U(H,e);return!n||!/^0+$/.test(r)?r:`${_[N(_.length)]}${r.slice(1)}`}function K(e){return B(e,!0)}function Z(e,n,r,t=!0){if(!x.has(e))throw new Error(`生成器使用了未知号码类型：${e}`);if(h.has(e))throw new Error(`号码生成器重复注册：${e}`);h.set(e,Object.freeze({id:e,rule:n,create:r,randomized:t}))}Z("telephone-number","固定电话号码由国内长途冠码、长途区号和本地用户号码组成，本地用户号码位数由所选区号确定。已撤销区号按已核实的历史位数生成，历史位数未核实时仅生成区号。移动电话号码由 3 位公众移动通信网网号、4 位 HLR 识别号和 4 位用户号码组成。国际格式使用中国国家代码 +86，并去掉固定电话国内长途冠码 0。",()=>`138 0013 ${K(4)}`);var o0=new Set(h.keys());function g(e){let n=h.get(e),r=S.get(e);return!n||!r?null:Object.freeze({...n,...r,rule:n.rule})}function m(e,n={}){return typeof e.randomized=="function"?e.randomized(n):e.randomized}function G(e,n={}){let r=g(e);if(!r)throw new Error(`尚未注册号码生成器：${e}`);let o=(r.fields??[]).map(a=>{let c=n[a.id];return[a,typeof c=="function"?c:()=>c??(a.generationFallback||a.defaultValue||"")]}),i=()=>Object.fromEntries(o.map(([a,c])=>{let E=c(),w=String(E).normalize("NFKC").trim();return[a.id,["text","randomizable","custom-random"].includes(a.type)?w.toUpperCase():w]})),l=i(),s=m(r,l)?5:1,u=new Set;for(let a=0;u.size<s&&a<s*20;a+=1)u.add(r.create(a===0?l:i(),u.size));if(u.size!==s)throw new Error(`无法为 ${e} 生成足够数量的唯一结果`);return[...u]}var Y="telephone-number";return z(q);})();
(globalThis.IDToolGeneratorRuntimes ??= {})["telephone-number"] = IDToolTypeGenerator;
