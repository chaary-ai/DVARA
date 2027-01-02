/* iPhone e iPad: às vezes o Chrome do iOS 26 abre a página com o começo escondido atrás da barra de endereço.
   Aqui a página mede quanto está coberta, antes de qualquer toque, e desce essa medida. Nos outros aparelhos, não faz nada. */
(function(){
  var ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!ios||location.hash) return;
  var mexeu=false, folga=0, regua, espera=0;
  function coberto(){ return Math.round(regua.getBoundingClientRect().top-document.documentElement.getBoundingClientRect().top); }
  function aplicar(v){ if(v===folga) return; folga=v; window.dvFolga=v; document.body.style.paddingTop=v?v+'px':''; dispatchEvent(new Event('scroll')); }
  function conferir(){
    if(mexeu) return;
    if(coberto()>0) window.scrollTo({top:0,left:0,behavior:'instant'}); // rolagem guardada de uma visita anterior volta pro começo
    requestAnimationFrame(function(){ if(mexeu) return; var c=coberto(); if(c>=8&&c<=160) aplicar(c); else if(c<8) aplicar(0); });
  }
  function iniciar(){
    regua=document.createElement('div'); regua.setAttribute('aria-hidden','true');
    regua.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none';
    document.body.appendChild(regua);
    ['touchstart','wheel','keydown'].forEach(function(e){ addEventListener(e,function(){ mexeu=true; },{passive:true,once:true}); });
    [0,250,700,1500].forEach(function(t){ setTimeout(conferir,t); });
    addEventListener('load',conferir);
    // se o navegador se corrigir depois, a folga extra sai
    addEventListener('scroll',function(){ if(!folga) return; clearTimeout(espera); espera=setTimeout(function(){ if(coberto()<=1) aplicar(0); },350); },{passive:true});
  }
  if(document.body) iniciar(); else addEventListener('DOMContentLoaded',iniciar);
})();
